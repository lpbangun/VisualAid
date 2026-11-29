import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, createCatalogHost, discover, registeredKinds, render, scriptJSON } from '@visualaid/core/catalog';
import { assertSchema } from '../../src/catalog/schema.mjs';
import { tokens } from '../../src/catalog/tokens.mjs';
import { axis, directLabels, formatValue, lineStyle, linearScale, marker, seriesHues, zeroDomain } from '../../src/catalog/drawing.mjs';

const example = (kind, index = 0) => structuredClone(registeredKinds.find(k => k.id === kind).examples[index]);
const code = (r, expected, path) => assert.ok(r.diagnostics.some(d => d.code === expected && (path === undefined || d.path === path)), JSON.stringify(r));

test('discovery lists every catalog entry, independent of legacy status', () => {
  const base = discover();
  assert.deepEqual(base.capabilities, ['render.svg']);
  assert.equal(base.kinds.length, 80);
  for (const k of base.kinds) assert.equal(k.built, registeredKinds.some(m => m.id === k.id));
  const absent = base.kinds.find(k => !k.built);
  if (absent) {
    assert.equal(absent.reason, 'unbuilt');
    const { brief, proposal } = example('bar');
    code(compile(brief, { ...proposal, kind: absent.id }), 'unbuilt-kind', '/kind');
  }
  assert.equal(base.kinds.find(k => k.id === 'view-toggle').reason, 'missing-capability');
  const host = discover({ capabilities: new Set(['render.interact', 'render.motion']), reducedMotion: true });
  assert.deepEqual(host.capabilities, ['render.interact', 'render.svg']);
  assert.equal(host.kinds.find(k => k.id === 'view-toggle').available, true);
  assert.throws(() => discover({ capabilities: ['bogus'] }), /Unknown host capability/);
});

test('missing interaction and v2 interaction policy select the declared fallback', () => {
  const { brief, proposal } = example('view-toggle');
  const ok = createCatalogHost(brief, { capabilities: ['render.interact'] }).compile(proposal);
  const fallback = compile(brief, proposal);
  assert.equal(ok.kind, 'view-toggle');
  assert.equal(fallback.kind, 'side-by-side');
  code(fallback, 'kind-fallback');
  assert.deepEqual(fallback.alt, ok.alt);
  assert.doesNotMatch(render(fallback), /data-va-toggle-controls/);
  brief.policy.interaction = false;
  const restricted = createCatalogHost(brief, { capabilities: ['render.interact'] });
  assert.equal(restricted.discover().kinds.find(k => k.id === 'view-toggle').available, false);
  assert.equal(restricted.compile(proposal).kind, 'side-by-side');
  brief.policy.preferWords = true;
  const words = compile(brief, proposal);
  assert.equal(words.kind, 'words');
  assert.deepEqual(words.alt, ok.alt);
  code(words, 'visual-policy');
});

test('closed proposal rejects author instructions, extra fields and executable data', () => {
  const { brief, proposal } = example('bar');
  code(compile(brief, { ...proposal, capabilities: ['render.interact'] }), 'invalid-proposal', '/capabilities');
  code(compile(brief, { ...proposal, fields: { ...proposal.fields, value: 100 } }), 'invalid-proposal', '/fields/value');
  code(compile(brief, { ...proposal, fields: { dataset: '<svg onload="x">' } }), 'invalid-proposal', '/fields/dataset');
  code(compile(brief, { ...proposal, a2ui: { surfaceUpdate: [] } }), 'invalid-proposal', '/a2ui');
  let called = false;
  Object.defineProperty(proposal.fields, 'dataset', { get() { called = true; }, enumerable: true });
  code(compile(brief, proposal), 'invalid-json');
  assert.equal(called, false);
  const valid = example('bar');
  assert.throws(() => render(structuredClone(compile(valid.brief, valid.proposal))), /host-compiled/);
  assert.equal(scriptJSON({ text: '</script>' }).includes('<'), false);
});

test('binding enforces task, checked evidence, primary dataset and keep obligations', () => {
  const { brief, proposal } = example('bar');
  code(compile(brief, { ...proposal, task: 'another' }), 'task-mismatch', '/task');
  code(compile(brief, { ...proposal, caption: 'unknown' }), 'unknown-reference', '/caption');
  brief.sources[0].status = 'withdrawn';
  code(compile(brief, proposal), 'source-unverified', '/caption');
  brief.sources[0].status = 'checked';
  brief.task.keep.claims.push('extra');
  brief.claims.push({ ...brief.claims[0], id: 'extra' });
  code(compile(brief, proposal), 'obligation-missing', '/task/keep/claims/0');
  brief.task.keep.claims.pop();
  brief.datasets.push({ ...brief.datasets[0], id: 'another' });
  code(compile(brief, { ...proposal, fields: { dataset: 'another' } }), 'task-form-mismatch', '/task/dataset');
  assert.throws(() => createCatalogHost({ ...brief, version: 1 }), /Unsupported host brief version/);
});

test('reference kinds reject mismatched series, order and passage spans', () => {
  const grouped = example('grouped-bar');
  grouped.brief.datasets[1].y.unit = 'items';
  code(compile(grouped.brief, grouped.proposal), 'dataset-mismatch');
  const flow = example('flow');
  flow.proposal.fields.links.reverse();
  code(compile(flow.brief, flow.proposal), 'sequence-mismatch', '/fields/links/0');
  const text = example('annotated-text');
  text.brief.claims.find(c => c.id === 'passage').text += ' Or under the bench.';
  code(compile(text.brief, text.proposal), 'span-mismatch');
});

test('drawing helpers preserve sign, precision, hue assignment and label priority', () => {
  assert.deepEqual(zeroDomain([-4, -2]), [-4, 0]);
  assert.deepEqual(zeroDomain([0]), [0, 1]);
  const scale = linearScale([-1, 3], [0, 100]);
  assert.equal(scale(0), 25);
  assert.match(axis(scale, [0], { length: 100, unit: 'm' }), /translate\(25 0\).*0 m/);
  assert.equal(formatValue(-0.000001, '°C'), '-0.000001 °C');
  assert.equal(formatValue(-0, '%'), '0%');
  assert.deepEqual(seriesHues('red', 4).map(h => h.id), ['blue', 'green', 'violet', 'amber']);
  assert.deepEqual(seriesHues('red', 1).map(h => h.id), ['blue']);
  assert.deepEqual(seriesHues('violet', 3, { scatter: true }).map(h => h.id), ['blue', 'magenta', 'orange']);
  assert.deepEqual(seriesHues('teal', 4, { scatter: true }).map(h => h.id), ['blue', 'green', 'magenta', 'teal']);
  assert.equal(lineStyle(seriesHues('blue', 1)[0]), 'none');
  assert.deepEqual(seriesHues('blue', 4), seriesHues('magenta', 4));
  const hues = tokens.hues;
  assert.equal(new Set(hues.map(h => marker(h).split('viewBox')[1])).size, 8);
  const labels = [{ id: 1, x: 20, y: 15, width: 20, height: 15 }, { id: 2, x: 20, y: 15, width: 20, height: 15 }];
  const result = directLabels(labels, { width: 45, height: 25 });
  assert.deepEqual(result.placed.map(l => l.id), [1]);
  assert.deepEqual(result.omitted.map(l => l.id), [2]);
  assert.throws(() => assertSchema({ type: 'object', additionalProperties: true, properties: {} }));
  assert.throws(() => assertSchema({ type: 'object', additionalProperties: false, properties: { x: { type: 'integer', minimum: 5, maximum: 1 } } }));
});
