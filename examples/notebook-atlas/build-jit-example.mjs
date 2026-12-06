// Export one host-admitted subject figure for the standalone local tutor.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { assets, catalog, compile, scriptJSON } from '../../src/catalog/index.mjs';
import { catalogs, createSlot } from '../../src/catalog/a2ui/index.mjs';
import { escape } from '../../src/catalog/drawing.mjs';
import { renderBlock } from '../../src/catalog/frame.mjs';
import { fontNotice, inlineFrame } from '../../src/catalog/fonts/inline.mjs';
import { styles } from '../../src/catalog/kinds/language/token-strip.mjs';
import { bundleClient } from '../catalog-a2ui/bundle.mjs';

if (process.argv.length !== 3) throw new Error('Usage: node build-jit-example.mjs <toy-tokenization-output-directory>');
const directory = resolve(process.argv[2]);
const figure = new URL('./subject-notebooks/how-a-language-model-reads/figure-1-token-strip/', import.meta.url);
const json = async name => JSON.parse(await readFile(new URL(name, figure), 'utf8'));
const [brief, proposal, savedBatch] = await Promise.all(['brief.json', 'proposal.json', 'a2ui.json'].map(json));
assert.equal(proposal.kind, 'token-strip');
const result = compile(brief, proposal, { capabilities: ['render.interact'] });
assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
const core = catalogs.find(c => c.group === 'core');
const descriptor = core.components.find(c => c.kind === proposal.kind);
const family = catalog.families.find(f => f.id === descriptor.family);
const { seal, ...batch } = createSlot(savedBatch.messages[0].createSurface.surfaceId, result, { advertisedCatalogs: [core.id] });
assert.deepEqual(batch, savedBatch, 'The installed fixture must match the subject notebook on the wire.');

// The host supplies the seal in the bundled script. The wire is inert JSON and the
// only registered VisualAid renderer is the reviewed token strip.
const { script, notices } = await bundleClient(`
import { createClient } from '../../src/catalog/a2ui/client.mjs';
import { render, mount } from '../../src/catalog/kinds/language/token-strip.mjs';
const client = createClient({
  catalogs: ${scriptJSON([{ ...core, components: [descriptor] }])},
  families: ${scriptJSON({ [family.id]: family })},
  renderers: { 'token-strip': { render, mount } },
});
const target = document.getElementById('slot');
const fallback = document.getElementById('fallback');
function showReading() {
  target.hidden = true;
  fallback.hidden = false;
}
client.mount(target, JSON.parse(document.getElementById('wire').textContent), ${JSON.stringify(seal)}, { onError: showReading })
  .then(() => { if (!target.hidden) fallback.hidden = true; }, showReading);
`);
const emittedScript = script.replace(/<\/script/gi, '<\\/script');
const scriptHash = createHash('sha256').update(emittedScript).digest('base64');
const css = [await readFile(new URL(assets.tokens), 'utf8'), inlineFrame(new URL(assets.frame)), styles,
  await readFile(new URL('../../src/catalog/a2ui/client.css', import.meta.url), 'utf8'),
  'body{margin:0;color:var(--va-ink);background:var(--va-paper);font:1rem/1.5 var(--va-sans)} main{padding:.5rem} main>p{margin:0 0 .65rem} #fallback{overflow-x:auto} [hidden]{display:none!important}',
].join('\n');
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
<title>${escape(result.caption)}</title><style>${css}</style></head>
<body><main><p>In this toy tokenizer, the space before a word can belong to the same token as the word. Inspect each piece of “Recheck the list.” to see its boundaries.</p>
<div id="slot"></div><section id="fallback" aria-label="Text reading">${result.alt.map(renderBlock).join('')}</section></main>
<script type="application/json" id="wire">${scriptJSON(batch)}</script><script>${emittedScript}</script></body></html>\n`;
await mkdir(directory, { recursive: true });
await writeFile(join(directory, 'notices.txt'), notices + '\n' + fontNotice);
await writeFile(join(directory, 'index.html'), page);
console.log(`Wrote ${directory}/index.html · SHA-256 ${createHash('sha256').update(page).digest('hex')}`);
