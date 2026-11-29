import test from 'node:test';
import assert from 'node:assert/strict';
import { compileExpression, marchingSquares, sampleGrid, sampleVectorField } from '../../../src/catalog/expr/index.mjs';

const compile = (source, parameters) => {
  const r = compileExpression(source, { variables: ['x', 'y'], parameters });
  assert.ok(r.ok, JSON.stringify(r.diagnostics));
  return r.program;
};
const domain = { xDomain: [-1, 1], yDomain: [-1, 1], xCount: 3, yCount: 3 };

test('scalar grid is regular, ordered by rows of y, with null holes and slider support', () => {
  const p = compile('a*x+y^2', [{ name: 'a', range: [0, 4], default: 1 }]);
  const r = sampleGrid(p, { ...domain, xCount: 5, parameters: { a: 2 } });
  assert.deepEqual(r, { ok: true, diagnostics: [], grid: {
    xs: [-1, -.5, 0, .5, 1], ys: [-1, 0, 1], values: [[-1, 0, 1, 2, 3], [-2, -1, 0, 1, 2], [-1, 0, 1, 2, 3]],
  } });
  const hole = sampleGrid(compile('sqrt(x-y)'), domain).grid;
  assert.equal(hole.values[0][0], 0);
  assert.equal(hole.values[2][0], null);
  assert.deepEqual(JSON.parse(JSON.stringify(hole)), hole);
  assert.deepEqual(sampleGrid(p, domain), sampleGrid(p, domain));
});

test('vector field gives exact components, direction and magnitude, including zero and undefined', () => {
  const rotating = sampleVectorField(compile('-y'), compile('x'), domain).grid;
  assert.deepEqual(rotating.values[1][2], { u: 0, v: 1, direction: [0, 1], magnitude: 1 });
  assert.deepEqual(rotating.values[1][1], { u: 0, v: 0, direction: null, magnitude: 0 });
  assert.equal(rotating.values[2][2].magnitude, Math.SQRT2);
  for (const row of rotating.values) for (const p of row) {
    if (p.direction) assert.ok(Math.abs(Math.hypot(...p.direction) - 1) < 1e-12);
  }
  assert.equal(sampleVectorField(compile('1/x'), compile('0'), domain).grid.values[0][1], null);
  const tiny = sampleVectorField(compile('5e-324'), compile('5e-324'), domain).grid.values[0][0];
  assert.ok(Math.abs(Math.hypot(...tiny.direction) - 1) < 1e-12);
  assert.equal(sampleVectorField(compile('1.7e308'), compile('1.7e308'), domain).grid.values[0][0], null);
});

test('marching squares gives exact straight levels on a plane, in level order', () => {
  const { grid } = sampleGrid(compile('x+y'), domain);
  const { contours } = marchingSquares(grid, [-0.5, 0, 0.5, 4]);
  assert.deepEqual(contours.map(c => c.level), [-0.5, 0, 0.5, 4]);
  for (const { level, segments } of contours.slice(0, 3)) {
    assert.ok(segments.length > 0);
    for (const [a, b] of segments) {
      assert.notDeepEqual(a, b);
      for (const [x, y] of [a, b]) assert.equal(x + y, level);
    }
  }
  assert.deepEqual(contours[3].segments, []);
  assert.deepEqual(marchingSquares(JSON.parse(JSON.stringify(grid)), [-0.5, 0, 0.5, 4]).contours, contours);
});

test('circle contour converges and adjacent cells share the same endpoints', () => {
  const { grid } = sampleGrid(compile('x^2+y^2'), { xDomain: [-2, 2], yDomain: [-2, 2], xCount: 65, yCount: 65 });
  const [{ segments }] = marchingSquares(grid, [1]).contours;
  assert.ok(segments.length > 70);
  const degrees = new Map();
  for (const edge of segments) for (const [x, y] of edge) {
    assert.ok(Math.abs(x * x + y * y - 1) < 0.002);
    const k = `${x},${y}`;
    degrees.set(k, (degrees.get(k) ?? 0) + 1);
  }
  assert.ok([...degrees.values()].every(n => n === 2));
});

test('saddle connectivity uses bilinear data; exact saddles and flat level edges are retained', () => {
  const both = [0, 1];
  const coarse = { xs: both, ys: both, values: [[5, -2], [-2, .1]] }; // center positive, determinant negative
  const [segments] = marchingSquares(coarse, [0]).contours.map(c => c.segments);
  assert.equal(segments.length, 2);
  assert.equal(segments[0][0][1], 0); // bottom to left; positive corners are separated
  assert.equal(segments[0][1][0], 0);
  assert.equal(segments[1][0][0], 1); // right to top
  assert.equal(segments[1][1][1], 1);
  const q = compile('x*y');
  const coarseSaddle = sampleGrid(q, { ...domain, xCount: 2, yCount: 2 }).grid;
  const rays = marchingSquares(coarseSaddle, [0]).contours[0].segments;
  assert.equal(rays.length, 4);
  assert.ok(rays.every(segment => segment.some(([x, y]) => x === 0 && y === 0)));
  const fineSaddle = sampleGrid(q, domain).grid;
  const edges = marchingSquares(fineSaddle, [0]).contours[0].segments;
  assert.equal(edges.length, 4);
  assert.ok(edges.every(s => s.every(p => p[0] === 0) || s.every(p => p[1] === 0)));
  const branch = marchingSquares({ xs: both, ys: both, values: [[0, 0], [1, -1]] }, [0]).contours[0].segments;
  assert.deepEqual(branch, [[[0, 0], [1, 0]], [[.5, 1], [.5, 0]]]);
});

test('null cells and constant cells do not invent isolines; malformed grids are refused', () => {
  const coords = { xs: [0, 1], ys: [0, 1] };
  for (const values of [[[null, 1], [-1, -1]], [[0, 0], [0, 0]]]) {
    assert.deepEqual(marchingSquares({ ...coords, values }, [0]).contours[0].segments, []);
  }
  const huge = { ...coords, values: [[-1e308, 1e308], [-1e308, 1e308]] };
  assert.deepEqual(marchingSquares(huge, [0]).contours[0].segments, [[[.5, 0], [.5, 1]]]);
  for (const grid of [{ ...coords, values: [[0, 1], [1]] }, { ...coords, values: [[0, 1], [1, Infinity]] },
    { ...huge, xs: [1, 0] }, { ...huge, ys: [-1e308, 1e308] }]) {
    assert.equal(marchingSquares(grid, [0]).ok, false);
  }
  for (const levels of [[], [0, 0], [NaN], Array(17).fill(1)]) assert.equal(marchingSquares(huge, levels).ok, false);
  for (const opts of [{ ...domain, xCount: 130 }, { ...domain, yCount: 1 }, { ...domain, yVariable: 'x' }]) {
    assert.equal(sampleGrid(compile('x'), opts).ok, false);
  }
});
