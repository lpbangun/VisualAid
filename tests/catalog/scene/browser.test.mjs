import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const sceneKinds = ['schematic-scene', 'cross-section', 'exploded-view', 'plan-map', 'network-schematic'];
const sceneFrames = sceneKinds.map(id => `#scene .specimen > figure:has(> .va-visual[data-va-kind="${id}"])`).join(',');
test('all scene specimens fit at 680 and 320, with keyboard keys and forced-colour marks', { skip: !playwright && 'Build the atlas and set PLAYWRIGHT_MODULE to local Playwright.' }, async t => {
  const atlas = await familyAtlas(t);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  const screenshots = mkdtempSync(join(tmpdir(), 'va-scene-'));
  try {
    const page = await browser.newPage({ viewport: { width: 680, height: 800 }, offline: true, javaScriptEnabled: false });
    const remote = [];
    page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
    await page.goto(atlas.href);
    for (const width of [680, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const figures = page.locator(sceneFrames);
      assert.equal(await figures.count(), 10);
      for (const [i, figure] of (await figures.all()).entries()) {
        const kind = await figure.locator('.va-visual').getAttribute('data-va-kind');
        await figure.screenshot({ path: join(screenshots, `${width}-${kind}-${i % 2}.png`) });
        if (kind === 'exploded-view') {
          assert.ok(await figure.locator('.ev-copy > bdi').first().isVisible());
          assert.equal(await figure.locator('.ev-copy').count(), await figure.locator('.ev-terminal').count());
        } else {
          const part = figure.locator('.scene-key summary, .s2-notes summary').first();
          assert.ok(await part.evaluate(e => e.getBoundingClientRect().width >= 24 && e.getBoundingClientRect().height >= 24));
          await part.focus();
          assert.equal(await part.evaluate(e => getComputedStyle(e).outlineWidth), '2px');
          await page.keyboard.press('Enter');
          assert.equal(await part.evaluate(e => e.parentElement.open), true);
          await page.keyboard.press('Space');
          assert.equal(await part.evaluate(e => e.parentElement.open), false);
        }
        await figure.locator('.va-alt summary').focus();
        await page.keyboard.press('Enter');
        assert.equal(await figure.locator('.va-alt').evaluate(e => e.open), true);
        assert.ok(await figure.evaluate(e => e.scrollWidth <= e.clientWidth + 1));
        await page.keyboard.press('Enter');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    for (const f of await page.locator(sceneFrames).all()) {
      const terminal = f.locator('.ev-terminal').first();
      if (await terminal.count()) assert.ok(await terminal.evaluate(e => getComputedStyle(e).fill === getComputedStyle(e).color));
      else {
        const mark = f.locator('.scene-badge-edge, .s2-edge, .cut-bracket, .scene-bound').first();
        assert.ok(await mark.evaluate(e => getComputedStyle(e).stroke !== getComputedStyle(e).fill));
      }
    }
    assert.deepEqual(remote, []);
    console.log(`Scene screenshots: ${screenshots}`);
  } finally { await browser.close(); }
});
