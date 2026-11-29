import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const playwright = process.env.PLAYWRIGHT_MODULE;
const screenshots = process.env.STRUCTURE_SCREENSHOTS;
const atlas = new URL('../../../examples/catalog-atlas/index.html', import.meta.url);
const kinds = ['concept-graph', 'tree', 'block-diagram', 'set-diagram', 'cell-grid', 'split-diagram', 'lookup', 'relation-list'];

test('Structure atlas at notebook and phone widths with keyboard, forced colours and no JS', { skip: !playwright && 'Set PLAYWRIGHT_MODULE to a local Playwright.' }, async () => {
  execFileSync(process.execPath, ['examples/catalog-atlas/build.mjs']);
  if (screenshots) mkdirSync(screenshots, { recursive: true });
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    for (const width of [680, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 800 }, offline: true });
      const remote = [];
      page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
      await page.goto(atlas.href);
      // Use the full viewport as a notebook column, not the atlas navigation gutters.
      await page.addStyleTag({ content: 'main { padding: 0; }' });
      const assertNoOverflow = locator => locator.evaluateAll(elements => elements.map(e => ({
        label: e.querySelector('.va-caption')?.textContent, overflow: e.scrollWidth - e.clientWidth,
      })).filter(e => e.overflow > 1)).then(errors => assert.deepEqual(errors, []));
      for (const kind of kinds) {
        const frames = page.locator(`figure:has([data-va-kind="${kind}"])`);
        assert.equal(await frames.count(), 2, kind);
        assert.equal(Math.round((await frames.first().boundingBox()).width), width);
        await assertNoOverflow(frames);
        if (screenshots) for (const [index, frame] of (await frames.all()).entries()) {
          await frame.screenshot({ path: join(screenshots, `${kind}-${width}-${index + 1}.png`) });
        }
      }
      const grid = page.locator('[data-va-kind="cell-grid"]').last();
      assert.equal(await grid.locator('.st-grid-drawing circle').count(), 144);
      const readout = grid.getByText('Row readout', { exact: true });
      await readout.focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /^Row 1: Lit: None/);
      const row = grid.locator('.st-observation').first();
      assert.ok(await row.locator('.st-note').isVisible());
      assert.equal(await row.evaluate(e => getComputedStyle(e).outlineWidth), '2px');
      const bounds = await row.boundingBox();
      assert.ok(bounds.width >= 24 && bounds.height >= 24);
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Space');
      assert.equal(await row.isVisible(), false);
      const detail = page.locator('[data-va-kind="lookup"]').first().locator('.st-observation[tabindex]').first();
      await detail.hover();
      assert.ok(await detail.locator('.st-note').isVisible());
      const frames = page.locator('#structure figure.va-frame');
      for (const disclosure of await frames.locator('.va-alt summary').all()) {
        await disclosure.focus();
        await page.keyboard.press('Enter');
      }
      await assertNoOverflow(frames);
      await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
      const outline = page.locator('[data-va-kind="set-diagram"] .st-ring').first();
      assert.equal(await outline.evaluate(e => getComputedStyle(e).stroke), await outline.evaluate(e => getComputedStyle(e).color));
      const lit = grid.locator('.st-grid-drawing circle.st-on').first(), unlit = grid.locator('.st-grid-drawing circle:not(.st-on)').first();
      assert.notEqual(await lit.evaluate(e => getComputedStyle(e).fill), await unlit.evaluate(e => getComputedStyle(e).fill));
      assert.notEqual(await lit.getAttribute('r'), await unlit.getAttribute('r'));
      assert.ok(await page.locator('[data-va-kind="lookup"] .st-match-mark').first().isVisible());
      await assertNoOverflow(frames);
      assert.deepEqual(remote, []);
      await page.close();
    }
    const noScript = await browser.newPage({ viewport: { width: 320, height: 800 }, offline: true, javaScriptEnabled: false });
    await noScript.goto(atlas.href);
    assert.equal(await noScript.locator('[data-va-kind="cell-grid"]').last().locator('.st-grid-drawing circle').count(), 144);
    const alternative = noScript.locator('figure:has([data-va-kind="lookup"]) .va-alt').last();
    await alternative.locator('summary').click();
    assert.match(await alternative.innerText(), /1\.03125 µmol\/L/);
  } finally { await browser.close(); }
});
