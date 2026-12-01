import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assets, browserMountSource, catalog, createCatalogHost, discover, kindStyles, mountPolicy, rasterSource, registeredKinds, render, scriptJSON, tokens } from '../../src/catalog/index.mjs';
import { fontNotice, inlineFrame } from '../../src/catalog/fonts/inline.mjs';
import { offlineModuleGraph } from '../../scripts/catalog-browser.mjs';
import { escape, lineStyle, marker } from '../../src/catalog/drawing.mjs';
import { extraImageExamples, realImageExamples } from '../catalog-images/specimens.mjs';
import { relationExample } from '../../src/catalog/lib/relation-examples.mjs';
const [imageExamples, imageStudies] = await Promise.all([realImageExamples(), extraImageExamples()]);

const relationOnly = process.argv.includes('--relations');
const capabilities = catalog.capabilities.map(c => c.id);
const { kinds } = discover({ capabilities });
const modules = new Map(registeredKinds.map(module => [module.id, module]));
const instances = [];
const graph = offlineModuleGraph();
const runtime = graph.module('runtime.mjs');
const live = graph.module('lib/probe/example-live.mjs');
const expressions = kinds.filter(k => k.built && k.requires.includes('compute.expr'));
const expressionImports = expressions.map((k, i) => `import * as e${i} from ${graph.module(`kinds/${k.family}/${k.id}.mjs`)};`).join('\n');
const expressionModules = new Map(expressions.map((k, i) => [k.id, `e${i}`]));
const mountSources = new Map();
function mountName(id) {
  const source = browserMountSource(id);
  if (!source) return 'undefined';
  if (!mountSources.has(source)) mountSources.set(source, `mount${mountSources.size}`);
  return mountSources.get(source);
}
const mounts = kinds.filter(k => k.built).map(k => {
  const module = expressionModules.get(k.id) ?? `{ mount: ${mountName(k.id)} }`;
  return `[${scriptJSON(k.id)}, { family: ${scriptJSON(catalog.families.find(f => f.id === k.family))}, requires: ${scriptJSON(k.requires)}, module: ${module} }]`;
});
const palette = tokens.hues.map(hue => `<li class="swatch" data-va-hue="${hue.id}">${marker(hue)} <span>${escape(hue.id)}</span><svg aria-hidden="true" width="48" height="12" viewBox="0 0 48 12"><path d="M 1 6 H 47" stroke="var(--va-hue-mark)" stroke-width="2" stroke-dasharray="${lineStyle(hue)}"/></svg></li>`).join('');
const shown = catalog.families.filter(f=>!relationOnly || kinds.some(k=>k.family===f.id&&k.relations));
const familyNav = shown.map(f => `<li data-va-hue="${f.hue}"><a href="#${f.id}">${marker(hueFor(f))}${escape(f.name)}</a></li>`).join('');
function hueFor(f) { return tokens.hues.find(h => h.id === f.hue); }
const lessons = [
  ['how-a-language-model-reads', 'How a language model reads', 'Tokenize text, trace attention and sample the next token.', 'violet'],
  ['slopes-and-surfaces', 'Slopes and surfaces', 'Move a secant, inspect contours and take a downhill step.', 'teal'],
  ['reactions-and-rates', 'Reactions and rates', 'Track collisions, energy barriers and changes in rate.', 'green'],
];
const guided = lessons.map(([id, title, description, hue]) => `<a href="../catalog-explainers/${id}/index.html" data-va-hue="${hue}"><strong>${escape(title)} →</strong><span>${escape(description)}</span></a>`).join('');
let failureCount = 0;
const families = shown.map((family, i) => {
  const entries = kinds.filter(k => k.family === family.id && (!relationOnly || k.relations));
  const failures = [];
  const cards = entries.map(k => {
    if (!k.built) { failures.push([k.name, 'Not built']); return `<span id="kind-${k.id}"></span>`; }
    const base = imageExamples.get(k.id) ?? modules.get(k.id).examples;
    const examples = relationOnly ? ['introductory','advanced'].map(level=>relationExample(k.id,base.find(e=>e.level===level))).filter(Boolean) :
      [...base,...(imageStudies.get(k.id) ?? [])];
    const specimens = examples.map(example => {
      const note = message => failures.push([`${k.name} / ${example.level}`, message]);
      try {
        const host = createCatalogHost(example.brief, { capabilities, assets: example.assets, evidence: example.evidence });
        const result = host.compile(example.proposal);
        if (!result.ok || result.kind !== k.id) { note(result.diagnostics.map(d => d.message).join(' ') || 'Wrong visual kind'); return ''; }
        const html = render(result).replace(/src="data:image\/(?:png|jpeg);base64,[^"]+"/g, (attribute) => {
          for (const asset of result.media) {
            const file = example.rasterFiles?.[asset.id];
            if (file && attribute === `src="${rasterSource(result, asset.id)}"`) return `src="../catalog-images/assets/${file}"`;
          }
          return attribute;
        });
        const { capabilities: declared } = mountPolicy(result);
        const index = (browserMountSource(k.id) || result.spec.relationMarks) ? instances.push({ kind: k.id, spec: result.spec, capabilities: declared }) - 1 : null;
        try {
          // These two source lessons have no matching generated alternate; the
          // next available offline edge is their source-bound schematic.
          const textFirst = k.id === 'sourced-photo' && example.rasterFiles;
          const fallback = textFirst ? createCatalogHost(example.brief, {capabilities:capabilities.filter(c => c !== 'image.generate'),assets:example.assets}).compileFallback(example.proposal) : host.compileFallback(example.proposal);
          if (!fallback.ok || fallback.kind !== (textFirst ? 'schematic-scene' : k.fallback)) note(`Fallback: ${fallback.diagnostics.map(d => d.message).join(' ')}`);
          else render(fallback);
        } catch (error) { note(`Fallback: ${error.message}`); }
        return `<article class="specimen" data-level="${escape(example.level)}"${example.relationSpecimen ? ' data-relation-specimen' : ''}${index !== null ? ` data-specimen="${index}"` : ''}>
          <p class="eyebrow">${escape(example.level)}</p>${example.imageFixture ? '<p>Offline stand-in · simulated image adapter and verdict</p>' : ''}${html}
          <details class="prompt"><summary>Writer prompt</summary><p>${escape(example.writerPrompt)}</p></details>
        </article>`;
      } catch (error) { note(error.message); return ''; }
    }).join('');
    return `<section class="kind" id="kind-${k.id}"><h3>${escape(k.name)}</h3>${specimens}</section>`;
  }).join('');
  failureCount += failures.length;
  return `<section class="family" id="${family.id}" data-va-hue="${family.hue}">
    <header><p class="eyebrow">${String(i + 1).padStart(2, '0')} · Family</p><h2>${escape(family.name)}</h2><p>${escape(family.question)}</p></header>
    ${failures.length ? `<details class="unbuilt" open><summary>${failures.length} not built or failing checks</summary><ul>${failures.map(([name, why]) => `<li>${escape(name)}: <span>${escape(why)}</span></li>`).join('')}</ul></details>` : ''}
    <details class="family-index"><summary>Kinds in this family</summary><ul>${entries.map(k => `<li><a href="#kind-${k.id}">${escape(k.name)}</a></li>`).join('')}</ul></details>
    ${cards}
  </section>`;
}).join('');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>VisualAid · ${relationOnly?'Checked relation marks':'Catalog atlas'}</title>
<!-- ${fontNotice} -->
<style>
${readFileSync(new URL(assets.tokens), 'utf8')}
${inlineFrame(new URL(assets.frame))}
${kindStyles()}
${readFileSync(new URL('./atlas.css', import.meta.url), 'utf8')}
</style>
</head>
<body>
<main id="atlas">
  <header class="masthead"><p class="eyebrow">VisualAid · Catalog v${catalog.version}</p><h1>${relationOnly?'Checked relation marks':'Catalog atlas'}</h1><p class="lead">${relationOnly?'See the relation directly, then point at the mark to read the checked evidence.':'Eight families, each for a different learner question.'}</p><a href="${relationOnly?'index.html':'relations.html'}">${relationOnly?'Back to the full atlas':'Explore checked relation marks →'}</a></header>
  <nav class="family-nav" aria-label="Jump to a family"><ul>${familyNav}</ul></nav>
  ${relationOnly?'':`<section class="guided" aria-labelledby="guided-title"><p class="eyebrow">Interactive lessons</p><h2 id="guided-title">Guided explainers</h2><div>${guided}</div></section>
  <section class="palette" aria-labelledby="palette-title"><h2 id="palette-title">Palette</h2><ul>${palette}</ul></section>`}
  ${families}
</main>
<script type="application/json" id="va-atlas-specs">${scriptJSON(instances)}</script>
<script type="importmap">${graph.map()}</script>
<script type="module">
  import { createMountRuntime } from ${runtime};
  import { computeExampleLive } from ${live};
  ${expressionImports}
  ${[...mountSources].map(([source, name]) => `const ${name} = ${source};`).join('\n')}
  const entries = new Map([${mounts.join(',')}]);
  const specimens = JSON.parse(document.getElementById('va-atlas-specs').textContent);
  for (const article of document.querySelectorAll('[data-specimen]')) {
    const { kind, spec, capabilities } = specimens[Number(article.dataset.specimen)];
    createMountRuntime({ entries, capabilities, computeLive: computeExampleLive }).mountKind(kind, article.querySelector('.va-visual'), spec);
  }
  document.getElementById('atlas').dataset.ready = '';
</script>
</body>
</html>
`;
const output = new URL(relationOnly?'./relations.html':'./index.html', import.meta.url);
writeFileSync(output, html.replace(/^[\t ]+$/gm, ''));
console.log(`${fileURLToPath(output)} (${failureCount} not built or failing example checks)`);
