import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, catalog, compile, kindStyles, rasterSource, registeredKinds, scriptJSON } from '../../src/catalog/index.mjs';
import { catalogs, createSlot } from '../../src/catalog/a2ui/index.mjs';
import { fontNotice, inlineFrame } from '../../src/catalog/fonts/inline.mjs';
import { escape } from '../../src/catalog/drawing.mjs';
import { renderBlock } from '../../src/catalog/frame.mjs';
import { bundleClient } from '../catalog-a2ui/bundle.mjs';
import { scienceNotebooks } from './science-notebooks.mjs';
import { humanitiesNotebooks } from './humanities-notebooks.mjs';

const here = new URL('./', import.meta.url);
const destination = resolve(process.argv[2] ?? fileURLToPath(new URL('subject-notebooks/', here)));
const read = url => readFileSync(url, 'utf8');
const sha = value => createHash('sha256').update(value).digest('hex');
async function build(out) {
  const generated = Object.create(null);
  function save(path, value) {
    const target = join(out, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, value);
    generated[path] = sha(value);
  }
  const json = (path, value) => save(path, JSON.stringify(value, null, 2) + '\n');
  const notebooks = [...humanitiesNotebooks, ...scienceNotebooks];
  const capabilities = catalog.capabilities.map(c => c.id);
  const advertisedCatalogs = catalogs.map(c => c.id);
  const modules = new Map(registeredKinds.map(m => [m.id, m]));
  const families = Object.fromEntries(catalog.families.map(f => [f.id, f]));
  const descriptors = catalogs.flatMap(c => c.components);
  const bindings = descriptors.map(({ kind, family, requires }, i) => {
    const symbols = ['render', ...(modules.get(kind).mount ? ['mount'] : []),
      ...(requires.includes('compute.expr') ? ['compile', 'schema'] : [])];
    const names = symbols.map(s => [s, s + i]);
    return {
      source: `import { ${names.map(([s, local]) => s + ' as ' + local).join(', ')} } from '../../src/catalog/kinds/${family}/${kind}.mjs';`,
      entry: `${JSON.stringify(kind)}: {${names.map(([s, local]) => s + ':' + local).join(',')}}`,
    };
  });
  const browser = read(new URL('subject-reader.js', here));
  const { script, notices, manifest } = await bundleClient(`
  import { createClient } from '../../src/catalog/a2ui/client.mjs';
  import { computeExampleLive } from '../../src/catalog/lib/probe/example-live.mjs';
  ${bindings.map(b => b.source).join('\n')}
  const client = createClient({ catalogs: ${scriptJSON(catalogs)}, families: ${scriptJSON(families)}, renderers: {${bindings.map(b => b.entry).join(',')}} });
  ${browser}`);
  const style = [read(new URL(assets.tokens)), inlineFrame(new URL(assets.frame)), kindStyles(),
    read(new URL('../../src/catalog/a2ui/client.css', here)), read(new URL('../catalog-a2ui/notebook.css', here)),
    read(new URL('subject-notebooks.css', here))].join('\n');
  save('reader.js', script);
  save('notebook.css', style);
  save('notices.txt', notices + '\n' + fontNotice);

  function markdown(block) {
    if (block.type === 'paragraph') return block.text;
    if (block.type === 'list') return block.items.map((item, i) => (block.ordered ? (i + 1) + '. ' : '- ') + item).join('\n');
    if (block.type !== 'table') throw new Error('Unexpected alternative block: ' + block.type);
    const row = cells => '| ' + cells.map(c => String(c).replaceAll('|', '\\|').replaceAll('\n', ' ')).join(' | ') + ' |';
    return [row(block.headers), row(block.headers.map(() => '---')), ...block.rows.map(row)].join('\n');
  }
  const mediaDir = new URL('../catalog-images/assets/', here);
  const copiedMedia = new Set();
  function mediaRecords(example, result) {
    return result.media.map(({ id }) => {
      const path = example.rasterFiles?.[id];
      if (!path || !/^[a-z0-9-]+\/image\.(jpg|png)$/.test(path)) throw new Error('Missing recorded source for ' + id);
      const record = path.slice(0, path.indexOf('/')) + '/record.json';
      if (!copiedMedia.has(path)) {
        const dest = join(out, 'media', path);
        mkdirSync(dirname(dest), { recursive: true });
        copyFileSync(new URL(path, mediaDir), dest);
        copyFileSync(new URL(record, mediaDir), join(out, 'media', record));
        generated['media/' + path] = sha(readFileSync(dest));
        generated['media/' + record] = sha(readFileSync(join(out, 'media', record)));
        copiedMedia.add(path);
      }
      return { id, file: '../../media/' + path, record: '../../media/' + record };
    });
  }

  function documentPage(title, prefix, body) {
    return `<!doctype html>
  <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file:; style-src 'self' file: 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
  <title>${escape(title)} · VisualAid</title><link rel="stylesheet" href="${prefix}notebook.css"></head><body>${body}</body></html>\n`;
  }
  const coverage = new Set();
  const index = [];
  for (const { slug, title, intro, entries } of notebooks) {
    if (!/^[a-z][a-z0-9-]+$/.test(slug) || index.some(item => item.slug === slug)) throw new Error('Invalid notebook ID: ' + slug);
    if (entries.length !== 8 || new Set(entries.map(e => e.example.level)).size !== 2) throw new Error('Expected eight visuals across both levels: ' + slug);
    const seals = {}, batches = {}, rasters = {}, sections = [], records = [];
    for (const { example, reading } of entries) {
      const { brief, proposal, evidence, level, writerPrompt } = example;
      const kind = proposal.kind;
      const id = `figure-${records.length + 1}-${kind}`;
      const dir = `${slug}/${id}`;
      const result = compile(brief, proposal, { evidence, assets: example.assets, capabilities });
      if (!result.ok || result.kind !== kind) throw new Error(dir + ': ' + JSON.stringify(result.diagnostics));
      const { seal, ...batch } = createSlot(slug + '-' + (records.length + 1), result, { advertisedCatalogs });
      coverage.add(kind);
      seals[id] = seal;
      batches[id] = batch;
      for (const { id: asset } of result.media) {
        const pixels = rasterSource(result, asset);
        if (rasters[asset] && rasters[asset] !== pixels) throw new Error('Conflicting raster: ' + asset);
        rasters[asset] = pixels;
      }
      save(dir + '/prompt.md', writerPrompt.trim() + '\n');
      json(dir + '/brief.json', brief);
      json(dir + '/proposal.json', proposal);
      json(dir + '/a2ui.json', batch);
      save(dir + '/alt.md', result.alt.map(markdown).join('\n\n') + '\n');
      const media = mediaRecords(example, result);
      if (evidence || media.length) json(dir + '/host-inputs.json', { evidence, media });
      const files = ['prompt.md', 'brief.json', 'proposal.json', 'a2ui.json', 'alt.md', ...(evidence || media.length ? ['host-inputs.json'] : [])];
      records.push({ id, kind, level, title: brief.title, seal, files });
      sections.push(`<section class="note"><p class="eyebrow">${escape(level)}</p><h2>${escape(brief.title)}</h2><p>${escape(reading)}</p>
  <div data-slot="${id}"></div><details class="reading-fallback" open><summary>Text reading</summary>${result.alt.map(renderBlock).join('')}</details>
  <details class="asset-files"><summary>Figure files</summary><ul>${files.map(f => `<li><a href="${id}/${f}">${f}</a></li>`).join('')}</ul></details></section>`);
    }
    const page = documentPage(title, '../', `<main class="notebook subject-book"><header class="masthead"><a href="../index.html">Subject notebooks</a><h1>${escape(title)}</h1><p class="lead">${escape(intro)}</p></header>
  ${sections.join('\n')}</main><script type="application/json" id="host-seals">${scriptJSON(seals)}</script>
  <script type="application/json" id="notebook-data">${scriptJSON({ batches, rasters })}</script><script src="../reader.js" defer></script>`);
    save(slug + '/index.html', page);
    index.push({ slug, title, intro, sha256: sha(page), figures: records });
  }
  const missingKinds = registeredKinds.map(k => k.id).filter(id => !coverage.has(id));
  save('index.html', documentPage('Subject notebooks', '', `<main class="notebook subject-book"><header class="masthead"><h1>Subject notebooks</h1></header>
  <ul class="notebook-index">${index.map(book => `<li><h2><a href="${book.slug}/index.html">${escape(book.title)}</a></h2><p>${escape(book.intro)}</p></li>`).join('')}</ul></main>`));
  json('manifest.json', { generator: 'visualaid-subject-notebooks', files: generated, ...manifest, catalog: catalog.catalogId, kindsUsed: [...coverage].sort(), missingKinds, notebooks: index });
  return { books: index.length, figures: index.reduce((n, b) => n + b.figures.length, 0), kinds: coverage.size };
}

// Publish the validated directory together. Only a previous generated tree or an empty
// output directory can be replaced. Preserve hand-edited or additional user files.
function checkDestination(path) {
  if (!existsSync(path)) return;
  if (!lstatSync(path).isDirectory()) throw new Error('Expected an output directory: ' + path);
  if (!readdirSync(path).length) return;
  const previous = JSON.parse(readFileSync(join(path, 'manifest.json'), 'utf8'));
  if (previous.generator !== 'visualaid-subject-notebooks' || !previous.files) throw new Error('Unrecognized output directory: ' + path);
  function check(dir, prefix) {
    for (const item of readdirSync(dir, {withFileTypes: true})) {
      const file = join(dir, item.name);
      const relative = prefix + item.name;
      if (item.isDirectory()) check(file, relative + '/');
      else if (!item.isFile() || (relative !== 'manifest.json' && previous.files[relative] !== sha(readFileSync(file)))) {
        throw new Error('Preserve the existing file before rebuilding: ' + file);
      }
    }
  }
  check(path, '');
}
mkdirSync(dirname(destination), {recursive: true});
const work = mkdtempSync(join(dirname(destination), '.' + basename(destination) + '-'));
const staged = join(work, 'next');
const backup = join(work, 'previous');
try {
  const result = await build(staged);
  const lock = destination + '.publish-lock';
  mkdirSync(lock);
  try {
    checkDestination(destination);
    if (existsSync(destination)) renameSync(destination, backup);
    try { renameSync(staged, destination); }
    catch (error) {
      if (existsSync(backup)) renameSync(backup, destination);
      throw error;
    }
    if (existsSync(backup)) rmSync(backup, {recursive: true});
  } finally { rmSync(lock, {recursive: true}); }
  console.log(`${result.books} notebooks, ${result.figures} figures, ${result.kinds}/${registeredKinds.length} catalog kinds. ${destination}`);
} finally {
  if (!existsSync(backup)) rmSync(work, {recursive: true});
}
