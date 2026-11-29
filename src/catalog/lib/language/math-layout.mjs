import { requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';

export const termLimit = 12;
export const notation = 'Use one equality, explicit * and /, + and -, parentheses, sqrt(expr), and one subscript then superscript (_ and ^). Group a compound index or exponent in parentheses.';

// Parse display notation only. It is not an evaluator; no names are resolved
// except to their annotation. Offsets and exact spellings refer to the claim.
export function parseFormula(source) {
  const reject = (ok, offset, message) => requireAt(ok, '/fields/formula', `${message} (position ${offset + 1}).`,
    { code: 'formula-notation', repair: notation });
  reject(source.length <= 160, 160, 'Use an equation of at most 160 characters');
  const scan = /(?:[\p{L}][\p{L}\p{M}\p{Nd}]*|\d+(?:\.\d+)?|[=+\-−*/×·_^()]|\s+)/uy;
  const tokens = [];
  for (let offset = 0; offset < source.length;) {
    const match = scan.exec(source);
    reject(match, offset, 'Unexpected notation');
    if (!/^\s/u.test(match[0])) tokens.push({ value: match[0], offset });
    offset = scan.lastIndex;
  }
  let i = 0;
  const terms = new Map();
  const token = () => tokens[i]?.value;
  const pos = () => tokens[i]?.offset ?? source.length;
  const take = value => { if (token() !== value) return false; i++; return true; };
  const expect = value => {
    const offset = pos();
    reject(take(value), offset, `Expected “${value}”`);
  };
  function mark(node, start) {
    const last = tokens[i - 1];
    const label = source.slice(start, last.offset + last.value.length);
    if (!terms.has(label)) terms.set(label, terms.size);
    return { type: 'term', index: terms.get(label), body: node };
  }
  function takeLiteral() {
    const text = token();
    reject(text && /^[\p{L}\d]/u.test(text) && text !== 'sqrt', pos(), 'Expected a symbol or number');
    reject(Array.from(text).length <= 12, pos(), 'This symbol or number is too long to typeset');
    i++;
    return { type: 'literal', text };
  }
  function scriptArg(depth) {
    if (!take('(')) return takeLiteral();
    reject(depth <= 5, pos(), 'The nested notation is too deep');
    const body = sum(depth + 1, false);
    expect(')');
    return body;
  }
  function scripted(depth, annotate) {
    const start = pos();
    // A group is conventional grouping, not an atomic term. Its members should
    // still be annotated; index/exponent notation is part of the base's label.
    let base;
    const plain = token() !== '(' && token() !== 'sqrt';
    if (plain) base = takeLiteral();
    else if (take('(')) {
      reject(depth <= 5, pos(), 'The nested notation is too deep');
      const body = sum(depth + 1, annotate);
      expect(')');
      base = { type: 'group', body };
    } else {
      take('sqrt');
      expect('(');
      reject(depth <= 5, pos(), 'The nested notation is too deep');
      const body = sum(depth + 1, annotate);
      expect(')');
      base = { type: 'root', body };
    }
    if (take('_')) base = { type: 'sub', base, script: scriptArg(depth) };
    if (plain && annotate) base = mark(base, start);
    if (take('^')) base = { type: 'sup', base, script: scriptArg(depth) };
    return base;
  }
  function product(depth, annotate) {
    function signed() {
      const glyph = token();
      if (glyph === '+' || glyph === '-' || glyph === '−') {
        i++;
        return { type: 'unary', op: glyph === '+' ? '+' : '−', body: scripted(depth, annotate) };
      }
      return scripted(depth, annotate);
    }
    let left = signed(), operators = 0;
    while (['*', '×', '·', '/'].includes(token())) {
      reject(++operators <= 3, pos(), 'Use parentheses or fewer factors in this product');
      const op = tokens[i++].value, right = signed();
      left = op === '/' ? { type: 'frac', numerator: left, denominator: right } : { type: 'product', left, right, op: op === '×' ? '×' : '·' };
    }
    return left;
  }
  function sum(depth, annotate) {
    const first = product(depth, annotate), rest = [];
    while (['+', '-', '−'].includes(token())) {
      const op = tokens[i++].value;
      rest.push({ op: op === '+' ? '+' : '−', body: product(depth, annotate) });
    }
    return rest.length ? { type: 'sum', first, rest } : first;
  }
  const left = sum(0, true);
  expect('=');
  const right = sum(0, true);
  reject(i === tokens.length, pos(), 'Use just one equality and explicit multiplication');
  // The registry applies a depth-14 JSON guard. Flatten here, after parsing,
  // so bounded nested notation does not consume the wire representation's depth.
  const nodes = [];
  function store(node) {
    const out = { type: node.type };
    for (const [key, value] of Object.entries(node)) {
      if (key === 'type') continue;
      out[key] = key === 'rest' ? value.map(({ op, body }) => ({ op, body: store(body) })) : typeof value === 'object' ? store(value) : value;
    }
    return nodes.push(out) - 1;
  }
  const sides = [store(left), store(right)];
  reject(nodes.length <= 70, pos(), 'Use at most 70 layout nodes');
  return { nodes, sides, labels: [...terms.keys()] };
}

// Use native MathML for solved lines where the checked text fits the notation
// grammar. The caller retains the exact original in the textual alternative.
export function typesetStep(source) {
  // Parse each side independently so chained equalities keep every equals sign.
  try {
    return source.split('=').map(side => {
      const { nodes, sides } = parseFormula(`z = ${side.replaceAll('÷', '/')}`);
      const wrap = (tag, body) => `<${tag}${tag==='mi'?' mathvariant="normal"':''}>${body}</${tag}>`;
      const operator = value => wrap('mo', escape(value));
      const row = body => wrap('mrow', body);
      function draw(i) {
        const n = nodes[i];
        const value = key => draw(n[key]);
        switch (n.type) {
          case 'literal': return wrap(/^\d/.test(n.text) ? 'mn' : 'mi', escape(n.text));
          case 'term': return value('body');
          case 'sum': return row(value('first') + n.rest.map(({ op, body }) => operator(op) + draw(body)).join(''));
          case 'unary': return row(operator(n.op) + value('body'));
          case 'product': return row(value('left') + operator(n.op) + value('right'));
          case 'group': return row(operator('(') + value('body') + operator(')'));
          case 'sub': case 'sup': return wrap(n.type === 'sub' ? 'msub' : 'msup', value('base') + value('script'));
          case 'frac': return wrap('mfrac', value('numerator') + value('denominator'));
          case 'root': return wrap('msqrt', value('body'));
          default: throw new TypeError('Unknown math layout node.');
        }
      }
      return `<math display="inline">${draw(sides[1])}</math>`;
    }).join('<span class="solution-inline-equals"> = </span>');
  } catch (error) {
    if (error.code !== 'formula-notation' && error.issue?.code !== 'formula-notation') throw error;
    return `<bdi>${escape(source)}</bdi>`;
  }
}

export function drawFormula({ nodes, sides, terms }) {
  const box = (name, body) => `<span class="eq-${name}">${body}</span>`;
  const op = symbol => box('operator', symbol);
  function draw(i) {
    const node = nodes[i];
    switch (node.type) {
      case 'literal': return box(/^\d/.test(node.text) ? 'number' : 'symbol', escape(node.text));
      case 'term': {
        const { label, description } = terms[node.index];
        const note = `${label}: ${description}`;
        return `<span class="eq-term" data-eq-term="${node.index}" role="group" tabindex="0" aria-label="${escape(note)}" title="${escape(note)}">${draw(node.body)}</span>`;
      }
      case 'sum': return box('sum', draw(node.first) + node.rest.map(n => box('product', op(n.op) + draw(n.body))).join(''));
      case 'unary': return box('unary', escape(node.op) + draw(node.body));
      case 'product': return box('product', draw(node.left) + op(node.op) + draw(node.right));
      case 'group': return box('group', '(' + draw(node.body) + ')');
      case 'sub': case 'sup': return box(node.type === 'sub' ? 'low' : 'high', `${draw(node.base)}<${node.type}>${draw(node.script)}</${node.type}>`);
      case 'frac': return box('fraction', '<span class="eq-axis" aria-hidden="true">=</span>' + box('numerator', draw(node.numerator)) + box('denominator', draw(node.denominator)));
      case 'root': return box('root', `<svg viewBox="0 0 18 24" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M1 14 H4 L8 23 L16 1 H18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${box('radicand', draw(node.body))}`);
      default: throw new TypeError(`Unknown math layout node ${node.type}`);
    }
  }
  return `${draw(sides[0])}${box('rhs', op('=') + draw(sides[1]))}`;
}
