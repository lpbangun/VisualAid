import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { catalogs, protocol } from '../../src/catalog/a2ui/index.mjs';
import { assets, catalog, kindStyles, registeredKinds, scriptJSON } from '../../src/catalog/index.mjs';
import { fontNotice, inlineFrame } from '../../src/catalog/fonts/inline.mjs';
import { escape } from '../../src/catalog/drawing.mjs';
import { createExplainerHost, createExplainerSurface, guidedCatalogId, guidedEntry, renderExplainer } from '../../src/catalog/explainer/index.mjs';
import { bundleClient } from '../catalog-a2ui/bundle.mjs';

const here = new URL('./', import.meta.url);
const read = path => readFileSync(new URL(path, here), 'utf8');
const save = (path, value) => writeFileSync(new URL(path, here), value);
const sha = text => createHash('sha256').update(text).digest('hex');
const slugs = ['how-a-language-model-reads', 'slopes-and-surfaces', 'reactions-and-rates'];
const lessons = slugs.map(slug => {
  const json = name => JSON.parse(read(`${slug}/${name}.json`));
  const result = createExplainerHost(json('brief'), { capabilities: ['render.interact', 'render.motion'] }).compile(json('proposal'));
  if (!result.ok) throw new Error(`${slug}: ${JSON.stringify(result.diagnostics)}`);
  return { slug, result };
});
// These lessons only use a single static built-in kind. Refuse to quietly ship
// a new composite kind without also supplying its nested renderer graph.
const ids = new Set(lessons.flatMap(({ result }) => result.spec.steps.flatMap(s => s.kind && s.kind !== 'words' ? [s.kind] : [])));
if ([...ids].some(id => id !== 'flow')) throw new Error('Review and bundle the new child kind graph.');
const registry = catalogs.map(c => ({ ...c, components: c.components.filter(e => ids.has(e.kind)) })).filter(c => c.components.length);
const entries = registry.flatMap(c => c.components);
const guided = { id: guidedCatalogId, protocol, components: [guidedEntry] };
const entrypoints = entries.map(({ kind, family }, i) => {
  const hasMount = registeredKinds.find(m => m.id === kind).mount;
  return { kind, i, hasMount, source: `import { render as r${i}${hasMount ? `, mount as m${i}` : ''} } from '../../src/catalog/kinds/${family}/${kind}.mjs';` };
});
const source = `${entrypoints.map(e => e.source).join('\n')}
import { startNotebook } from '../../src/catalog/explainer/browser.mjs';
startNotebook({ catalogs: ${scriptJSON(registry)}, families: ${scriptJSON(Object.fromEntries(catalog.families.map(f => [f.id, f])))},
  renderers: {${entrypoints.map(({ kind, i, hasMount }) => `${JSON.stringify(kind)}: { render:r${i}${hasMount ? `, mount:m${i}` : ''} }`).join(',')}} }, ${scriptJSON(guided)}, GX_APPROVED);`;
const { script, notices, manifest } = await bundleClient(source);
const css = [readFileSync(new URL(assets.tokens), 'utf8'), inlineFrame(new URL(assets.frame)), kindStyles(),
  read('../../src/catalog/a2ui/client.css'), read('../../src/catalog/explainer/style.css')].join('\n');
const hashes = {};
for (const { slug, result } of lessons) {
  const wire = createExplainerSurface(result, { advertisedCatalogs: [guided.id, ...registry.map(c => c.id)] });
  const approved = { root: wire.seal, children: Object.fromEntries(Object.entries(wire.slots).map(([id, slot]) => [id, slot.seal])) };
  const payload = { batch: wire.batch, slots: Object.fromEntries(Object.entries(wire.slots).map(([id, { batch, rasters }]) => [id, { batch, rasters }])) };
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>${escape(result.spec.title)} · VisualAid</title><style>body{margin:0;background:var(--va-paper)}[hidden]{display:none !important}${css}</style></head>
<body><main><div id="gx-fallback"><p hidden data-load-error>Live figures could not start. The lesson and starting figures are available below.</p>${renderExplainer(result)}</div><div id="gx-app" hidden></div></main>
<script type="application/json" id="gx-wire">${scriptJSON(payload)}</script><script>const GX_APPROVED = ${scriptJSON(approved)};</script><script>${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>\n`;
  save(`${slug}/index.html`, html);
  save(`${slug}/a2ui.json`, JSON.stringify(wire, null, 2) + '\n');
  hashes[slug] = sha(html);
  console.log(`${slug}/index.html`);
}
save('notices.txt', `${notices}\n${fontNotice}`);
save('manifest.json', JSON.stringify({ ...manifest, htmlSha256: hashes }, null, 2) + '\n');
