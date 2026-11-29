import { clean, fail, finite, list, ok, range, record, result } from './data.mjs';

export const expressionLimits = Object.freeze({ sourceLength: 2048, depth: 32, nodes: 256, variables: 8, parameters: 8 });
const programs = new WeakMap();
const identifier = /^[A-Za-z_][A-Za-z_0-9]{0,31}$/;
const constants = new Map([['pi', Math.PI], ['e', Math.E]]);
const reserved = new Set(['if', '__proto__', 'prototype', 'constructor']);
const log10 = Math.log10;
const unary = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
  exp: Math.exp, ln: Math.log, log: log10, log2: Math.log2, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs,
  floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign };
const functions = new Map(Object.entries(unary).map(([name, fn]) => [name, [fn, 1, 1]]));
functions.set('atan2', [(y, x) => Math.atan2(clean(y), clean(x)), 2, 2]);
functions.set('min', [Math.min, 2, 8]);
functions.set('max', [Math.max, 2, 8]);
export const validName = name => typeof name === 'string' && identifier.test(name) &&
  !constants.has(name) && !reserved.has(name) && !functions.has(name);

function expressionError(source, code, offset, message, repair, path = '/expression') {
  const lines = source.slice(0, offset).split(/\r\n?|[\n\u2028\u2029]/u);
  fail(code, path, message, repair, { offset, line: lines.length, column: lines.at(-1).length + 1 });
}

const bindingPower = new Map([['+', 1], ['-', 1], ['*', 2], ['/', 2], ['^', 4]]);
const comparisons = new Set(['<', '<=', '>', '>=', '==', '!=']);
function parse(source, names) {
  const error = (code, at, message, repair) => expressionError(source, code, at, message, repair);
  const syntax = (at, message, repair) => error('syntax', at, message, repair);
  if (!source.length) syntax(0, 'The expression is empty.', 'Provide a number, variable or formula.');
  if (source.length > expressionLimits.sourceLength) error('source-limit', expressionLimits.sourceLength,
    `Expressions are limited to ${expressionLimits.sourceLength} characters.`, 'Shorten or split this formula.');

  const whitespace = /\s*/y;
  const tokens = /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|<=|>=|==|!=|[+*/^(),<>-]/y;
  let next = 0;
  function read() {
    whitespace.lastIndex = next;
    whitespace.exec(source);
    const at = whitespace.lastIndex;
    if (at === source.length) return { text: '', at };
    tokens.lastIndex = at;
    const found = tokens.exec(source);
    if (!found) syntax(at, 'This character is not part of the expression grammar.',
      'Use numbers, declared names, parentheses and the listed arithmetic operators.');
    next = tokens.lastIndex;
    return { text: found[0], at };
  }
  let token = read(), count = 0;
  const take = () => { const previous = token; token = read(); return previous; };
  function expect(text, message, repair) {
    if (token.text !== text) syntax(token.at, message, repair);
    return take();
  }
  const comma = () => expect(',', 'Expected a comma between arguments.', 'Separate the arguments with commas.');
  const close = () => expect(')', 'Expected a closing parenthesis.', 'Close the parenthesized expression or function call.');
  function guard(depth, at) {
    if (depth > expressionLimits.depth) error('depth-limit', at, `Expression depth exceeds ${expressionLimits.depth}.`,
      'Reduce nested operations or split the formula.');
  }
  function node(op, at, args = [], value) {
    const depth = 1 + Math.max(0, ...args.map(n => n.depth));
    guard(depth, at);
    if (++count > expressionLimits.nodes) error('node-limit', at, `Expressions are limited to ${expressionLimits.nodes} nodes.`, 'Simplify or split this formula.');
    return { op, at, args, value, depth };
  }
  function primary(depth) {
    const { text, at } = token;
    if (text === '-') { take(); return node('neg', at, [arithmetic(3, depth + 1)]); }
    if (text === '(') { take(); const value = arithmetic(0, depth + 1); close(); return value; }
    if (/^[\d.]/.test(text)) {
      const value = Number(text);
      if (!finite(value)) error('number-range', at, 'This numeric literal is outside the finite number range.', 'Use a smaller number or exponent.');
      take(); return node('number', at, [], value);
    }
    if (!/^[A-Za-z_]/.test(text)) syntax(at, 'Expected a number, variable, or parenthesized expression.', 'Insert the missing operand.');
    take();
    if (text === 'if' || functions.has(text)) {
      expect('(', 'Expected an opening parenthesis after the function name.', 'Call the function with parentheses and its required arguments.');
      if (text === 'if') {
        const a = arithmetic(0, depth + 1);
        if (!comparisons.has(token.text)) syntax(token.at, 'An if condition needs a comparison.', 'Compare two numeric expressions, then supply the two branches.');
        const comparison = take();
        const test = node(comparison.text, comparison.at, [a, arithmetic(0, depth + 1)]);
        comma(); const yes = arithmetic(0, depth + 1);
        comma(); const no = arithmetic(0, depth + 1);
        close(); return node('if', at, [test, yes, no]);
      }
      const [fn, min, max] = functions.get(text), args = [];
      const arity = () => error('arity', at, `The ${text} function takes ${min === max ? min : `${min} to ${max}`} arguments.`, 'Use the listed number of arguments.');
      if (token.text !== ')') {
        do {
          if (args.length === max) arity();
          args.push(arithmetic(0, depth + 1));
          if (token.text !== ',') break;
          take();
        } while (true);
      }
      if (args.length < min) arity();
      close(); return node(text, at, args, fn);
    }
    if (constants.has(text)) return node('number', at, [], constants.get(text));
    if (names.has(text)) return node('variable', at, [], names.get(text));
    error('unknown-name', at, 'This name is not declared or a built-in function or constant.', 'Check the spelling or declare it as a variable or parameter.');
  }
  function arithmetic(min, depth) {
    guard(depth, token.at);
    let lhs = primary(depth);
    while (bindingPower.has(token.text) && bindingPower.get(token.text) >= min) {
      const { text, at } = take(), power = bindingPower.get(text);
      lhs = node(text, at, [lhs, arithmetic(text === '^' ? power : power + 1, depth + 1)]);
    }
    return lhs;
  }
  const tree = arithmetic(0, 1);
  if (comparisons.has(token.text)) syntax(token.at, 'Comparisons are only allowed in an if condition.', 'Use if(comparison, true value, false value).');
  if (token.text) syntax(token.at, 'Unexpected input after the expression.', 'Use explicit multiplication and remove any extra tokens.');
  return tree;
}

function declare(name, names, path) {
  if (!validName(name) || names.has(name)) fail('invalid-name', path, 'Expected a unique, unreserved name (up to 32 ASCII letters, digits or underscores, not starting with a digit).', 'Choose a different variable or parameter name.');
  names.set(name, names.size);
  return name;
}
export function compileExpression(source, options = {}) {
  return result(() => {
    if (typeof source !== 'string') fail('invalid-input', '/expression', 'Expected an expression string.', 'Supply a formula as text.');
    const input = record(options, ['variables', 'parameters'], '');
    const names = new Map();
    const variables = list(input.variables ?? [], 0, expressionLimits.variables, '/variables').map((name, i) => declare(name, names, `/variables/${i}`));
    const parameters = list(input.parameters ?? [], 0, expressionLimits.parameters, '/parameters').map((value, i) => {
      const path = `/parameters/${i}`, p = record(value, ['name', 'range', 'default'], path);
      const name = declare(p.name, names, `${path}/name`), limits = range(p.range, `${path}/range`);
      if (!finite(p.default) || p.default < limits[0] || p.default > limits[1]) {
        fail('invalid-parameter', `${path}/default`, 'The parameter default must be finite and within its range.', 'Choose a default inside the declared slider range.');
      }
      return Object.freeze({ name, range: Object.freeze(limits), default: clean(p.default) });
    });
    const tree = parse(source, names);
    const program = Object.freeze({ variables: Object.freeze(variables), parameters: Object.freeze(parameters) });
    programs.set(program, { source, tree });
    return ok({ program });
  });
}

export function bind(program, variables, parameters, axes = [], path = '/program', parameterPath = '/parameters') {
  const compiled = programs.get(program);
  if (!compiled) fail('invalid-program', path, 'Expected a program from compileExpression.', 'Compile the expression first and keep the returned program in memory.');
  const values = record(variables, program.variables, '/variables');
  const overrides = record(parameters, program.parameters.map(p => p.name), parameterPath);
  const slots = program.variables.map(name => {
    if (axes.includes(name)) return 0;
    const value = values[name];
    if (!finite(value)) fail('invalid-variable', `/variables/${name}`, 'This declared variable needs a finite value.', 'Supply a numeric value or select the corresponding sampling axis.');
    return clean(value);
  });
  for (const { name, range: [lo, hi], default: fallback } of program.parameters) {
    const value = Object.hasOwn(overrides, name) ? overrides[name] : fallback;
    if (!finite(value) || value < lo || value > hi) fail('invalid-parameter', `${parameterPath}/${name}`, 'This parameter value is outside its declared range or is not finite.', 'Use a finite value within the slider range.');
    slots.push(clean(value));
  }
  return { ...compiled, slots, axes: axes.map(name => program.variables.indexOf(name)) };
}

export const phaseLimit = 1e8;
// At large angles the phase of the input is too coarsely represented for the
// interval sampler to certify a varying tangent argument. Point values can still
// use the built-in there. For small angles use the same pole convention in both.
export function phaseIn(lo, hi, phase, period) {
  const n = Math.ceil((lo - phase) / period);
  for (let k = n - 1; k <= n + 1; k++) {
    const at = phase + k * period;
    if (lo <= at && at <= hi) return true;
  }
  return false;
}

function run(node, slots, report) {
  const { op, at, args, value } = node;
  if (op === 'number') return value;
  if (op === 'variable') return slots[value];
  const a = run(args[0], slots, report);
  if (a === null) return null;
  if (op === 'if') return run(args[a ? 1 : 2], slots, report);
  const b = args.length > 1 ? run(args[1], slots, report) : null;
  if (args.length > 1 && b === null) return null;
  let answer;
  switch (op) {
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    case '==': return a === b;
    case '!=': return a !== b;
    case '+': answer = a + b; break;
    case '-': answer = a - b; break;
    case 'neg': answer = -a; break;
    case '*': answer = a * b; break;
    case '/': answer = a / b; break;
    case '^': answer = a ** b; break;
    case 'tan': answer = Math.abs(a) <= phaseLimit && phaseIn(a, a, Math.PI / 2, Math.PI) ? NaN : value(a); break;
    case 'atan2': answer = a === 0 && b === 0 ? NaN : value(a, b); break;
    case 'min': case 'max':
      answer = value(a, b);
      for (let i = 2; i < args.length; i++) {
        const c = run(args[i], slots, report);
        if (c === null) return null;
        answer = value(answer, c);
      }
      break;
    default: answer = value(a);
  }
  if (finite(answer)) return answer;
  if (report) {
    const division = op === '/' && b === 0;
    const message = division ? 'The denominator is zero.' : Number.isNaN(answer) ?
      'This operation is not defined for these real inputs.' : 'This operation has no finite result for these inputs.';
    report(at, message, division ? 'Change the input or restrict the domain away from zero denominators.' :
      'Change the inputs or use a piecewise definition to avoid undefined or overflowing operations.');
  }
  return null;
}

export function point(bound, coordinates) {
  for (let i = 0; i < bound.axes.length; i++) if (bound.axes[i] !== -1) bound.slots[bound.axes[i]] = coordinates[i];
  const value = run(bound.tree, bound.slots);
  return value === null ? null : clean(value);
}
export function evaluateExpression(program, options = {}) {
  return result(() => {
    const input = record(options, ['variables', 'parameters'], '');
    const bound = bind(program, input.variables ?? {}, input.parameters ?? {});
    const value = run(bound.tree, bound.slots, (at, message, repair) => expressionError(bound.source, 'undefined-value', at, message, repair));
    return ok({ value: clean(value) });
  });
}