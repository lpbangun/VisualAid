import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assets, browserMountSource, catalog, compile, discover, kindStyles, registeredKinds, render, scriptJSON, tokens } from '../../src/catalog/index.mjs';
import { escape, lineStyle, marker } from '../../src/catalog/drawing.mjs';

const capabilities = catalog.capabilities.map(c => c.id);
const { kinds } = discover({ capabilities });
const modules = new Map(registeredKinds.map(module => [module.id, module]));
const mounts = [], instances = [];
const palette = tokens.hues.map(hue => `<li class="swatch" data-va-hue="${hue.id}">${marker(hue)} <span>${escape(hue.id)}</span><svg aria-hidden="true" width="48" height="12" viewBox="0 0 48 12"><path d="M 1 6 H 47" stroke="var(--va-hue-mark)" stroke-width="2" stroke-dasharray="${lineStyle(hue)}"/></svg></li>`).join('');
const familyNav = catalog.families.map(f => `<li><a href="#${f.id}">${escape(f.name)}</a></li>`).join('');
const families = catalog.families.map((family, i) => {
  const entries = kinds.filter(k => k.family === family.id);
  const unbuilt = entries.filter(k => !k.built);
  return `<section class="family" id="${family.id}" data-va-hue="${family.hue}">
    <header><p class="eyebrow">${String(i + 1).padStart(2, '0')} · Family</p><h2>${escape(family.name)}</h2><p>${escape(family.question)}</p></header>${entries.filter(k => k.built).map(k => `
    <section class="kind"><h3>${escape(k.name)}</h3>
      ${modules.get(k.id).examples.map(example => {
        const options = { capabilities, ...(example.assets ? { assets: example.assets } : {}) };
        const result = compile(example.brief, example.proposal, options);
        if (!result.ok || result.kind !== k.id) throw new Error(`${k.id}/${example.level}: ${JSON.stringify(result.diagnostics)}`);
        const source = browserMountSource(k.id);
        if (source && !mounts.some(m => m[0] === k.id)) mounts.push([k.id, source]);
        const index = source ? instances.push({ kind: k.id, spec: result.spec }) - 1 : null;
        return `<article class="specimen"${source ? ` data-specimen="${index}"` : ''}>
          <p class="eyebrow">${escape(example.level)}</p>${render(result)}
          <details class="prompt"><summary>Writer prompt</summary><p>${escape(example.writerPrompt)}</p></details>
        </article>`;
      }).join('')}
    </section>`).join('')}${unbuilt.length ? `
    <details class="unbuilt"${unbuilt.length === entries.length ? ' open' : ''}><summary>${unbuilt.length} not built</summary><ul>${unbuilt.map(k => `<li>${escape(k.name)} <span>Not built</span></li>`).join('')}</ul></details>` : ''}
  </section>`;
}).join('');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>VisualAid · Catalog atlas</title>
<style>
${readFileSync(new URL(assets.tokens), 'utf8')}
${readFileSync(new URL(assets.frame), 'utf8')}
${kindStyles()}
${readFileSync(new URL('./atlas.css', import.meta.url), 'utf8')}
</style>
</head>
<body>
<main id="atlas">
  <header class="masthead"><p class="eyebrow">VisualAid · Catalog v${catalog.version}</p><h1>Catalog atlas</h1><p class="lead">Eight families, each for a different learner question.</p></header>
  <nav aria-label="Families"><ul>${familyNav}</ul></nav>
  <section class="palette" aria-labelledby="palette-title"><h2 id="palette-title">Palette</h2><ul>${palette}</ul></section>
  ${families}
</main>
<script type="application/json" id="va-atlas-specs">${scriptJSON(instances)}</script>
<script>(() => {
  const mounts = new Map([${mounts.map(([id, source]) => `[${scriptJSON(id)}, ${source}]`).join(',')}]);
  const specimens = JSON.parse(document.getElementById('va-atlas-specs').textContent);
  for (const article of document.querySelectorAll('[data-specimen]')) {
    const { kind, spec } = specimens[Number(article.dataset.specimen)];
    mounts.get(kind)(article.querySelector('.va-visual'), spec);
  }
})();</script>
</body>
</html>
`;
const output = new URL('./index.html', import.meta.url);
writeFileSync(output, html);
console.log(fileURLToPath(output));
