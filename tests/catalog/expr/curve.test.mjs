import test from 'node:test';
import assert from 'node:assert/strict';
import { compileExpression, evaluateExpression } from '../../../src/catalog/expr/expression.mjs';
import { findIntersections, sampleFunction, sampleParametric } from '../../../src/catalog/expr/curve.mjs';

const compile = (s, variable = 'x', parameters) => {
  const r = compileExpression(s, { variables: [variable], parameters });
  assert.ok(r.ok, JSON.stringify(r.diagnostics));
  return r.program;
};
const near = (actual, expected, limit) => assert.ok(Math.abs(actual - expected) <= limit, `${actual} ≉ ${expected} (tolerance ${limit})`);
const checkBreak = (trace, x, reason, key = 'x') => {
  assert.ok(trace.breaks.some(b => b.from <= x && b.to >= x && b.reason === reason), JSON.stringify(trace.breaks));
  assert.ok(trace.segments.every(s => s[0][key] >= x || s.at(-1)[key] <= x), `A path crosses ${x}`);
};

test('adaptive chord refinement increases resolution on bends without oversampling a line', () => {
  const domain = [0, 1], options = { domain, baseIntervals: 1 };
  const straight = sampleFunction(compile('2*x+3'), options);
  const curved = sampleFunction(compile('sin(2*pi*x)'), options); // endpoints and midpoint are almost collinear
  assert.equal(straight.segments[0].length, 5);
  assert.equal(curved.segments.length, 1);
  assert.ok(curved.segments[0].length > straight.segments[0].length);
  assert.deepEqual(curved, sampleFunction(compile('sin(2*pi*x)'), options));
  assert.deepEqual(JSON.parse(JSON.stringify(curved)), curved);
});

test('roots, local maxima/minima and intercepts use finite evaluated points and state tolerance', () => {
  const p = compile('x^2-2');
  const { keyPoints } = sampleFunction(p, { domain: [-2, 2] });
  const { tolerance, roots, extrema, intercepts } = keyPoints;
  assert.equal(roots.length, 2);
  for (const [i, expected] of [-Math.sqrt(2), Math.sqrt(2)].entries()) {
    near(roots[i].x, expected, tolerance.position);
    near(roots[i].y, 0, tolerance.value);
    assert.equal(roots[i].y, evaluateExpression(p, { variables: { x: roots[i].x } }).value);
  }
  assert.deepEqual(extrema, [{ x: 0, y: -2, type: 'minimum' }]);
  assert.deepEqual(intercepts, { x: roots, y: { x: 0, y: -2 } });
  const { keyPoints: inverted } = sampleFunction(compile('3-(x-.137)^2'), { domain: [-1, 1], positionTolerance: 1e-7 });
  assert.equal(inverted.extrema.length, 1);
  near(inverted.extrema[0].x, 0.137, inverted.tolerance.position);
  near(inverted.extrema[0].y, 3, inverted.tolerance.value);
  assert.equal(inverted.extrema[0].type, 'maximum');
  assert.equal(sampleFunction(p, { domain: [1, 2] }).keyPoints.intercepts.y, null);
  assert.deepEqual(sampleFunction(compile('0'), { domain: [0, 1] }).keyPoints.roots, []);
});

test('finds off-grid tangent roots and intersections, but not a nearby nonzero minimum', () => {
  const domain = [-1, 1], c = 0.12345;
  const p = compile('(x-.12345)^2'), zero = compile('0');
  const { keyPoints: k } = sampleFunction(p, { domain });
  assert.equal(k.roots.length, 1);
  near(k.roots[0].x, c, k.tolerance.position);
  const tangent = findIntersections(p, zero, { domain });
  assert.equal(tangent.intersections.length, 1);
  near(tangent.intersections[0].x, c, tangent.tolerance.position);
  assert.equal(tangent.intersections[0].secondY, 0);
  const misses = compile('(x-.12345)^2+1e-12');
  assert.deepEqual(sampleFunction(misses, { domain }).keyPoints.roots, []);
  assert.deepEqual(findIntersections(misses, zero, { domain }).intersections, []);
  const crossing = findIntersections(compile('x^2'), compile('x+.5'), { domain: [-2, 2] });
  assert.equal(crossing.intersections.length, 2);
  for (const [i, expected] of [(1 - Math.sqrt(3)) / 2, (1 + Math.sqrt(3)) / 2].entries()) {
    near(crossing.intersections[i].x, expected, crossing.tolerance.position);
    near(crossing.intersections[i].y, crossing.intersections[i].secondY, crossing.tolerance.value);
  }
  assert.deepEqual(findIntersections(p, p, { domain }).intersections, []);
});

test('off-grid poles, same-side poles, hidden holes and two poles in one coarse interval are not joined', () => {
  const options = { domain: [-1, 1], baseIntervals: 1 };
  for (const s of ['1/(x-.12345)', '1/(x-.12345)^2', '(x-.12345)/(x-.12345)']) {
    const p = compile(s), r = sampleFunction(p, options);
    checkBreak(r, 0.12345, 'possible-pole');
    assert.ok(r.segments.some(s => s[0].x < 0) && r.segments.some(s => s.at(-1).x > 0.5));
    assert.deepEqual(r.keyPoints.roots, []);
    assert.deepEqual(findIntersections(p, compile('0'), options).intersections, []);
  }
  const pair = sampleFunction(compile('1/((x-.13)*(x-.19))'), options);
  for (const pole of [0.13, 0.19]) checkBreak(pair, pole, 'possible-pole');
  const tan = sampleFunction(compile('tan(x)'), { domain: [-2, 2] });
  for (const pole of [-Math.PI / 2, Math.PI / 2]) checkBreak(tan, pole, 'possible-pole');
  assert.deepEqual(tan.keyPoints.roots, [{ x: 0, y: 0 }]);
});

test('undefined regions and piecewise jumps stay split, continuous pieces can meet', () => {
  const options = { domain: [-1, 1] }, cutoff = 0.12345;
  const sqrt = sampleFunction(compile('sqrt(x-.12345)'), options);
  checkBreak(sqrt, cutoff, 'domain');
  assert.ok(sqrt.segments.flat().every(p => p.x >= cutoff));
  assert.equal(sqrt.keyPoints.intercepts.y, null);
  assert.deepEqual(sqrt.keyPoints.roots, [{ x: cutoff, y: 0 }]);
  const noEvidence = sampleFunction(compile('sqrt(-1)'), options);
  assert.deepEqual(noEvidence.segments, []);
  assert.deepEqual(noEvidence.breaks, [{ from: -1, to: 1, reason: 'undefined' }]);
  const jump = sampleFunction(compile('if(.12345 > x, -1, 1)'), options);
  checkBreak(jump, cutoff, 'branch');
  assert.deepEqual(jump.keyPoints.roots, []);
  const joined = sampleFunction(compile('if(.12345 <= x, x-.12345, .12345-x)'), options);
  assert.deepEqual(joined.breaks, []);
  near(joined.keyPoints.extrema[0].x, cutoff, joined.keyPoints.tolerance.position);
  const equality = sampleFunction(compile('if(x != 0, x, 1/0)'), options);
  checkBreak(equality, 0, 'branch');
  assert.deepEqual(equality.keyPoints.roots, []);
  assert.equal(equality.keyPoints.intercepts.y, null);
  const stepped = sampleFunction(compile('floor(x+.5)+.5'), options);
  checkBreak(stepped, -0.5, 'step');
  assert.deepEqual(stepped.keyPoints.roots, []);
});

test('parametric circle, break in one coordinate, and independent slider overrides', () => {
  const x = compile('cos(t)', 't'), y = compile('sin(t)', 't');
  const r = sampleParametric(x, y, { domain: [0, 2 * Math.PI] });
  assert.equal(r.segments.length, 1);
  const s = r.segments[0];
  assert.deepEqual(s[0], { t: 0, x: 1, y: 0 });
  assert.equal(s.at(-1).t, 2 * Math.PI);
  assert.ok(s.every(p => Math.abs(Math.hypot(p.x, p.y) - 1) < 1e-12));
  const gapped = sampleParametric(x, compile('1/(t-.12)', 't'), { domain: [-1, 1] });
  checkBreak(gapped, 0.12, 'possible-pole', 't');
  const slider = compile('a*t', 't', [{ name: 'a', range: [1, 3], default: 1 }]);
  const replot = sampleParametric(slider, slider, { domain: [0, 1], parameters: { a: 3 }, secondParameters: { a: 2 } });
  assert.deepEqual(replot.segments[0].at(-1), { t: 1, x: 3, y: 2 });
  assert.equal(sampleParametric(slider, slider, { domain: [0, 1] }).segments[0].at(-1).x, 1);
});

test('rejects invalid sampling options and enforces configuration and feature budgets', () => {
  const p = compile('x');
  for (const options of [{ domain: [0, 0] }, { domain: [-1e308, 1e308] }, { domain: [1, 1 + Number.EPSILON] },
    { domain: [0, 1], maxDepth: 8 }, { domain: [0, 1], baseIntervals: 129 }, { domain: [0, 1], curveTolerance: NaN },
    { domain: [0, 1], valueTolerance: 0 }, { domain: [0, 1], variable: 't' }]) {
    assert.equal(sampleFunction(p, options).ok, false);
  }
  const r = sampleFunction(compile('sin(101*x)'), { domain: [0, 50], baseIntervals: 127 });
  assert.equal(r.keyPoints.limited, true);
  assert.ok(r.keyPoints.extrema.length <= 256 && r.keyPoints.roots.length <= 256);
});
