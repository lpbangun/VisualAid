import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { assets, defaultStyle, manifest, styles } from '@visualaid/core/explorer';
import { assets as v2 } from '@visualaid/core/explainer/v2';
import { importReplay, inspectReplay } from '@visualaid/core/explorer/replay';
import { demoFixtures } from './fixtures.mjs';
import { bundleClient, exploratoryPreview } from './a2ui-build.mjs';

const sibling = file => new URL(file, import.meta.url);
const text = file => readFile(file, 'utf8');
const json = async file => {
  if ((await stat(file)).size > 48_000_000) throw new Error('Replay file exceeds the local import limit.');
  return JSON.parse(await text(file));
};
const safeJSON = value => JSON.stringify(value).replaceAll('<','\\u003c');
const inline = source => {
  if (/<\/(script|style)/i.test(source)) throw new Error('Trusted asset is not safe to inline.');
  return source;
};
const disclosure = (id,title) => `<details><summary>${title}</summary><button type="button" data-copy="${id}">Copy</button><pre id="${id}" tabindex="0"></pre></details>`;
const pages = {
  catalog:`<h1>A field guide to <em>visual explanation.</em></h1>
  <p>Start with a mark, combine marks into a view, then pick a pattern for what the reader needs to do.</p>`,
  notebook:`<h1>From passage to <em>working view.</em></h1>
  <p>Inspect the passage, the writer’s actual declaration and the resulting view together. Fictional fixtures are labeled; this is a private human preview.</p>`
};
const catalog = `<div class="catalog-layout"><nav id="catalog-nav" aria-label="Component levels"></nav>
<section class="entry" aria-labelledby="entry-title"><p class="eyebrow" id="entry-level"></p><h2 id="entry-title" tabindex="-1"></h2><p class="lead" id="entry-summary"></p>
<div class="spec-grid"><div><h3>Inputs</h3><p id="entry-inputs"></p></div><div><h3>Accessibility</h3><p id="entry-accessibility"></p></div><div><h3>Limitations</h3><p id="entry-limits"></p></div></div>
<nav class="related" id="related" aria-label="Related entries"></nav><p class="eyebrow">Live example</p>
<div class="tools"><label>Presentation<select id="style"></select></label><a id="notebook-link" href="notebook.html">Open this case in the notebook →</a></div>
<p id="style-desc"></p><p id="preview-note" class="callout" hidden></p><div id="example-slot"></div>
<div class="files">${disclosure('fragment','Component declaration')}${disclosure('full','Complete example: brief and declaration')}${disclosure('style-wire','Call this style')}</div></section></div>`;
const notebook = client => `<div class="tools notebook-tools"><label>Replay example<select id="case"></select></label><p id="origin" class="badge"></p></div>
<div class="notebook-layout"><section class="reading" aria-labelledby="passage-title"><p class="eyebrow">01 / Passage</p><h2 id="passage-title" tabindex="-1"></h2><p class="passage" id="passage"></p><p class="callout" id="question"></p>
<p class="eyebrow">02 / Writer replay</p><dl><dt>Named style</dt><dd id="named-style"></dd><dt>Writer rationale</dt><dd id="rationale"></dd></dl>
<div class="files">${disclosure('writer-prompt','Permitted writer prompt')}${disclosure('declaration','Actual writer declaration')}${disclosure('bound-spec','Bound renderer spec (no raster bytes)')}</div><p id="approval" class="fine"></p>
${client ? `<details id="a2ui-inspector"><summary>A2UI client &amp; messages</summary>
<p id="client-version"></p><p>Only a local surface and its controls go through A2UI. VisualAid still draws the aid and provides its keyboard controls and text equivalents. No draft, source data or media is sent through the protocol.</p>
${disclosure('registrations','Registered catalog components')}${disclosure('a2ui-messages','Last surface messages processed by the client')}${disclosure('a2ui-action','Last client action (local only)')}
<p class="fine"><a href="a2ui-client-manifest.json">Build manifest</a> · <a href="A2UI-NOTICES.txt">Third-party notices</a></p></details>` : `<details><summary>A2UI client status</summary><p>This is the direct-only build. Use the offline A2UI demo build to compare renderers.</p></details>`}</section>
<section class="workspace" aria-label="Chapter view"><p class="eyebrow">03 / Render</p>
<div id="chapter" class="chapter" hidden><div class="tools"><label>Simulated profile<select id="profile"><option value="unknown">Relevant evidence unknown</option><option value="comparable">Reported comparable attempt</option></select></label>
<button type="button" id="save">Save chapter draft</button><button type="button" id="reopen">Reopen saved chapter</button></div>
<p id="profile-choice"></p><button type="button" id="switch-style" hidden></button><p id="chapter-status" role="status"></p><small>Fictional exercise only. The draft stays in this tab’s session storage; no grade or learner record is recorded.</small></div>
<div class="tools">${client ? `<label id="renderer-choice">Renderer<select id="renderer"><option value="a2ui">Official A2UI client</option><option value="direct">Direct VisualAid</option></select></label>` : ''}
<button type="button" id="offer" aria-controls="example-slot" aria-expanded="false"></button><button type="button" id="support-cue" hidden>Find optional support</button></div><p id="render-status" class="fine" role="status"></p><div id="example-slot" hidden></div><div id="fallback" hidden></div></section></div>`;

async function build(output, replays, a2ui) {
  const {examples,recommendation,image} = await demoFixtures();
  const notebookIds = Object.keys(examples);
  if (a2ui) {
    const entry = a2ui.preview;
    examples[entry.id] = {variants:{[entry.style]:entry}};
    notebookIds.push(entry.id);
  }
  for (const bundle of replays) {
    if (bundle?.replay?.origin?.kind !== 'external-writer') throw new Error('Use fixtures mode for local demo fixtures; import needs an external writer receipt reference.');
    const prepared = importReplay(bundle);
    if (Object.hasOwn(examples, prepared.id)) throw new Error('Duplicate replay ID.');
    // Insert only generated projections, never inputs, receipts, or unneeded asset bytes.
    examples[prepared.id] = {variants:{[prepared.style]:prepared}};
    notebookIds.unshift(prepared.id);
  }
  const [runtime,explorer,page] = await Promise.all([v2.runtime,assets['browser.js'],sibling('page.js')].map(file=>text(new URL(file))));
  const trustedCSS = inline((await Promise.all([v2.style,assets['style.css'],sibling('page.css')].map(file=>text(new URL(file))))).join('\n'));
  const make = kind => {
    const client = kind==='notebook' ? a2ui?.client : undefined;
    const trustedScripts = [runtime,explorer,...(client?[client.script]:[]),page].map(inline);
    const hashes = trustedScripts.map(source=>`'sha256-${createHash('sha256').update(source).digest('base64')}'`).join(' ');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${hashes}; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>VisualAid / ${kind==='catalog'?'Component library':'Replay notebook'}</title><style>${trustedCSS}</style></head>
<body data-page="${kind}"><a class="skip" href="#main">Skip to content</a><header class="mast"><div><b>VisualAid</b><span> / local library</span></div><nav aria-label="Pages"><a href="index.html" ${kind==='catalog'?'aria-current="page"':''}>Component library</a><a href="notebook.html" ${kind==='notebook'?'aria-current="page"':''}>Replay notebook</a></nav></header>
<main id="main"><section class="hero"><p class="eyebrow">${kind==='catalog'?'Component + style explorer':'Standalone notebook / Human only'}</p>${pages[kind]}</section>${kind==='catalog'?catalog:notebook(client)}</main><footer>VisualAid · Offline, host-controlled presentation. No runtime API calls.</footer><p id="copy-status" role="status" class="toast" hidden></p>
<script type="application/json" id="page-data">${safeJSON({examples:kind==='catalog'?Object.fromEntries(Object.entries(examples).filter(([,item])=>item.input)):examples,notebookIds,defaultStyle,styles,manifest,recommendation,image,client:client?.manifest})}</script>${trustedScripts.map(source=>`<script>${source}</script>`).join('')}</body></html>\n`;
  };
  const destination = resolve(output);
  await mkdir(destination,{recursive:true});
  for (const [name,content] of [['index.html',make('catalog')],['notebook.html',make('notebook')],['component-manifest.json',JSON.stringify(manifest,null,2)+'\n']]) {
    await writeFile(join(destination,name),content,{flag:'wx'});
  }
  if (a2ui) {
    await writeFile(join(destination,'a2ui-client-manifest.json'),JSON.stringify(a2ui.client.manifest,null,2)+'\n',{flag:'wx'});
    await writeFile(join(destination,'A2UI-NOTICES.txt'),a2ui.client.notices,{flag:'wx'});
  }
  console.log(JSON.stringify({output:destination,components:manifest.components.length,styles:Object.keys(styles).length,fictionalFixtures:5,
    externalReplays:replays.length,exploratoryPreviews:a2ui?1:0,a2ui:a2ui?'client-bundled':'direct-only'}));
}

const [command,...args] = process.argv.slice(2);
try {
  if (command === 'inspect' && args.length === 1) {
    const {digest,revision,outcome,diagnostics} = inspectReplay(await json(args[0]));
    console.log(JSON.stringify({replaySha256:digest,revision,outcome,diagnostics:diagnostics.map(({code,path})=>({code,path})),approval:'not-issued'}));
  } else if (command === 'fixtures' && args.length === 1) await build(args[0],[]);
  else if (command === 'import' && args.length >= 2 && args.length <= 9) await build(args[0],await Promise.all(args.slice(1).map(json)));
  else if (command === 'a2ui' && args.length === 3) {
    const [output,clientDir,exploratoryReplay] = args;
    const preview = await exploratoryPreview(exploratoryReplay);
    const client = await bundleClient(clientDir);
    await build(output,[],{client,preview});
  } else throw new Error('Usage: build.mjs fixtures NEW_OUTPUT | inspect REPLAY.json | import NEW_OUTPUT REVIEWED-BUNDLE.json [...] | a2ui NEW_OUTPUT CLIENT_DIR EXACT_EXPLORATORY_REPLAY.json');
} catch (error) {
  // JSON parser messages may quote input. Do not echo caller prose.
  console.error(error instanceof SyntaxError ? 'Expected valid JSON replay input.' : error.issue ? `Invalid brief: ${error.issue.code}.` : error.message);
  process.exitCode = 1;
}
