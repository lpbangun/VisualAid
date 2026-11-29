import { escape } from '../../drawing.mjs';
import { bind } from '../../expr/expression.mjs';

const operators = { '+': '+', '-': '−', neg: '−', '*': '·', '<': '<', '>': '>', '<=': '≤', '>=': '≥', '==': '=', '!=': '≠' };
const precedence = { '+': 1, '-': 1, '*': 2, neg: 3, '^': 4 };
const row = (...parts) => `<mrow>${parts.join('')}</mrow>`;
const op = s => `<mo>${escape(s)}</mo>`;
const parens = s => row(op('('),s,op(')'));

// The renderer walks the already-validated evaluator tree. It never treats
// claim text as MathML and requires no author-supplied formatting syntax.
export function mathExpression(program, left = '') {
  const { source, tree } = bind(program, {}, {}, program.variables);
  const names = [...program.variables, ...program.parameters.map(p => p.name)];
  function render(n, minimum = 0) {
    const [a,b] = n.args;
    let result;
    if (n.op === 'number') {
      const token = /^(?:pi\b|e\b|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/.exec(source.slice(n.at))?.[0];
      const scientific = token?.match(/^(.+)[eE]([+-]?\d+)$/);
      result = token === 'pi' || token === 'e' ? `<mi>${token === 'pi' ? 'π' : 'e'}</mi>` : scientific ?
        row(`<mn>${escape(scientific[1])}</mn>`,op('×'),`<msup><mn>10</mn><mn>${Number(scientific[2])}</mn></msup>`) : `<mn>${escape(token ?? n.value)}</mn>`;
    } else if (n.op === 'variable') result = `<mi>${escape(names[n.value])}</mi>`;
    else if (n.op === '^') result = `<msup>${render(a,5)}${render(b)}</msup>`;
    else if (n.op === '/') result = `<mfrac>${render(a)}${render(b)}</mfrac>`;
    else if (n.op === 'sqrt' || n.op === 'cbrt') result = n.op === 'sqrt' ? `<msqrt>${render(a)}</msqrt>` : `<mroot>${render(a)}<mn>3</mn></mroot>`;
    else if (n.op === 'neg') result = row(op('−'),render(a,3));
    else if (Object.hasOwn(operators,n.op)) {
      const p = precedence[n.op] ?? 0;
      const implicit = n.op === '*' && a.op === 'number' && (b.op === 'variable' || (b.op === '^' && b.args[0].op === 'variable'));
      result = row(render(a,p),implicit ? '<mo>⁢</mo>' : op(operators[n.op]),render(b,p+(n.op === '-' ? 1 : 0)));
    } else result = row(`<mi mathvariant="normal">${escape(n.op)}</mi>`,op('('),...n.args.flatMap((arg,i) => [...(i ? [op(',')] : []),render(arg)]),op(')'));
    return (precedence[n.op] ?? 6) < minimum ? parens(result) : result;
  }
  const name = /^([a-z]+)\(([a-z]+)\)$/.exec(left);
  const lhs = name ? row(`<mi>${name[1]}</mi>`,op('('),`<mi>${name[2]}</mi>`,op(')')) : `<mi>${escape(left)}</mi>`;
  return `<math aria-label="${escape(left ? `${left} = ${source}` : source)}">${row(...(left ? [lhs,op('=')] : []),render(tree))}</math>`;
}
