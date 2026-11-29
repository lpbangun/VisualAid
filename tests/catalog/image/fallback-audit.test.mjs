import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, compile, compileFallback, registeredKinds, render } from '../../../src/catalog/index.mjs';
import { validateFields } from '../../../src/catalog/schema.mjs';
import { createImageCatalogHost } from '../../../src/catalog/lib/image/host.mjs';
import { exampleAdapters } from './example-adapters.mjs';
import { assertEquivalentFacts } from './fallback-facts.mjs';

const capabilities = catalog.capabilities.map(c => c.id);
const modules = new Map(registeredKinds.map(module => [module.id, module]));

test('all 80 kinds render and take their declared first edge in both authored examples', async () => {
  assert.equal(catalog.kinds.length, 80);
  for (const { id, fallback } of catalog.kinds) for (const example of modules.get(id).examples) {
    const { brief, proposal, assets, imageFixture, level } = example;
    const tag = `${id}/${level} → ${fallback}`;
    const options = { capabilities, assets, evidence: example.evidence };
    const host = imageFixture && createImageCatalogHost(brief, options);
    const primary = host ? await host.compile(proposal, imageFixture.request, exampleAdapters(example)) : compile(brief, proposal, options);
    assert.equal(primary.kind, id, `${tag}: ${JSON.stringify(primary.diagnostics)}`);
    assert.match(host ? host.render(primary) : render(primary), /<figcaption>/, tag);
    if (fallback !== 'words') validateFields(modules.get(id).fallback(proposal.fields, primary.spec, fallback), modules.get(fallback).schema, '/fields');

    // The async image host, not the bare registry, can supply pixels and
    // provenance for the generated illustration after a rejected search.
    const alternate = id === 'sourced-photo' ? await createImageCatalogHost(brief, { capabilities }).compile(proposal, imageFixture.request, exampleAdapters(example, { failSearch: true })) :
      compileFallback(brief, proposal, options);
    assert.equal(alternate.kind, fallback, `${tag}: ${JSON.stringify(alternate.diagnostics)}`);
    assert.deepEqual(alternate.bindings, primary.bindings, tag);
    assert.deepEqual(alternate.refs, primary.refs, tag);
    assertEquivalentFacts(primary, alternate, tag);
    const html = host ? host.render(alternate) : render(alternate);
    assert.match(html, /<figcaption>/, tag);
  }
});
