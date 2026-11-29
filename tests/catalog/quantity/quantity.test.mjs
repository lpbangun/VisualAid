import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, compile, compileFallback, registeredKinds, render } from '@visualaid/core/catalog';
import { nice } from '../../../src/catalog/lib/quantity/chart.mjs';

const quantity = catalog.kinds.filter(k => k.family === 'quantity');
const fixture = (id, index = 0) => structuredClone(registeredKinds.find(m => m.id === id).examples[index]);
const run = ({ brief, proposal, evidence }) => compile(brief, proposal, { evidence });
function check(input, code, path) {
  const actual = run(input);
  assert.equal(actual.ok, false);
  assert.deepEqual([actual.diagnostics[0].code, actual.diagnostics[0].path], [code, path]);
}

test('all quantity kinds compile using static capability and keep equivalent fallbacks', () => {
  assert.equal(quantity.length, 17);
  for (const { id, fallback } of quantity) for (const index of [0, 1]) {
    const f = fixture(id, index);
    const result = run(f), alternate = compileFallback(f.brief, f.proposal, { evidence: f.evidence });
    assert.equal(result.kind, id, JSON.stringify(result.diagnostics));
    assert.equal(alternate.kind, fallback, JSON.stringify(alternate.diagnostics));
    assert.deepEqual(alternate.alt, result.alt);
    assert.deepEqual(alternate.bindings, result.bindings);
    assert.deepEqual(alternate.refs, result.refs);
    assert.doesNotMatch(render(result), /\b(?:NaN|Infinity)\b/);
  }
});

test('each signed comparison bar keeps its value, including the long negative bar on mobile', () => {
  const result = run(fixture('bar',1));
  const mobile = render(result).split('<div class="q-wide">')[0];
  const values = [...mobile.matchAll(/class="q-value[^\"]*">([^<]+)</g)].map(m => Number(m[1].replace('−','-')));
  assert.deepEqual(values,result.spec.rows.map(r => r.values[0]));
  assert.match(mobile,/data-va-hue="magenta"[^>]*><rect[^>]*class="q-bar"/);
  assert.match(mobile,/data-va-hue="blue"[^>]*><rect[^>]*class="q-bar"/);
});

test('nice domains include signed values, expose zero, and retain narrow spreads near the source limit', () => {
  assert.deepEqual(nice([-3.12, 5.24], { zero: true }).ticks, [-4, -2, 0, 2, 4, 6]);
  assert.deepEqual(nice([0, 0], { integer: true, zero: true }).domain, [0, 1]);
  for (const pair of [[999999.999999, 1e6], [-1e6, -999999.999999]]) {
    const { domain, ticks } = nice(pair);
    assert.ok(domain[0] <= pair[0] && domain[1] >= pair[1]);
    assert.ok(ticks.every((v, i) => i === 0 || v > ticks[i - 1]));
  }
});

test('grouped bars align categorical rows by evidence ID and reject incompatible axes', () => {
  const f = fixture('grouped-bar');
  const d = f.brief.datasets[1];
  d.rows.reverse();
  assert.deepEqual(run(f).spec.rows.map(r => r.values), [[24, 18], [12, 20]]);
  d.y.unit = 'kg';
  check(f, 'dataset-mismatch', '/fields/datasets/1');
});

test('stacks reject signed parts and shares keep a 100-square grid with zero and tied remainders', () => {
  const s = fixture('stacked-bar');
  s.brief.datasets[1].rows[1].y = -1;
  check(s, 'encoding-mismatch', '/fields/datasets/1');
  const p = fixture('part-whole', 1);
  p.brief.datasets[0].rows.forEach((r, i) => { r.y = i < 3 ? 1 : 0; });
  const r = run(p);
  assert.equal(r.spec.total, 3);
  assert.deepEqual(r.spec.parts.map(p => p.cells), [34, 33, 33, 0]);
  assert.match(render(r), /largest-remainder rounding/);
});

test('line families can preserve independent numeric observations, and fallback does not manufacture aligned values', () => {
  const f = fixture('multi-line');
  f.brief.datasets[1].rows[1].x = 4.5;
  const r = run(f);
  assert.equal(r.spec.series[1].rows[1].x, 4.5);
  const fallback = compileFallback(f.brief, f.proposal);
  assert.equal(fallback.kind, 'value-table');
  assert.equal(fallback.spec.blocks.filter(b => b.type === 'table').length, 2);
  assert.match(render(fallback), /4\.5/);
  assert.doesNotMatch(render(run(fixture('scatter'))), /<polyline/);
});

test('distribution summaries preserve raw observations and correctly handle inclusive bin edges and tied quartiles', () => {
  const h = fixture('histogram');
  [0, 0.25, 0.25, 0.5, 0.625, 0.75, 0.9, 0.999999, 1].forEach((y, i) => { h.brief.datasets[0].rows[i].y = y; });
  const hist = run(h);
  assert.deepEqual(hist.spec.buckets.map(b => b.count), [1, 2, 2, 4]);
  assert.equal(hist.alt.at(-1).rows.length, 9);
  const b = run(fixture('box'));
  assert.deepEqual(b.spec.series[0].five, [9, 11, 12, 16, 20]);
  const dots = render(run(fixture('dot-strip')));
  assert.equal([...dots.matchAll(/class="q-dot-mark"/g)].length, 18); // six observations per responsive view
});

test('threshold, bands and stat bind evidence rather than accepting writer-supplied values', () => {
  const t = fixture('threshold-bars');
  assert.deepEqual(run(t).alt.at(-1).rows.map(r => r.at(-1)), ['Below', 'At cutoff', 'Above', 'Below']);
  t.proposal.fields.cutoff.row = 15;
  check(t, 'invalid-field', '/fields/cutoff/row');
  const bands = fixture('banded-bars');
  const firstRow = bands.brief.datasets[1].rows[0];
  bands.brief.datasets[1].rows[0] = { ...firstRow, y: firstRow.y - 1 };
  check(bands, 'dataset-mismatch', '/fields/bands/0');
  const s = fixture('stat', 1);
  assert.equal(run(s).spec.delta, -2.625);
  assert.match(render(run(s)), /−|-2\.625 pp/);
  s.proposal.fields.comparison = s.proposal.fields.headline;
  check(s, 'invalid-field', '/fields/comparison');
});

test('heatmap binds every cell in the dense spectrogram and attention preserves real zeroes', () => {
  const h = fixture('heatmap', 1), r = run(h);
  assert.equal(r.spec.series.length, 44);
  assert.equal(r.spec.rows.length, 16);
  assert.ok(r.spec.rows.every(row => row.values.length === 44));
  assert.equal(r.alt.at(-1).rows.length, 16);
  assert.equal(r.alt.at(-1).headers.length, 45);
  const html = render(r);
  assert.match(html, /Inspect exact cells/);
  assert.equal([...html.matchAll(/class="q-heat-tint"/g)].length, 44 * 16 * 3 + 5);
  const attention = fixture('heatmap');
  const a = run(attention), alt = compileFallback(attention.brief, attention.proposal, { evidence: attention.evidence });
  assert.deepEqual(a.bindings.matrices, ['attention']);
  assert.deepEqual(a.alt.at(-1).rows[0], ['The', '100%', '0%', '0%', '0%']);
  assert.deepEqual(alt.spec.blocks.at(-1), a.alt.at(-1));
  h.brief.datasets[1].rows[0].x -= 1;
  check(h, 'dataset-mismatch', '/fields/datasets/1');
});
