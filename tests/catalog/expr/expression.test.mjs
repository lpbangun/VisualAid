import test from 'node:test';
import assert from 'node:assert/strict';
import { compileExpression, evaluateExpression, expressionLimits } from '../../../src/catalog/expr/expression.mjs';

const compile = (text, options) => {
  const r = compileExpression(text, options);
  assert.ok(r.ok, JSON.stringify(r.diagnostics));
  return r.program;
};
const value = (text, declaration, bindings) => {
  const r = evaluateExpression(compile(text, declaration), bindings);
  assert.ok(r.ok, JSON.stringify(r.diagnostics));
  return r.value;
};

test('arithmetic precedence, right-associative powers, decimal/scientific literals and constants', () => {
  for (const [text, answer] of [
    ['-2^2', -4], ['(-2)^2', 4], ['2^3^2', 512], ['2^-3^2', 1 / 512], ['2*-3+-4', -10],
    ['12/3/2+10-3-2', 7], ['e^0 + .5e+1 + 1.', 7], ['pi', Math.PI], ['-0', 0],
    ['1^1e300', 1], ['0^0', 1],
  ]) assert.equal(value(text), answer, text);
});

test('fixed functions and real finite domains', () => {
  const unary = 'sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh exp ln log log2 sqrt cbrt abs floor ceil round sign'.split(' ');
  for (const fn of unary) {
    const x = fn === 'acosh' ? 2 : 0.6;
    const native = { ln: Math.log, log: Math.log10 }[fn] ?? Math[fn];
    assert.equal(value(`${fn}(${x})`), native(x), fn);
  }
  assert.equal(value('atan2(1,-1)'), Math.atan2(1, -1));
  assert.equal(value('min(7,2,-5,9)+max(7,2,-5,9)'), 4);
  for (const s of ['1/0', '0/0', '0*(1/0)', 'sqrt(-1)', 'ln(0)', 'acos(2)', 'atanh(1)', 'atan2(0,0)', 'tan(pi/2)',
    '(-2)^.5', '2^1e300', '2^(2^10000)', '1e308*100']) {
    const bad = evaluateExpression(compile(s));
    assert.equal(bad.ok, false, s);
    assert.equal(bad.diagnostics[0].code, 'undefined-value', s);
    assert.ok(bad.diagnostics[0].position.offset < s.length, s);
  }
});

test('piecewise is lazy and parameters have validated inclusive ranges and defaults', () => {
  const p = compile('if(x < 0, sqrt(-x), if(x == 0, a, sqrt(x)+a))', {
    variables: ['x'], parameters: [{ name: 'a', range: [0, 4], default: 2 }],
  });
  const at = (x, parameters) => evaluateExpression(p, { variables: { x }, parameters });
  assert.equal(at(-4).value, 2);
  assert.equal(at(0).value, 2);
  assert.equal(at(4, { a: 0 }).value, 2);
  assert.equal(at(4, { a: 4 }).value, 6);
  assert.equal(at(4, { a: 4.0001 }).diagnostics[0].path, '/parameters/a');
  assert.equal(at(4, { b: 1 }).ok, false);
  for (const [op, bit] of [['<', 0], ['<=', 1], ['==', 1], ['!=', 0], ['>=', 1], ['>', 0]]) {
    assert.equal(value(`if(2 ${op} 2, 1, 0)`), bit);
  }
  assert.equal(evaluateExpression(compile('if(sqrt(-1) < 2, 1, 2)')).ok, false);
  assert.equal(compileExpression('a', { variables: ['a'], parameters: [{ name: 'a', range: [0, 1], default: 0 }] }).ok, false);
  assert.equal(compileExpression('a', { parameters: [{ name: 'a', range: [1, 0], default: 0 }] }).ok, false);
  assert.equal(compileExpression('a', { parameters: [{ name: 'a', range: [0, 1], default: Infinity }] }).ok, false);
  assert.deepEqual(JSON.parse(JSON.stringify(p)), { variables: ['x'], parameters: [{ name: 'a', range: [0, 4], default: 2 }] });
  assert.equal(evaluateExpression({ ...p }).diagnostics[0].code, 'invalid-program');
});

test('hostile strings, undeclared names and closed grammar produce positional repairs', () => {
  for (const s of ['window', 'Math.sin(x)', 'x.constructor', 'x[0]', 'x["constructor"]', 'x;1', 'x=>x', '<svg/>',
    '1/*x*/', 'this', 'constructor(x)', 'x.__proto__', '`x`', '2x', '2(x)', '0xFF', 'Infinity', 'NaN',
    '1 < 2', 'if(0,1,2)', 'if(1<2<3,1,0)', 'if(1<2 || 3<4,1,0)', 'sqrt(1,2)', 'min(1)', 'sin()', '', '   ']) {
    const r = compileExpression(s, { variables: ['x'] });
    assert.equal(r.ok, false, s);
    const [d] = r.diagnostics;
    assert.equal(d.path, '/expression');
    assert.ok(d.position.offset <= s.length && d.message && d.repair, s);
    assert.ok(!JSON.stringify(r).includes('<svg'), s);
  }
  const d = compileExpression('  1 +\n  missing').diagnostics[0];
  assert.equal(d.code, 'unknown-name');
  assert.deepEqual(d.position, { offset: 8, line: 2, column: 3 });
  assert.equal(compileExpression('1e99999999').diagnostics[0].code, 'number-range');
  for (const name of ['if', 'sin', 'e', 'constructor', '__proto__', 'prototype', 'x.y']) {
    assert.equal(compileExpression('1', { variables: [name] }).diagnostics[0].code, 'invalid-name');
  }
});

test('hard source, syntax/AST depth and node limits are independent', () => {
  const { sourceLength, depth } = expressionLimits;
  assert.equal(compileExpression(' '.repeat(sourceLength - 1) + '1').ok, true);
  assert.equal(compileExpression('x'.repeat(sourceLength + 1)).diagnostics[0].code, 'source-limit');
  assert.equal(compileExpression('('.repeat(depth) + '1' + ')'.repeat(depth)).diagnostics[0].code, 'depth-limit');
  assert.equal(compileExpression('1+'.repeat(depth) + '1').diagnostics[0].code, 'depth-limit');
  assert.equal(compileExpression('-'.repeat(depth) + '1').diagnostics[0].code, 'depth-limit');
  assert.equal(compileExpression('1^'.repeat(depth) + '1').diagnostics[0].code, 'depth-limit');
  const tree = n => n === 0 ? '1' : `(${tree(n - 1)}+${tree(n - 1)})`;
  assert.equal(compileExpression(tree(7)).ok, true); // 255 nodes
  assert.equal(compileExpression(tree(8)).diagnostics[0].code, 'node-limit');
});

test('rejects accessors and coercible binding values without invoking them', () => {
  const trip = () => { throw new Error('user code ran'); };
  const options = { get variables() { return trip(); } };
  assert.equal(compileExpression('x', options).ok, false);
  const vars = ['x'];
  Object.defineProperty(vars, 0, { get: trip });
  assert.equal(compileExpression('x', { variables: vars }).ok, false);
  const p = compile('x', { variables: ['x'] });
  assert.equal(evaluateExpression(p, { variables: { get x() { return trip(); } } }).ok, false);
  assert.equal(evaluateExpression(p, { variables: { x: { valueOf: trip } } }).ok, false);
  assert.equal(evaluateExpression(p, { variables: Object.create({ x: 2 }) }).ok, false);
  assert.equal(evaluateExpression(p, { variables: { x: '2' } }).ok, false);
});

test('generated arithmetic trees agree with native arithmetic without running source as code', () => {
  let state = 3184321;
  const next = n => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) % n;
  const x = -0.25, y = 1.125;
  const primitives = [['x', x], ['y', y], ['1.5', 1.5], ['0', 0], ['3', 3], ['2', 2]];
  function tree(depth) {
    if (!depth || next(7) === 0) return primitives[next(primitives.length)];
    const [a, v] = tree(depth - 1), [b, w] = tree(depth - 1);
    switch (next(7)) {
      case 0: return [`(${a}+${b})`, v + w];
      case 1: return [`(${a}-${b})`, v - w];
      case 2: return [`(${a}*${b})`, v * w];
      case 3: return [`(${a}/(1+abs(${b})))`, v / (1 + Math.abs(w))];
      case 4: return [`(-${a})`, -v];
      case 5: return [`(${a}^3)`, v ** 3];
      case 6: return [`max(${a},${b})`, Math.max(v, w)];
    }
  }
  for (let i = 0; i < 300; i++) {
    const [formula, expected] = tree(4);
    assert.equal(value(formula, { variables: ['x', 'y'] }, { variables: { x, y } }), expected === 0 ? 0 : expected, formula);
  }
});
