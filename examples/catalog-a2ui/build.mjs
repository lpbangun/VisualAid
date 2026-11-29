import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, catalog, compile, kindStyles, rasterSource, registeredKinds, scriptJSON } from '../../src/catalog/index.mjs';
import { fontNotice, inlineFrame } from '../../src/catalog/fonts/inline.mjs';
import { escape } from '../../src/catalog/drawing.mjs';
import { catalogs, createSlot } from '../../src/catalog/a2ui/index.mjs';
import { dataExample, sequenceExample } from '../../src/catalog/reference/examples.mjs';
import { bundleClient } from './bundle.mjs';
import { realImageExamples } from '../catalog-images/specimens.mjs';
const imageExamples = await realImageExamples();

const read = url => readFileSync(url, 'utf8');
const here = fileURLToPath(new URL('.', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const entries = catalogs.flatMap(c => c.components);
const modules = new Map(registeredKinds.map(module => [module.id, module]));
const generated = `${entries.map(({ family, kind, requires }, i) =>
  `import { render as r${i}${modules.get(kind).mount ? `, mount as m${i}` : ''}${requires.includes('compute.expr') ? `, compile as c${i}, schema as s${i}` : ''} } from ${JSON.stringify(`../../src/catalog/kinds/${family}/${kind}.mjs`)};`).join('\n')}
import { run } from './notebook.mjs';
run({ catalogs: ${scriptJSON(catalogs)}, families: ${scriptJSON(Object.fromEntries(catalog.families.map(f => [f.id, f])))},
  renderers: {${entries.map(({ kind, requires }, i) => `${JSON.stringify(kind)}: {render:r${i}${modules.get(kind).mount ? `, mount:m${i}` : ''}${requires.includes('compute.expr') ? `, compile:c${i}, schema:s${i}` : ''}}`).join(',')}},
});`;
const { script, notices, manifest } = await bundleClient(generated);

const advertisedCatalogs = catalogs.map(c => c.id);
const capabilities = catalog.capabilities.map(c => c.id);
const advancedNotes = new Set(['value-table', 'state-machine', 'cell-grid', 'annotated-illustration', 'code-trace',
  'network-schematic', 'function-plot', 'parameter-probe', 'hotspot-photo']);
const specimens = new Map(registeredKinds.map(module => [module.id,
  (imageExamples.get(module.id) ?? module.examples).find(e => e.level === (advancedNotes.has(module.id) ? 'advanced' : 'introductory'))]));
const slots = new Map(), seals = Object.create(null);
function add(id, examples, first, passage) {
  const rasters = Object.create(null);
  const results = examples.map(({ brief, proposal, assets = [], evidence }) => {
    const result = compile(brief, proposal, { capabilities, assets, evidence });
    if (!result.ok || result.kind !== proposal.kind) throw new Error(`${proposal.kind}: ${JSON.stringify(result.diagnostics)}`);
    for (const { id } of result.media) {
      const data = rasterSource(result, id);
      if (rasters[id] && rasters[id] !== data) throw new Error(`Ambiguous raster ID in slot: ${id}`);
      rasters[id] = data;
    }
    return result;
  });
  const { seal, ...batch } = createSlot(id, results, { advertisedCatalogs, first });
  slots.set(id, { batch, rasters, passage });
  seals[id] = seal;
}
const bar = dataExample('bar', 'introductory', {
  caption: 'Drawing time before lunch', prompt: 'Compare how much time each artist has to sketch.',
  category: 'Artist', labels: ['Mina', 'Sol'], unit: 'min', measure: 'Time',
  series: [['minutes', 'Drawing time', [20, 25]]], fields: { dataset: 'minutes' },
});
add('drawing-time', [bar, { ...bar, proposal: { ...bar.proposal, kind: 'value-table', fields: { datasets: [bar.proposal.fields.dataset] } } }], 'value-table');
const print = sequenceExample('flow', 'introductory', {
  caption: 'Making the print', prompt: 'Trace how the design gets from the sketch to cloth.', kindOfLink: 'flow',
  steps: [['Draw', 'Sketch the design.'], ['Ink', 'Coat the printing block.'], ['Press', 'Transfer the ink to cloth.']],
  links: ['The sketch guides what goes on the block.', 'The inked block is ready for the press.'],
});
const badge = sequenceExample('layer-stack', 'introductory', {
  caption: 'Assembling the badge', prompt: 'Locate the pad relative to the two cloth layers.', kindOfLink: 'above',
  steps: [['Printed cloth', 'The print goes on the face of the badge.'], ['Pad', 'The pad goes in the middle.'], ['Backing', 'The backing keeps the badge flat.']],
  links: ['The printed cloth covers the pad.', 'The pad sits on the backing.'],
});
const reading = [
  ['drawing-time', 'Before lunch', 'In the print workshop, Mina has twenty minutes to draw before lunch; Sol has twenty-five. Who has more time, and by how much?'],
  ['making-the-print', 'From sketch to press', 'After lunch they use their sketches to guide what goes on the block. Once the block is inked, it is ready to press. What has to happen just before pressing?'],
  ['badge-layers', 'Three layers', 'Their print becomes the face of a cloth badge. A backing keeps the badge flat and the pad sits between the two cloth layers. Which layer covers the pad?'],
];
add('making-the-print', [print]);
add('badge-layers', [badge]);
const slotTitles = new Map([...reading.map(([id, title]) => [id, title]), ...entries.map(e => [e.kind, e.title])]);
for (const [kind, example] of specimens) {
  const passage = example.writerPrompt.split(/\n\s*Source:\s*/i)[1]?.split(/\n\s*Propose /)[0] ?? example.brief.objective;
  add(kind, [example], undefined, example.imageFixture ? `Offline stand-in with a simulated adapter verdict. ${passage}` : passage);
}

const css = [read(new URL(assets.tokens)), inlineFrame(new URL(assets.frame)), kindStyles(), read(new URL('../../src/catalog/a2ui/client.css', import.meta.url)), read(join(here, 'notebook.css'))].join('\n');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>Reading the evidence · VisualAid</title>
<style>${css}</style>
</head>
<body>
<main class="notebook" data-va-notebook>
  <header class="masthead">
    <p class="eyebrow">VisualAid / Field notebook</p>
    <h1>Reading the evidence</h1>
    <p class="lead">The same observations can answer different questions. A row in a table tells you an exact value; a bar lets you compare it at a glance. The evidence stays the same when you switch views.</p>
  </header>
  <section class="entry" aria-labelledby="workshop-title">
    <p class="eyebrow">01 / A short reading</p>
    <h2 id="workshop-title">A day in the print workshop</h2>
    ${reading.map(([id, title, passage]) => `<section class="note"><h3>${escape(title)}</h3><p>${escape(passage)}</p><div data-slot="${id}" class="slot"></div></section>`).join('')}
  </section>
  <section class="entry" aria-labelledby="reading-title">
    <p class="eyebrow">02 / Beyond a comparison</p>
    <h2 id="reading-title">Choose the form that fits the question</h2>
    <p>Read how a process moves, where a passage puts its emphasis, or how layers fit together. These notes use the same component contract, while each drawing uses its own source and form.</p>
    <div class="field-notes">${entries.map(e => {
      const example = specimens.get(e.kind);
      return `<section class="note"><p class="eyebrow">${escape(example.level)}</p><h3>${escape(e.title)}</h3><p>${escape(slots.get(e.kind).passage)}</p>
      <div data-slot="${e.kind}" class="slot"></div><details class="writer-prompt"><summary>Writer prompt</summary><p>${escape(example.writerPrompt)}</p></details></section>`;
    }).join('')}</div>
  </section>
  <aside class="inspector va-controls" data-va-hue="blue" aria-labelledby="messages-title">
    <p class="eyebrow">On the wire / A2UI ${catalog.a2ui.protocol}</p>
    <h2 id="messages-title">Slot messages</h2>
    <p>Choose a slot to inspect its host-authored messages. Close a slot to see its deletion message, or reopen it to replay the visual.</p>
    <details class="va-picker" id="inspect-slot"><summary>Inspect slot: <span></span></summary><div role="group" aria-label="Available slots">${Array.from(slots.keys(), id => `<button type="button" data-inspect="${id}" aria-pressed="false">${escape(slotTitles.get(id))}</button>`).join('')}</div></details>
    <button id="toggle-slot" type="button">Close selected slot</button>
    <pre id="wire" tabindex="0" aria-label="A2UI JSON"></pre>
  </aside>
</main>
<script type="application/json" id="notebook-data">${scriptJSON(Object.fromEntries(Array.from(slots, ([key, { batch, rasters }]) => [key, { batch, rasters }])))}</script>
<script>const VISUALAID_SEALS = ${scriptJSON(seals)};</script>
<script>${script.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`;
const out = resolve(process.argv[2] ?? join(here, 'output'));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, 'notices.txt'), `${notices}\n${fontNotice}`);
writeFileSync(join(out, 'manifest.json'), JSON.stringify({ ...manifest, htmlSha256: sha(html) }, null, 2) + '\n');
console.log(join(out, 'index.html'));
