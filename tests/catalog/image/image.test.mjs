import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { browserMountSource, catalog, compile, compileFallback, registeredKinds, render } from '../../../src/catalog/index.mjs';
import { createImageCatalogHost } from '../../../src/catalog/lib/image/host.mjs';
import { png } from '../../../src/catalog/lib/image/example-rasters.mjs';
import { exampleAdapters } from './example-adapters.mjs';
import { assertEquivalentFacts } from './fallback-facts.mjs';

const capabilities = catalog.capabilities.map(c => c.id);
const byKind = new Map(registeredKinds.map(m => [m.id, m]));
const examples = id => byKind.get(id).examples;
const successful = result => assert.equal(result.ok, true, JSON.stringify(result.diagnostics));

for (const { id, fallback } of catalog.kinds.filter(k => k.family === 'image')) {
  test(`${id}: both original examples bind and render deterministically`, async () => {
    assert.deepEqual(examples(id).map(e => e.level), ['introductory', 'advanced']);
    for (const e of examples(id)) {
      const opts = { capabilities, assets: e.assets };
      const host = createImageCatalogHost(e.brief, opts);
      const request = e.imageFixture?.request;
      const make = () => host.compile(e.proposal, request, request ? exampleAdapters(e) : {});
      const result = await make();
      successful(result);
      assert.equal(result.kind, id);
      assert.deepEqual(await make(), result);
      assert.ok(result.refs.length && result.alt.length && result.media.length);
      const html = host.render(result);
      assert.equal(host.render(await make()), html);
      assert.match(html, /<img src="data:image\/png;base64,/);
      assert.match(html, /<details class="va-alt">/);
      assert.doesNotMatch(html, /<(?:script|iframe)|\bonclick=/i);
      assert.doesNotMatch(html.replace(/data:image\/png;base64,[a-z\d+/=]+/gi, ''), /(?:fill|stroke)="#[\da-f]+"/i);
      if (request) assert.match(html, id === 'sourced-photo' ? /Found for this passage/ : /Generated illustration · not evidence/);
      else assert.match(html, /Source photo/);
      if (e.assets) {
        const next = compileFallback(e.brief, e.proposal, opts);
        successful(next);
        assert.equal(next.kind, fallback);
        assertEquivalentFacts(result, next);
        assert.deepEqual(next.bindings, result.bindings);
        assert.deepEqual(next.refs, result.refs);
      }
      if (id === 'before-after' || id === 'hotspot-photo') assert.ok(browserMountSource(id));
    }
  });
}

for (const [kind, target] of [['image-grid', 'cell-grid'], ['generated-illustration', 'schematic-scene'], ['annotated-illustration', 'schematic-scene']]) {
  const name = `${kind} → ${target} first-edge conformance`;
  test(name, () => {
    for (const { brief, proposal, assets } of examples(kind)) {
      const next = compileFallback(brief, proposal, { assets, capabilities });
      successful(next);
      assert.equal(next.kind, target);
    }
  });
}

test('admitted visual fixtures are the committed original PNGs', () => {
  for (const [key, value] of Object.entries(png)) {
    assert.deepEqual(Buffer.from(value, 'base64'), readFileSync(new URL(`./fixtures/${key}.png`, import.meta.url)));
  }
});

for (const kind of ['generated-illustration', 'annotated-illustration']) {
  test(`${kind} retries only once, persists each verdict, then displays or falls back`, async () => {
    const e = examples(kind)[1], request = e.imageFixture.request;
    const host = createImageCatalogHost(e.brief, { capabilities });
    const rescuedAdapters = exampleAdapters(e, { failGenerations: 1 });
    const rescued = await host.compile(e.proposal, request, rescuedAdapters);
    successful(rescued);
    assert.equal(rescued.kind, kind);
    assert.deepEqual(rescuedAdapters.requests.map(([name]) => name), ['generate', 'evaluate', 'generate', 'evaluate']);
    assert.deepEqual(rescuedAdapters.verdicts.map(v => v.pass), [false, true]);
    assert.equal(rescuedAdapters.stored.length, 1);
    assert.match(rescuedAdapters.requests[0][1].prompt, /no text/i);
    assert.notEqual(rescuedAdapters.requests[0][1].prompt, rescuedAdapters.requests[2][1].prompt);
    assert.doesNotMatch(rescuedAdapters.requests[2][1].prompt, /rejected by the fake fixture judge/i);
    const failedAdapters = exampleAdapters(e, { failGenerations: 2 });
    const failed = await host.compile(e.proposal, request, failedAdapters);
    successful(failed);
    assert.equal(failed.kind, 'schematic-scene');
    assert.deepEqual(failedAdapters.verdicts.map(v => v.pass), [false, false]);
    assert.equal(failedAdapters.stored.length, 0);
    assert.match(host.acquisitionDiagnostics(failed).map(d => d.message).join(' '), /twice/);
    assert.deepEqual(rescued.refs, failed.refs);
    assert.doesNotMatch(host.render(failed), /<img/);
  });
}

test('sourced evaluation uses a local raster and visible mandatory attribution; rejection hands off to generation', async () => {
  const e = examples('sourced-photo')[0], request = e.imageFixture.request;
  const host = createImageCatalogHost(e.brief, { capabilities });
  const errors = exampleAdapters(e, { failSearch: true, failGenerations: 1 });
  const selected = await host.compile(e.proposal, request, errors);
  successful(selected);
  assert.equal(selected.kind, 'generated-illustration');
  assert.deepEqual(errors.requests.map(([event]) => event), ['search', 'evaluate', 'generate', 'evaluate', 'generate', 'evaluate']);
  assert.deepEqual(errors.verdicts.map(v => [v.lane, v.pass]), [['sourced', false], ['generated', false], ['generated', true]]);
  assert.match(host.render(selected), /Generated illustration · not evidence/);
  assert.doesNotMatch(host.render(selected), /Found for this passage/);
  const searched = await host.compile(e.proposal, request, exampleAdapters(e));
  successful(searched);
  assert.deepEqual(selected.refs, searched.refs);
  assert.deepEqual(selected.bindings, searched.bindings);
  assertEquivalentFacts(searched, selected);
  assert.match(JSON.stringify(searched.alt), /Creator: VisualAid original test artwork/);
  assert.match(JSON.stringify(selected.alt), /Generated illustration · not evidence/);
  assert.doesNotMatch(JSON.stringify(selected.alt), /Found for this passage|Creator:/);
  assert.match(host.render(searched), /Found for this passage.*VisualAid original test artwork.*Creative Commons CC0 1\.0.*href="https:\/\/example.test\/visualaid\/arch"/s);
  assert.doesNotMatch(host.render(searched), /src="https?:/);
  const allFailed = exampleAdapters(e, { failSearch: true, failGenerations: 2 });
  const text = await host.compile(e.proposal, request, allFailed);
  successful(text);
  assert.equal(text.kind, 'schematic-scene');
  assert.deepEqual(allFailed.verdicts.map(v => v.pass), [false, false, false]);
});

test('generated marks come from the judge and missing places do not turn into invented marks', async () => {
  const e = examples('annotated-illustration')[1];
  const host = createImageCatalogHost(e.brief, { capabilities });
  const adapters = exampleAdapters(e, { missing: ['part-1'] });
  const result = await host.compile(e.proposal, e.imageFixture.request, adapters);
  successful(result);
  assert.deepEqual(result.spec.annotations.map(a => a.number), [1, 3, 4, 5]);
  assert.deepEqual(result.spec.annotations[0].geometry, e.imageFixture.regions['part-0']);
  assert.match(JSON.stringify(result.alt), /Eyepiece/);
  assert.doesNotMatch(host.render(result), /data-entity="part-1"/);
  const fallback = compileFallback(e.brief, e.proposal, { capabilities, assets: e.assets });
  assert.match(JSON.stringify(result.alt), /1\. .*\((pin|region|callout)\)/);
  assert.doesNotMatch(JSON.stringify(fallback.alt), /Generated illustration · not evidence|1\. .*\((pin|region|callout)\)/);
  assertEquivalentFacts(result, fallback);
  assert.ok(result.diagnostics.some(d => d.code === 'annotation-unlocated'));
  const proposal = structuredClone(e.proposal);
  proposal.fields.annotations[0].geometry = { at: [.4, .4] };
  const forgedAdapters = exampleAdapters(e);
  assert.equal((await host.compile(proposal, e.imageFixture.request, forgedAdapters)).ok, false);
  assert.equal(forgedAdapters.requests.length, 0);
});

test('capability and host evidence gates run before adapters', async () => {
  const e = examples('generated-illustration')[0], fake = exampleAdapters(e);
  const host = createImageCatalogHost(e.brief, { capabilities: [] });
  const fallback = await host.compile(e.proposal, e.imageFixture.request, fake);
  successful(fallback);
  assert.equal(fallback.kind, 'schematic-scene');
  assert.deepEqual(fake.requests, []);
  const invalid = structuredClone(e.brief);
  invalid.sources[0].status = 'withdrawn';
  const withheld = await createImageCatalogHost(invalid, { capabilities }).compile(e.proposal, e.imageFixture.request, fake);
  assert.equal(withheld.ok, false);
  assert.equal(withheld.diagnostics.at(-1).code, 'source-unverified');
  assert.deepEqual(fake.requests, []);
});

test('approval is required for source overlays, and geometry must name the exact image basis', () => {
  const e = examples('annotated-photo')[0];
  const bad = structuredClone(e.proposal);
  bad.fields.basis.width++;
  assert.equal(compile(e.brief, bad, { capabilities, assets: e.assets }).diagnostics.at(-1).code, 'asset-basis-mismatch');
  const [asset] = structuredClone(e.assets);
  asset.rights.adaptation = { status: 'deny' };
  assert.equal(compile(e.brief, e.proposal, { capabilities, assets: [asset] }).diagnostics.at(-1).code, 'rights-deny');
  const fallback = compileFallback(e.brief, e.proposal, { capabilities, assets: [asset] });
  assert.equal(fallback.kind, 'source-photo');
  assert.doesNotMatch(render(fallback), /data-entity=/);
});
