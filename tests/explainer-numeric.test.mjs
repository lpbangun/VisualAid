import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '@visualaid/core/explainer';
const { calculate, evaluateCurve, readout } = model;

const op = (op, a, b) => ({ op, args: [a, b] });
const square = { id: 'square', label: 'Square', coefficients: [op('multiply', 1e6, 1e6), op('multiply', -2, 1e6), 1] };
const finite = (value, exact = true) => ({ kind: 'finite', value, exact });

test('admitted cancellation retains sign and small nonzero values, separately from a true zero or hole', () => {
  const hole = { ...square, pole: 1e6 };
  assert.deepEqual(evaluateCurve(hole, 999999.999999, {}), finite(-.000001));
  assert.deepEqual(evaluateCurve(hole, 1e6, {}), { kind: 'hole', limit: 0, exact: true });
  assert.deepEqual(evaluateCurve(square, 999999.999, {}), finite(.000001));
  assert.deepEqual(evaluateCurve(square, 999999.999999, {}), finite(1e-12));
  assert.deepEqual(evaluateCurve(square, 1e6, {}), finite(0));
});

test('decimal author intent, exact dyadic samples, decimal text exactness and numeric compatibility', () => {
  assert.equal(calculate(op('add', .1, .2), {}), .3);
  assert.deepEqual(readout(op('multiply', 4.1, {param:'count'}), { count: 6 }), { value: 24.6, exact: true });
  const identity = { ...square, coefficients: [0, 1] };
  assert.deepEqual(evaluateCurve(identity, .1, {}), finite(.1));
  assert.deepEqual(evaluateCurve(identity, .1 + .2, {}), finite(.1 + .2, false));
  assert.deepEqual(evaluateCurve(identity, 1 / 128, {}), finite(1 / 128));
  assert.deepEqual(evaluateCurve(identity, Number.MIN_VALUE, {}), finite(Number.MIN_VALUE, false));
  assert.deepEqual(evaluateCurve({ ...identity, coefficients: [.5, .5], pole: -1 }, -1, {}), {kind:'hole', limit:.5, exact:true});
  assert.deepEqual(evaluateCurve({ ...identity, coefficients: [1], pole: 0 }, 3, {}), finite(1 / 3, false));
});

test('results round to nearest binary64, ties to even, without faking exactness near underflow', () => {
  const half = { ...square, coefficients: [0, .5] };
  assert.deepEqual(evaluateCurve(half, Number.MIN_VALUE, {}), finite(0, false));
  assert.deepEqual(evaluateCurve(half, -3 * Number.MIN_VALUE, {}), finite(-2 * Number.MIN_VALUE, false));
  const midpoint = { ...square, coefficients: [1, .5] };
  assert.deepEqual(evaluateCurve(midpoint, Number.EPSILON, {}), finite(1, false));
  assert.deepEqual(evaluateCurve(midpoint, 3 * Number.EPSILON, {}), finite(1 + 2 * Number.EPSILON, false));
});

test('invalid arguments and unrepresentable results do not masquerade as finite model output', () => {
  for (const x of [Infinity, -Infinity, NaN, '1']) assert.throws(() => evaluateCurve(square, x, {}), RangeError);
  for (const v of [Infinity, NaN, undefined, '1']) assert.throws(() => calculate({param:'n'}, {n:v}), RangeError);
  assert.throws(() => evaluateCurve(square, Number.MAX_VALUE, {}), RangeError);
  assert.throws(() => calculate({op:'divide',args:[1,2]}, {}), TypeError);
});
