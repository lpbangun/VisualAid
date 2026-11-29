import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assets, browserMountSource, catalog, compile, kindStyles, registeredKinds, render, scriptJSON } from '../../../src/catalog/index.mjs';
import { escape } from '../../../src/catalog/drawing.mjs';
import { createImageCatalogHost } from '../../../src/catalog/lib/image/host.mjs';
import { exampleAdapters } from './example-adapters.mjs';

// A fresh full-catalog page for each family test. Do not depend on the checked-in
// atlas snapshot or race to overwrite it when node:test runs files in parallel.
export async function familyAtlas(t) {
  const dir = await mkdtemp(join(tmpdir(), 'va-family-atlas-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const [tokens, frame, atlas] = await Promise.all([...Object.values(assets).map(url => new URL(url)),
    new URL('../../../examples/catalog-atlas/atlas.css', import.meta.url)].map(url => readFile(url, 'utf8')));
  const specimens = [], mounts = new Map();
  const capabilities = catalog.capabilities.map(c => c.id);
  const modules = new Map(registeredKinds.map(module => [module.id, module]));
  async function specimen(id, example) {
    const { brief, proposal, imageFixture } = example;
    const options = { capabilities, assets: example.assets, evidence: example.evidence };
    const host = imageFixture && createImageCatalogHost(brief, options);
    const result = host ? await host.compile(proposal, imageFixture.request, exampleAdapters(example)) : compile(brief, proposal, options);
    assert.equal(result.kind, id, JSON.stringify(result.diagnostics));
    const source = browserMountSource(id);
    if (source) mounts.set(id, source);
    const attr = source ? ` data-specimen="${specimens.push({ kind: id, spec: result.spec }) - 1}"` : '';
    return `<article class="specimen"${attr}>${host ? host.render(result) : render(result)}</article>`;
  }
  const families = [];
  for (const { id: family, name } of catalog.families) {
    const kinds = [];
    for (const { id, name } of catalog.kinds.filter(kind => kind.family === family)) {
      const sections = await Promise.all(modules.get(id).examples.map(e => specimen(id, e)));
      kinds.push(`<section class="kind"><h3>${escape(name)}</h3>${sections.join('')}</section>`);
    }
    families.push(`<section class="family" id="${family}"><h2>${escape(name)}</h2>${kinds.join('')}</section>`);
  }
  const path = join(dir, 'index.html');
  await writeFile(path, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>${tokens}\n${frame}\n${kindStyles()}\n${atlas}</style><main id="atlas">${families.join('')}</main>
    <script type="application/json" id="va-atlas-specs">${scriptJSON(specimens)}</script>
    <script>(() => {
      const mounts = new Map([${[...mounts].map(([id, source]) => `[${scriptJSON(id)}, ${source}]`).join(',')}]);
      const specs = JSON.parse(document.querySelector('#va-atlas-specs').textContent);
      const runtime = { mountKind: (id, root, spec) => mounts.get(id)?.(root, spec, runtime) };
      for (const article of document.querySelectorAll('[data-specimen]')) {
        const { kind, spec } = specs[Number(article.dataset.specimen)];
        runtime.mountKind(kind, article.querySelector('.va-visual'), spec);
      }
    })();</script>`);
  return pathToFileURL(path);
}
