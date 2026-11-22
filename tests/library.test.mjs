import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { composeAid, prepareImageRequest, renderAid, validateIntent } from '../src/library/index.mjs';
import { photoFixture } from '../src/fixtures.mjs';
import { cases } from '../consumer/cases.mjs';

const example = name => structuredClone(cases.find(c => c.name === name));
const get = name => example(name).input;
const render = result => renderAid(result, { instanceId: 'test-slot' });
const types = result => result.artifact?.rows.flat().map(b => b.type);

test('bounded versioned intent rejects accessors, sparse arrays, markup, unknown refs, invalid evidence and unexpected fields', () => {
  let getter = 0;
  const accessor = get('trays');
  Object.defineProperty(accessor.lesson, 'context', { get() { getter++; return 'oops'; } });
  const sparse = get('trays'); delete sparse.facts[1];
  const bad = [accessor, sparse, null, get('trays'), get('trays'), get('trays'), get('trays'), get('trays')];
  bad[3].version = 2;
  bad[4].task.prompt = '<script>alert(1)</script>';
  bad[5].facts[0].refs.push('not-a-source');
  bad[6].evidence = { kind: 'demonstrated', skill: 'different', exampleId: 'old' };
  bad[7].constraints.network = 'enabled';
  for (const input of bad) assert.equal(validateIntent(input).valid, false);
  assert.equal(getter, 0);
});

test('timing is provisional, changes scaffold ordering and leaves optional support closed', async () => {
  const unknown = await composeAid(get('field-log'));
  const known = await composeAid(get('field-log-prior'));
  assert.deepEqual(types(unknown), ['hint', 'line', 'prediction']);
  assert.deepEqual(types(known), ['line', 'prediction', 'hint']);
  assert.equal(unknown.receipt.timing.scaffold, 'offer-before-task');
  assert.equal(known.receipt.timing.scaffold, 'optional-on-demand');
  assert.equal(known.receipt.timing.uncertainty, 'provisional');
  assert.equal(known.receipt.hostControlsDisplay, true);
  assert.match(known.receipt.timing.limits, /not mastery/);
  assert.match(render(known).html, /<details class="va-hint" data-va-hint>/);
});

test('fresh facts change attempt identity, not order-only layout, representation preference or evidence', async () => {
  const { input, layout } = example('trays');
  const one = await composeAid(input, { layout });
  const changed = await composeAid(get('trays-updated'));
  assert.notEqual(one.artifact.attemptKey, changed.artifact.attemptKey);
  const reordered = await composeAid(input);
  assert.equal(one.artifact.attemptKey, reordered.artifact.attemptKey);
  input.preferences.needs = ['prefer-text'];
  input.evidence = { kind: 'demonstrated', skill: 'compare-counts', exampleId: 'earlier' };
  const text = await composeAid(input);
  assert.equal(one.artifact.attemptKey, text.artifact.attemptKey);
  assert.deepEqual(types(text), ['table', 'prediction', 'hint']);
  assert.equal(text.outcome, 'text');
  assert.doesNotMatch(render(text).html, /<svg/);
});

test('caller can compose unique arrangements of trusted components, but cannot alter the answer or bypass disclosure', async () => {
  const { input, layout } = example('trays');
  const result = await composeAid(input, { layout });
  assert.deepEqual(types(result), ['bars', 'note', 'prediction', 'hint']);
  assert.match(render(result).html, /data-va-predict/);
  assert.doesNotMatch(render(result).html, /second value|choice matches|data-answer/i);
  for (const change of [l => l.rows[0][0].type = 'line', l => l.rows[0][0].type = 'raw-html',
    l => l.rows[0][0].onload = 'bindEvent()', l => l.rows[1].shift(), l => l.rows.reverse(), l => l.rows[0][1].fact = 'tally',
    l => l.rows.push([{ type: 'prediction', fact: 'tally' }]), l => l.version = 2]) {
    const clone = structuredClone(layout); change(clone);
    assert.equal((await composeAid(input, { layout: clone })).outcome, 'invalid');
  }
  result.artifact.facts[0].rows[0].value = 100;
  assert.match(render(result).html, /<td>7<\/td>/);
  assert.throws(() => render(structuredClone(result)), /composeAid/);
  assert.throws(() => renderAid(result, { instanceId: 'slot', assetDirectory: '../outside' }), /directory/);
});

test('graph locks data ranges, units, labels and order; unknown source or a wrong semantic encoding has no fit', async () => {
  for (const amend of [f => f.rows[0].value = -1, f => f.rows[0].value = 1.5, f => f.rows[0].unit = 'mL',
    f => f.rows[0].value = Infinity, f => f.measure.unit = 'liters-or-centimeters', f => f.measure.label = '',
    f => f.rows[0].label = f.rows[1].label, f => { f.measure.unit = '%'; f.rows[0].value = 101; }]) {
    const i = get('trays'); amend(i.facts[0]);
    assert.equal((await composeAid(i)).outcome, 'invalid');
  }
  const i = get('field-log'); i.facts[0].rows[2].x = 1;
  assert.equal((await composeAid(i)).outcome, 'invalid');
  const tray = get('trays'); tray.task.kind = 'trend';
  assert.equal((await composeAid(tray)).outcome, 'no-fit');
  tray.task.kind = 'compare'; tray.sources[0].status = 'unverified';
  assert.equal((await composeAid(tray)).outcome, 'no-fit');
  assert.equal((await composeAid(get('workshop-rule'))).outcome, 'text');
  assert.equal((await composeAid(get('match-footage'))).artifact, null);
});

test('photo admission is generic and ties overlay to unchanged original bytes and rights', async () => {
  const input = get('earthrise');
  const { manifest, bytes } = await photoFixture();
  const host = { sources: new Map([['earthrise', { manifest, bytes }]]) };
  const result = await composeAid(input, { host });
  assert.equal(result.outcome, 'visual');
  assert.equal(result.receipt.media.asset.sha256, manifest.sha256);
  assert.equal(result.receipt.media.provenance.aiUse, 'not-assessed');
  assert.match(render(result).html, /Bill Anders \/ NASA.*Original source record/);
  assert.deepEqual(render(result).media[0].bytes, bytes);
  render(result).media[0].bytes[0] = 0;
  assert.equal(render(result).media[0].bytes[0], bytes[0]);
  // Unregistered alias for the same truthful source, with a different overlay and text.
  const generic = get('earthrise');
  generic.facts[0].assetId = 'apollo-local-copy';
  generic.facts[0].overlay.anchors = [{ x: .6, y: .52, label: 'Globe', description: 'The blue-white disk.' }];
  host.sources.set('apollo-local-copy', { manifest: { ...manifest, id: 'apollo-local-copy' }, bytes });
  assert.match(render(await composeAid(generic, { host })).html, /Globe.*blue-white disk/);
  generic.facts[0].overlay = null;
  assert.doesNotMatch(render(await composeAid(generic, { host })).html, /<svg/);
  for (const issue of ['rights', 'digest', 'identity', 'basis', 'coords']) {
    const i = get('earthrise'); const m = structuredClone(manifest);
    if (issue === 'rights') delete m.displayRights;
    if (issue === 'digest') m.sha256 = '0'.repeat(64);
    if (issue === 'identity') m.id = 'other';
    if (issue === 'basis') i.facts[0].overlay.basis.width = 1024;
    if (issue === 'coords') i.facts[0].overlay.anchors[0].x = 1.1;
    assert.equal((await composeAid(i, { host: { sources: new Map([['earthrise', { manifest: m, bytes }]]) } })).artifact, null, issue);
  }
  assert.equal((await composeAid(input)).receipt.media.status, 'unavailable');
});

const raster = await readFile(new URL('../fixtures/observatory.png', import.meta.url));
function adapter(input, route = 'simulated') {
  let calls = 0;
  const id = 'test-adapter';
  const expected = prepareImageRequest(input);
  const host = { image: { route, capability: { status: 'verified', adapterId: id }, authorization: { route, adapterId: id, sceneId: expected.sceneId },
    adapter: { id, route, async request(request) {
      calls++;
      assert.deepEqual(request, expected);
      assert.deepEqual(Object.keys(request).sort(), ['aspectRatio', 'prompt', 'purpose', 'sceneId']);
      return { bytes: raster, mime: 'image/png', provenance: { requestId: 'report-123', model: 'test fixture' }, usage: { imageCount: 1 } };
    } } } };
  return { host, calls: () => calls };
}

test('image gates are checked before dispatch, including changed brief and invalid layout; fallback is clearly fictional text', async () => {
  const input = get('observatory');
  for (const [status, edit] of [['disabled', h => h.image.route = 'disabled'], ['unverified', h => h.image.capability.status = 'unverified'],
    ['unavailable', h => h.image.capability.status = 'unavailable'], ['consent-missing', h => delete h.image.authorization],
    ['consent-missing', (_, i) => i.facts[0].brief = 'A different fictional view.']]) {
    const i = structuredClone(input); const { host, calls } = adapter(i); edit(host, i);
    const result = await composeAid(i, { host });
    assert.equal(result.outcome, 'text');
    assert.equal(result.receipt.media.status, status);
    assert.equal(calls(), 0);
    const html = render(result).html;
    assert.match(html, /Picture a curving path.*domed observatory.*grasses.*hills/);
    assert.doesNotMatch(html, /\bnarrow|\bwider/i);
    assert.doesNotMatch(render(result).html, /<img/);
  }
  const { host, calls } = adapter(input, 'provider');
  assert.equal((await composeAid(input, { host })).receipt.media.status, 'disabled');
  assert.equal((await composeAid(input, { host, layout: { version: 1, rows: [[{ type: 'html', fact: 'hill' }]] } })).outcome, 'invalid');
  assert.equal(calls(), 0);
});

test('one shared adapter contract admits simulated raster, withholds unreviewed provider results, and fails without retry', async () => {
  const input = get('observatory');
  const { host, calls } = adapter(input);
  const result = await composeAid(input, { host });
  assert.equal(result.receipt.media.provenance.simulation, true);
  assert.deepEqual(result.receipt.media.usage, { imageCount: 1 });
  assert.equal(calls(), 1);
  assert.match(render(result).html, /pre-made artwork · no provider contacted/);
  assert.deepEqual(render(result).media[0].bytes, raster);
  host.image.adapter.request = async () => { throw new Error('do not leak this adapter detail'); };
  const failed = await composeAid(input, { host });
  assert.equal(failed.receipt.media.status, 'failed');
  assert.doesNotMatch(JSON.stringify(failed), /do not leak/);
  const provider = structuredClone(input); provider.constraints.imageMode = 'host-authorized';
  const p = adapter(provider, 'provider'); // provider-shaped in-memory fixture, NOT a live provider.
  const withheld = await composeAid(provider, { host: p.host });
  assert.equal(withheld.receipt.media.status, 'review-required');
  assert.equal(withheld.outcome, 'text');
  assert.match(withheld.receipt.media.ingested.sha256, /^[a-f0-9]{64}$/);
  p.host.reviewGenerated = ({ artifact }) => ({ sha256: artifact.sha256, alt: 'Illustrated path winds to a domed observatory.' });
  const reviewed = await composeAid(provider, { host: p.host });
  assert.equal(p.calls(), 2);
  assert.equal(reviewed.receipt.media.review, 'host-reviewed');
  assert.match(render(reviewed).html, /Host-authorized generated illustration/);
});
