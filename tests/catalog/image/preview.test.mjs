import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { assets, browserMountSource, catalog, kindStyles, registeredKinds, scriptJSON } from '../../../src/catalog/index.mjs';
import { escape } from '../../../src/catalog/drawing.mjs';
import { createImageCatalogHost } from '../../../src/catalog/lib/image/host.mjs';
import { exampleAdapters } from './example-adapters.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const out = process.env.VA_IMAGE_PREVIEW ?? join(tmpdir(), 'va-image-preview');

test('offline image preview: each example at 680 and 320, keyboard, no script and forced colours', { skip: !playwright && 'Use installed Playwright.' }, async () => {
  mkdirSync(out, { recursive: true });
  const file = pathToFileURL(join(out, 'index.html'));
  const mounts = [], articles = [];
  const capabilities = catalog.capabilities.map(c => c.id);
  const ids = new Set(catalog.kinds.filter(k => k.family === 'image').map(k => k.id));
  for (const mod of registeredKinds.filter(m => ids.has(m.id))) for (const e of mod.examples) {
    const host = createImageCatalogHost(e.brief, { capabilities, assets: e.assets });
    const result = await host.compile(e.proposal, e.imageFixture?.request, e.imageFixture && exampleAdapters(e));
    assert.equal(result.kind, mod.id, JSON.stringify(result.diagnostics));
    const id = `${mod.id}-${e.level}`;
    articles.push(`<article id="${id}"><header>${escape(`${mod.id} · ${e.level}`)}</header>${host.render(result)}<details><summary>Writer prompt</summary><p>${escape(e.writerPrompt)}</p></details></article>`);
    if (browserMountSource(mod.id)) mounts.push(`globalThis.unmounts.set(${scriptJSON(id)}, ${browserMountSource(mod.id)}(document.querySelector('#${id} .va-visual'),${scriptJSON(result.spec)}));`);
  }
  const css = ['tokens', 'frame'].map(name => readFileSync(new URL(assets[name]), 'utf8')).join('\n');
  writeFileSync(file, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Image family preview</title><style>
    ${css}${kindStyles()}
    body { margin: 0; font-family: system-ui; background: var(--va-paper-3); color: var(--va-ink); }
    article { margin: 1rem auto 2rem; max-width: 680px; }
    article header { font-weight: 650; padding: .3rem .75rem; }
    article > details { padding: .2rem .75rem; }
    </style><main>${articles.join('')}</main><script>globalThis.unmounts = new Map();${mounts.join('\n')}</script></html>`);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 680, height: 850 }, offline: true });
    const errors = [], remote = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (/^https?:/.test(r.url())) remote.push(r.url()); });
    await page.goto(file.href);
    async function checkReflow() {
      assert.deepEqual(await page.evaluate(() => ({ page: document.documentElement.scrollWidth - innerWidth,
        overflow: [...document.querySelectorAll('.va-frame')].filter(f => f.scrollWidth > f.clientWidth + 1).length,
        broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0).length })), { page: 0, overflow: 0, broken: 0 });
    }
    for (const width of [680, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await checkReflow();
      const figures = page.locator('article');
      assert.equal(await figures.count(), 20);
      for (const figure of await figures.all()) {
        const id = await figure.getAttribute('id');
        await figure.locator('.va-frame').screenshot({ path: join(out, `${id}-${width}.png`), animations: 'disabled' });
      }
    }
    const hotspot = page.locator('#hotspot-photo-advanced');
    const summaries = hotspot.locator('details[data-hotspot-note] summary');
    await summaries.first().focus();
    assert.equal(await summaries.first().evaluate(e => e.matches(':focus-visible') && e.getBoundingClientRect().height >= 24), true);
    await page.keyboard.press('Enter');
    assert.equal(await hotspot.locator('details[data-hotspot-note][open]').count(), 1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert.equal(await hotspot.locator('details[data-hotspot-note][open]').count(), 1);
    assert.equal(await summaries.nth(1).evaluate(e => e.parentElement.open), true);
    const label = hotspot.locator('svg:visible g[data-hotspot]').first();
    const part = await label.getAttribute('data-va-part');
    const corresponding = hotspot.locator(`[data-va-note][data-va-part="${part}"] summary`);
    if (await corresponding.evaluate(e => e.parentElement.open)) await corresponding.press('Enter');
    await label.click();
    assert.equal(await corresponding.evaluate(e => e.parentElement.open && document.activeElement === e), true);
    const outline = hotspot.locator(`svg:visible .va-img-mark[data-va-part="${part}"] .va-img-outline`);
    if (await outline.count()) {
      assert.equal(await outline.evaluate(e => getComputedStyle(e).visibility), 'visible');
      await corresponding.evaluate(e => e.blur());
      await page.mouse.move(0,0);
      assert.equal(await outline.evaluate(e => getComputedStyle(e).visibility), 'hidden');
    }
    assert.equal(await page.locator('#hotspot-photo-introductory details[data-hotspot-note][open]').count(), 0);
    const before = page.locator('#before-after-advanced');
    const slider = before.getByRole('slider', { name: 'Image divider' });
    await slider.press('End');
    assert.equal(await slider.evaluate(e => e.matches(':focus-visible')), true);
    assert.equal(await slider.getAttribute('aria-valuetext'), '100% Before cutoff, 0% After cutoff');
    await page.keyboard.press('Home');
    assert.equal(await slider.getAttribute('aria-valuetext'), '0% Before cutoff, 100% After cutoff');
    await page.evaluate(() => globalThis.unmounts.get('before-after-advanced')());
    assert.equal(await before.getByRole('slider').count(), 0);
    assert.equal(await before.locator('[data-img-strip]').isVisible(), true);
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    const grid = page.locator('#image-grid-advanced .va-img-gridlines path');
    assert.notEqual(await grid.first().evaluate(e => getComputedStyle(e).stroke), await grid.last().evaluate(e => getComputedStyle(e).stroke));
    await page.locator('.va-alt').evaluateAll(ds => ds.forEach(d => { d.open = true; }));
    await checkReflow();
    const noScript = await browser.newPage({ javaScriptEnabled: false, offline: true, viewport: { width: 320, height: 800 } });
    await noScript.goto(file.href);
    assert.equal(await noScript.locator('#before-after-advanced [data-img-strip]').isVisible(), true);
    const summary = noScript.locator('#hotspot-photo-advanced summary').first();
    await summary.focus();
    await noScript.keyboard.press('Enter');
    assert.equal(await summary.evaluate(e => e.parentElement.open), true);
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);
  } finally {
    await browser.close();
  }
});
