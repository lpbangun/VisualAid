import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { validateSpec } from '../src/spec.mjs';
import { prepareScene, ingestScene, generateScene } from '../src/generate.mjs';
import { admitSource, ingestRaster } from '../src/media.mjs';
import { render } from '../src/render.mjs';
import { example, local, photoFixture, simulatedHost } from '../src/fixtures.mjs';

const examples = Object.fromEntries(await Promise.all(['caption','stripe','compost','chart','photo','scene','rule'].map(async id => [id, await example(id)])));
const photo = await photoFixture();
const art = await readFile(local('fixtures/observatory.png'));

test('objectives select typed, evidence-based, fictional, or text routes independently of adapter availability', async () => {
  const expected = ['typed', 'typed', 'typed', 'typed', 'sourced', 'generated', 'text'];
  assert.deepEqual(Object.values(examples).map(x => validateSpec(x).route), expected);
  const { html, receipt } = await render(examples.rule, { source: photo, imageHost: simulatedHost() });
  assert.equal(receipt.presentation, 'text-better');
  assert.equal(receipt.review, 'not-applicable');
  assert.doesNotMatch(html, /<(figure|svg|img|script)\b/);
});

for (const [id, status, match] of [
  ['wrong-relationship', 'invalid', /only the striped/], ['changed-comparison', 'invalid', /Unexpected/],
  ['bad-units', 'invalid', /cm/], ['markup', 'invalid', /plain-text/],
  ['unsupported-version', 'unsupported', /version 1/], ['documentary-scene', 'invalid', /not documentary/],
]) test(`bad spec: ${id} is ${status}, no HTML`, async () => {
  const input = JSON.parse(await readFile(local(`examples/bad/${id}.json`), 'utf8'));
  const result = await render(input);
  assert.equal(result.receipt.validation, status);
  assert.match(result.receipt.issue, match);
  assert.equal(result.html, undefined);
});

test('controlled comparison shares one exact frame and wording; free text is escaped', async () => {
  const { html } = await render({ ...examples.caption, caption: 'Find "A & B".' });
  const frames = html.match(/<svg[\s\S]*?<\/svg>/g);
  assert.equal(frames.length, 2);
  assert.equal(frames[0], frames[1]);
  assert.match(html, /low">Find &quot;A &amp; B&quot;\./);
  assert.match(html, /high">Find &quot;A &amp; B&quot;\./);
});

test('stripe positions, mixture defaults, and exact chart data are rendered by code', async () => {
  const stripe = await render(examples.stripe);
  assert.deepEqual([...stripe.html.matchAll(/<circle cx="(\d+)"/g)].map(m => Number(m[1])), [96, 96, 284, 96]);
  const compost = await render(examples.compost);
  assert.deepEqual(compost.receipt.initialData, { greens: 2, browns: 3, total: 5, unit: 'L', coverDepth: 2, coverUnit: 'cm' });
  assert.match(compost.html, /id="mixture"[^>]+>5 L/);
  const chart = await render(examples.chart);
  assert.deepEqual(chart.receipt.data, { unit: 'books', rows: examples.chart.rows });
  assert.match(chart.html, /scope="row">Middle<\/th><td>10/);
});

test('valid does not confer approval; trusted approval binds exact content', async () => {
  const prior = await render(examples.caption);
  assert.equal(prior.receipt.review, 'unreviewed');
  const humanReview = { key: prior.receipt.reviewKey, status: 'approved', reviewer: 'Example reviewer (test)' };
  assert.equal((await render(examples.caption, { humanReview })).receipt.review, 'approved');
  assert.equal((await render({ ...examples.caption, caption: 'Other words.' }, { humanReview })).receipt.review, 'unreviewed');
  assert.equal((await render({ ...examples.caption, humanReview })).receipt.validation, 'invalid');
});

test('source admission pins original bytes and preserves distinct rights evidence', async () => {
  const { artifact, provenance, status } = admitSource(photo.manifest, photo.bytes);
  assert.equal(status, 'admitted');
  assert.equal(provenance.aiUse, 'not-assessed');
  assert.equal(artifact.sha256, photo.manifest.sha256);
  assert.deepEqual([artifact.width, artifact.height], [2400, 2400]);
  const rendered = await render(examples.photo, { source: photo });
  assert.deepEqual(rendered.mediaFile.bytes, photo.bytes);
  assert.match(rendered.html, /Lunar horizon/);
  assert.equal(rendered.receipt.review, 'unreviewed');
});

test('missing, ambiguous or mismatched source does not display a photo', async () => {
  const { manifest, bytes } = photo;
  for (const source of [undefined, { manifest: { ...manifest, displayRights: undefined }, bytes },
    { manifest: { ...manifest, creator: 'Unknown' }, bytes },
    { manifest: { ...manifest, displayRights: { ...manifest.displayRights, basis: 'unclear' } }, bytes },
    { manifest: { ...manifest, sha256: 'a'.repeat(64) }, bytes },
    { manifest: { ...manifest, id: 'other' }, bytes },
    { manifest: { ...manifest, identity: 'Another photo' }, bytes }]) {
    const output = await render(examples.photo, { source });
    assert.equal(output.receipt.media.status, source ? 'rejected' : 'unavailable');
    assert.equal(output.mediaFile, undefined);
    assert.doesNotMatch(output.html, /<img/);
  }
  const change = Buffer.from(bytes);
  change[40] ^= 1;
  assert.equal(admitSource(manifest, change).status, 'rejected');
});

test('adapter gates never call even with an installed provider-shaped spy', async () => {
  let calls = 0;
  const adapter = { route: 'provider', id: 'spy', request() { calls++; throw Error('Unexpected call'); } };
  const ready = { route: 'provider', capability: { status: 'verified', adapterId: 'spy' }, authorization: { route: 'provider', adapterId: 'spy', sceneId: 'hill-observatory' }, adapter };
  const variants = [
    [examples.scene, { ...ready, route: 'disabled' }, 'disabled'],
    [examples.scene, { ...ready, capability: { status: 'unavailable' } }, 'unavailable'],
    [examples.scene, { ...ready, capability: { status: 'unverified' } }, 'unverified'],
    [examples.scene, { ...ready, capability: { status: 'verified', adapterId: 'other' } }, 'unverified'],
    [examples.scene, { ...ready, adapter: { ...adapter, route: 'simulated' } }, 'unverified'],
    [examples.scene, { ...ready, adapter: undefined }, 'unavailable'],
    [examples.scene, { ...ready, authorization: undefined }, 'consent-missing'],
    [examples.scene, { ...ready, authorization: { ...ready.authorization, route: 'simulated' } }, 'consent-missing'],
    [examples.scene, { ...ready, authorization: { ...ready.authorization, sceneId: 'other' } }, 'consent-missing'],
    [examples.photo, ready, 'not-eligible'],
    [{ ...examples.scene, purpose: 'health-evidence' }, ready, 'not-eligible'],
    [{ ...examples.scene, sceneId: 'other' }, ready, 'unsupported-scene'],
  ];
  for (const [input, host, status] of variants) {
    const result = await generateScene(input, host);
    assert.equal(result.status, status);
    assert.equal(result.called, false);
  }
  assert.equal(calls, 0);
  assert.equal((await render(examples.scene)).receipt.media.status, 'disabled');
});

test('simulation ingests actual bytes, with explicit route, usage and unreviewed status', async () => {
  const { request } = prepareScene(examples.scene);
  assert.equal(request.purpose, 'fictional-illustration');
  const output = await render(examples.scene, { imageHost: simulatedHost() });
  assert.match(output.html, /SIMULATED ADAPTER/);
  assert.deepEqual(output.mediaFile.bytes, art);
  assert.deepEqual(output.receipt.media.provenance, { route: 'simulated', sceneId: 'hill-observatory', capability: 'verified', adapterId: 'offline-fixture', simulation: true, authorization: 'granted' });
  assert.deepEqual(output.receipt.media.usage, { imageCount: 1 });
  assert.equal(output.receipt.media.called, true);
  assert.equal(output.receipt.review, 'unreviewed');
});

test('returned markup/URLs are not raster data; broken adapter fails once, with no retry', async () => {
  assert.throws(() => ingestRaster(Buffer.from('<svg onload="alert(1)"/>'), 'image/png'));
  assert.throws(() => ingestRaster(art.subarray(0, -12), 'image/png'));
  assert.throws(() => ingestScene({ bytes: 'https://example.invalid/art.png', mime: 'image/png', provenance: { requestId: 'test', model: 'mock' } }));
  const host = simulatedHost();
  let calls = 0;
  host.adapter.request = async () => { calls++; return { bytes: photo.bytes, mime: 'image/png', provenance: { requestId: 'test', model: 'mock' } }; };
  const result = await generateScene(examples.scene, host);
  assert.equal(result.status, 'failed');
  assert.equal(result.called, true);
  assert.equal(calls, 1);
});

test('CLI emits useful receipts and nonzero status on invalid input', () => {
  const run = (...args) => spawnSync(process.execPath, ['src/cli.mjs', ...args], { encoding: 'utf8' });
  const route = run('route', 'examples/photo.json');
  assert.equal(route.status, 0, route.stderr);
  assert.equal(JSON.parse(route.stdout).route, 'sourced');
  const invalid = run('validate', 'examples/bad/wrong-relationship.json');
  assert.equal(invalid.status, 2, invalid.stderr);
  assert.equal(JSON.parse(invalid.stdout).validation, 'invalid');
  const source = run('admit', 'fixtures/earthrise.json', 'fixtures/earthrise.jpg');
  assert.equal(source.status, 0, source.stderr);
  assert.equal(JSON.parse(source.stdout).artifact.sha256, photo.manifest.sha256);
});
