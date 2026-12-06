import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wireJSON } from '../../src/catalog/a2ui/wire.mjs';

const root = process.env.NOTEBOOK_OUTPUT ? pathToFileURL(resolve(process.env.NOTEBOOK_OUTPUT) + sep) : new URL('./subject-notebooks/', import.meta.url);
const read = url => readFile(url, 'utf8');
const load = async url => JSON.parse(await read(url));
const sha = text => createHash('sha256').update(text).digest('hex');
const manifest = await load(new URL('manifest.json', root));
assert.equal(manifest.notebooks.length, 8);
assert.equal(sha(await read(new URL('reader.js', root))), manifest.bundleSha256);
for (const [file, digest] of Object.entries(manifest.files)) {
  assert.equal(sha(await readFile(new URL(file, root))), digest, file);
}

for (const book of manifest.notebooks) {
  const dir = new URL(book.slug + '/', root);
  const html = await read(new URL('index.html', dir));
  assert.equal(sha(html), book.sha256);
  const embedded = id => JSON.parse(html.split('id="' + id + '">')[1].split('</script>')[0]);
  const { batches, rasters } = embedded('notebook-data');
  const seals = embedded('host-seals');
  assert.equal(book.figures.length, 8);
  assert.deepEqual(new Set(book.figures.map(f => f.level)), new Set(['introductory', 'advanced']));
  for (const figure of book.figures) {
    const asset = new URL(figure.id + '/', dir);
    for (const required of ['prompt.md', 'brief.json', 'proposal.json', 'a2ui.json', 'alt.md']) assert.ok(figure.files.includes(required), required);
    for (const file of figure.files) assert.ok((await read(new URL(file, asset))).trim());
    const brief = await load(new URL('brief.json', asset));
    const proposal = await load(new URL('proposal.json', asset));
    assert.equal(brief.task.id, proposal.task);
    assert.equal(proposal.kind, figure.kind);
    const batch = await load(new URL('a2ui.json', asset));
    assert.equal(sha(wireJSON(batch)), figure.seal);
    assert.equal(seals[figure.id], figure.seal);
    assert.deepEqual(batches[figure.id], batch);
    for (const media of figure.files.includes('host-inputs.json') ? (await load(new URL('host-inputs.json', asset))).media : []) {
      const record = await load(new URL(media.record, asset));
      assert.equal(sha(await readFile(new URL(media.file, asset))), record.sha256);
      assert.equal(sha(Buffer.from(rasters[media.id].split(',')[1], 'base64')), record.sha256);
    }
  }
}
console.log('Verified notebook pages, wire seals, figure files and admitted image bytes.');
if (!process.argv.includes('--browser')) process.exit(0);

const lib = process.env.PLAYWRIGHT_MODULE;
if (!lib) throw new Error('Set PLAYWRIGHT_MODULE to the installed Playwright index.mjs.');
const { chromium } = await import(pathToFileURL(resolve(lib)));
const browser = await chromium.launch();
try {
  for (const [scheme, width] of [['file', 1200], ['http', 390]]) {
    const context = await browser.newContext({ viewport: { width, height: 870 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    // Fulfil a non-localhost HTTP origin from disk to exercise plain HTTP without a network connection.
    const base = scheme === 'file' ? root.href : 'http://notebooks.invalid/';
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.protocol === 'file:' && scheme === 'file' && url.href.startsWith(root.href)) return route.continue();
      if (scheme === 'http' && url.origin + '/' === base) {
        const path = resolve(fileURLToPath(root), '.' + decodeURIComponent(url.pathname));
        if (path.startsWith(resolve(fileURLToPath(root)) + sep)) {
          const ext = path.split('.').pop();
          return route.fulfill({ body: await readFile(path), contentType: { html: 'text/html', js: 'text/javascript', css: 'text/css' }[ext] });
        }
      }
      errors.push('Unexpected request: ' + url.href);
      await route.abort();
    });
    await page.goto(base + 'index.html');
    assert.equal(await page.locator('.notebook-index a').count(), 8);
    for (const book of manifest.notebooks) {
      await page.getByRole('link', { name: book.title, exact: true }).click();
      try {
        await page.waitForFunction(() => document.querySelectorAll('[data-slot] a2ui-surface .va-frame').length === 8, { }, { timeout: 15000 });
      } catch (error) {
        throw new Error(book.slug + ': ' + (errors.join('\n') || error.message));
      }
      if (scheme === 'http') assert.equal(await page.evaluate(() => window.isSecureContext), false);
      assert.deepEqual(await page.locator('[data-slot] .va-visual').evaluateAll(nodes => nodes.map(n => n.dataset.vaKind)), book.figures.map(f => f.kind));
      assert.equal(await page.locator('[data-slot][data-failed]').count(), 0);
      if (book.slug === 'how-a-language-model-reads') {
        const tokens = page.locator('[data-slot] .va-visual[data-va-kind="token-strip"]');
        const inspector = tokens.locator('[data-va-inspection][tabindex="0"]');
        await inspector.focus();
        await inspector.press('Home');
        const first = await tokens.locator('.va-inspect-readout').innerText();
        await inspector.press('End');
        assert.notEqual(await tokens.locator('.va-inspect-readout').innerText(), first);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), book.slug + ' overflows');
      assert.deepEqual(errors, [], book.slug);
      await page.getByRole('link', { name: 'Subject notebooks', exact: true }).click();
    }
    await context.close();
    console.log(`Mounted 64 live figures over ${scheme} at ${width}px.`);
  }
  const fallback = await browser.newContext({ javaScriptEnabled: false, offline: true });
  const page = await fallback.newPage();
  await page.goto(new URL('how-a-language-model-reads/index.html', root).href);
  assert.equal(await page.locator('.reading-fallback:visible').count(), 8);
  assert.ok(await page.locator('.reading-fallback').first().innerText());
  await fallback.close();
  console.log('Verified keyboard inspection and the eight script-free readings in the computing notebook.');
} finally {
  await browser.close();
}
