import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, compile, compileFallback, registeredKinds, render } from '../../../src/catalog/index.mjs';
import { unpackSegments } from '../../../src/catalog/lib/space/curves.mjs';

const options = { capabilities: ['compute.expr'] };
const ids = ['number-line', 'coordinate-plane', 'geometry-figure', 'function-plot', 'parametric-curve', 'vector-diagram', 'vector-field', 'embedding-plot', 'contour'];
const byId = Object.fromEntries(registeredKinds.map(m => [m.id, m]));
const example = (kind, i = 0) => structuredClone(byId[kind].examples[i]);
const compileExample = e => compile(e.brief, e.proposal, options);
const good = r => { assert.equal(r.ok, true, JSON.stringify(r.diagnostics)); return r; };
const error = (r, path, code) => {
  assert.equal(r.ok, false);
  assert.ok(r.diagnostics.some(d => d.path === path && (!code || d.code === code)), JSON.stringify(r.diagnostics));
};
const claim = (e, id) => e.brief.claims.find(c => c.id === id);

for (const kind of ids) test(`${kind}: both examples render deterministically with a bound, equivalent alternative`, () => {
  assert.deepEqual(byId[kind].examples.map(e => e.level), ['introductory', 'advanced']);
  for (const e of byId[kind].examples) {
    const a = good(compileExample(e));
    assert.equal(a.kind, kind);
    assert.match(render(a), /<svg/);
    assert.doesNotMatch(render(a), /<script|<iframe|\bonload=/);
    assert.deepEqual(a, compileExample(structuredClone(e)));
    assert.ok(a.refs.length && a.alt.length);
    const target = catalog.kinds.find(k => k.id === kind).fallback;
    if (byId[target] || target === 'words') {
      const b = good(compileFallback(e.brief, e.proposal, options));
      assert.equal(b.kind, target);
      assert.deepEqual(b.alt, a.alt);
      assert.deepEqual(b.bindings, a.bindings);
      assert.deepEqual(b.refs, a.refs);
      if (catalog.kinds.find(k => k.id === kind).requires.length) assert.equal(good(compile(e.brief, e.proposal)).revision, b.revision);
    }
  }
});

for (const [kind, target, fields] of [
  ['function-plot', 'line', { dataset: 'samples' }],
  ['contour', 'heatmap', { datasets: ['south', 'north'], rowAxis: 'y' }],
]) {
  test(`${kind} → ${target}: first-edge adapter uses already checked datasets`, () => {
    const e = example(kind), original = good(compileExample(e));
    assert.deepEqual(byId[kind].fallback(e.proposal.fields, original.spec, target), fields);
  });
  test(`${kind} → ${target} renders both examples`, () => {
    for (const e of byId[kind].examples) {
      const fallback = good(compileFallback(e.brief, e.proposal, options));
      assert.equal(fallback.kind, target);
      assert.deepEqual(fallback.alt, good(compileExample(e)).alt);
      assert.match(render(fallback), new RegExp(`data-va-kind="${target}"`));
    }
  });
}

test('function labels use sampler roots, extrema and intercepts', () => {
  const r = good(compileExample(example('function-plot'))), [plot] = r.spec.plots;
  assert.equal(plot.marks.filter(m => m.roles.includes('Root')).length, 2);
  const vertex = plot.marks.find(m => m.roles.includes('Min'));
  assert.ok(vertex.roles.includes('y-intercept') && Math.abs(vertex.x) < 1e-6 && vertex.y === -4);
  for (const label of ['Root', 'Min', 'y-intercept']) assert.ok(render(r).includes(label));
  assert.ok(r.alt.some(b => b.headers?.[0] === 'Numerical candidate'));
});

test('function keeps separate paths around a pole and refuses a bridging line fallback', () => {
  const e = example('function-plot');
  claim(e, 'f').text = '1/x';
  e.proposal.fields.domain = [-3, 3];
  e.brief.datasets[0].rows = [{ x: -1, y: -1 }, { x: 1, y: 1 }];
  const r = good(compileExample(e)), [p] = r.spec.plots;
  assert.ok(p.breaks.some(b => b.from <= 0 && b.to >= 0));
  const parts = unpackSegments(p.segments);
  assert.ok(parts.length >= 2 && parts.every(s => Math.sign(s[0][0]) === Math.sign(s.at(-1)[0])));
  const traces=[...render(r).matchAll(/data-va-trace="([^"]+)"/g)].map(([,attr])=>JSON.parse(attr.replaceAll('&quot;','"')));
  assert.equal(traces.length,3);
  for(const {segments} of traces) {
    assert.ok(segments.length>=2);
    assert.ok(segments.every(s=>Math.sign(s[0][2])===Math.sign(s.at(-1)[2])));
  }
  assert.equal(byId[r.kind].fallback(e.proposal.fields, r.spec), null);
});

test('parametric curve gaps in either coordinate do not become fallback segments', () => {
  const e = example('parametric-curve');
  claim(e, 'u').text = 't';
  claim(e, 'v').text = '1/t';
  e.proposal.fields.domain = [-3, 3];
  for (let i = 0; i < 4; i++) {
    const t = -3 + i * 2;
    e.brief.datasets[0].rows[i].y = t;
    e.brief.datasets[1].rows[i].y = Math.round(1e6 / t) / 1e6;
  }
  const r = good(compileExample(e));
  assert.ok(r.spec.breaks.length > 0);
  assert.ok(unpackSegments(r.spec.segments).every(p => Math.sign(p[0][2]) === Math.sign(p.at(-1)[2])));
  const fallback = good(compile(e.brief, e.proposal));
  assert.equal(fallback.kind, 'coordinate-plane');
  assert.deepEqual(fallback.spec.edges, []);
  assert.deepEqual(fallback.alt, r.alt);
});

test('source claims, not writer expressions or values, govern geometry and functions', () => {
  const e = example('function-plot');
  e.proposal.fields.curves[0].formula = '<svg onload=x>';
  error(compileExample(e), '/fields/curves/0/formula', 'invalid-proposal');
  e.proposal.fields.curves[0].formula = 'f';
  claim(e, 'f').text = 'Math.sin(x)';
  error(compileExample(e), '/fields/curves/0/formula');
  claim(e, 'f').text = 'x^2 + 1';
  error(compileExample(e), '/fields/dataset');
  claim(e, 'f').scope = 'illustrative';
  error(compileExample(e), '/fields/curves/0/formula', 'source-unverified');
  const plane = example('coordinate-plane');
  plane.proposal.fields.polygons[0].vertices = ['point-1', 'point-3', 'point-2', 'point-4'];
  error(compileExample(plane), '/fields/polygons/0/vertices');
  const interval = example('number-line');
  claim(interval, 'alert').text = '[-∞, 0)';
  error(compileExample(interval), '/fields/intervals/0');
});

test('field samples distinguish the zero vector and carry exact signed components', () => {
  const { spec } = good(compileExample(example('vector-field')));
  const { xs, ys, values } = spec.grid;
  assert.deepEqual(values[ys.indexOf(0)][xs.indexOf(0)], { u: 0, v: 0, magnitude: 0, direction: null });
  assert.deepEqual(values[ys.indexOf(0)].at(-1), { u: 0, v: 2, magnitude: 2, direction: [0, 1] });
  const e = example('vector-field');
  e.brief.datasets[0].rows[0].y = 42;
  error(compileExample(e), '/fields/datasets');
});

test('contour of an exact saddle retains both zero branches', () => {
  const r = good(compileExample(example('contour', 1)));
  const flat = r.spec.lines.find(c => c.level === 0).parts.flat();
  const pairs = Array.from({ length: flat.length / 4 }, (_, i) => flat.slice(i * 4, i * 4 + 4));
  assert.ok(pairs.some(([x, y, a, b]) => x === y && a === b && x !== a));
  assert.ok(pairs.some(([x, y, a, b]) => x === -y && a === -b && x !== a));
});

test('analogy endpoints are ordered, and groups have nonoverlapping membership', () => {
  const e = example('embedding-plot');
  const r = good(compileExample(e));
  assert.deepEqual(r.spec.compare.pairs.map(p => [p.from, p.to]), [[0, 1], [2, 3]]);
  assert.ok(r.alt.some(a => a.rows?.some(row => row[0] === 'boy → girl' && row[1] === '(0, 2)')));
  e.proposal.fields.clusters[1].members[0] = 'point-1';
  error(compileExample(e), '/fields/clusters/1/members/0');
});

test('coordinate-plane optionally shows each directed polygon edge and closes the accessible traversal', () => {
  const e = example('coordinate-plane');
  const legacy = good(compileExample(e));
  const [polygon] = e.proposal.fields.polygons;
  polygon.directed = false;
  assert.deepEqual(good(compileExample(e)), legacy);
  assert.doesNotMatch(render(legacy), /data-va-polygon-direction/);

  // Reverse the example boundary to check that arrows follow the input order.
  polygon.vertices.reverse();
  polygon.directed = true;
  const directed = good(compileExample(e));
  const html = render(directed);
  const points = /<polygon[^>]* points="([^"]+)"/.exec(html)[1].split(' ').map(pair => pair.split(',').map(Number));
  const arrows = [...html.matchAll(/data-va-polygon-direction="0"[^>]*><g[^>]*><path[^>]* d="M([^L]+)L([^"]+)"/g)];
  assert.equal(arrows.length, 3 * points.length);
  for (const [index, [, start, end]] of arrows.slice(0, points.length).entries()) {
    const [x1, y1] = start.split(' ').map(Number), [x2, y2] = end.split(' ').map(Number);
    const [a, b] = [points[index], points[(index + 1) % points.length]];
    assert.ok((x2 - x1) * (b[0] - a[0]) + (y2 - y1) * (b[1] - a[1]) > 0);
  }
  assert.ok(directed.alt.some(alt => alt.rows?.some(([, traversal]) => traversal === 'D → C → B → A → D')));
});
