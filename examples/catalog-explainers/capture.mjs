// Offline visual proof. Pass an output directory for an uncommitted review pass.
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`));
const out = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../catalog-atlas/screenshots/explainers/', import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const slugs = ['how-a-language-model-reads', 'slopes-and-surfaces', 'reactions-and-rates'];
try {
  for (const width of [1200, 390]) for (const slug of slugs) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 2500 : 1800 }, deviceScaleFactor: 2 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.context().setOffline(true);
    await page.goto(new URL(`${slug}/index.html`, import.meta.url).href);
    await page.locator('#gx-app[data-ready]').waitFor();
    // Give the tall capture viewport room to align the last step below the rail.
    // Extra space is beyond the source footer and outside every capture.
    await page.locator('#gx-app .gx-sources').evaluate(el => {el.style.paddingBottom = `${window.innerHeight}px`;});
    const scopes = page.locator('#gx-app .gx-step');
    const act = (stage, key) => page.locator(`[data-stage=${stage}] [data-action="${key}"]`).press('Enter');
    for (let i = 0; i < await scopes.count(); i++) {
      if (slug === slugs[0] && i === 3) await act('attention', 'head:3');
      if (slug === slugs[0] && i === 5) { for (let j = 0; j < 3; j++) await act('sampling', 'draw'); }
      if (slug === slugs[0] && i === 6) await act('replay', 'prev');
      if (slug === slugs[1] && i === 3) await act('surface', 'right');
      if (slug === slugs[1] && i === 5) {
        const rate = scopes.nth(i).locator('[data-input=rate]');
        await rate.press('End'); await rate.press('ArrowLeft'); await rate.press('ArrowLeft');
        for (let j = 0; j < 4; j++) await act('descent', 'step');
      }
      if (slug === slugs[1] && i === 6) await act('twin-descent', 'right');
      if (slug === slugs[2] && (i === 1 || i === 2 || i === 6)) {
        if (i === 1) await scopes.nth(i).locator('[data-input=temperature]').press('End');
        if (i === 6) await scopes.nth(i).locator('[data-input=catalyst]').press('End');
        for (let j = 0; j < (i === 6 ? 5 : 3); j++) await act(i === 1 ? 'particles' : i === 2 ? 'collisions' : 'trial', 'advance');
      }
      if (slug === slugs[2] && i === 3) await scopes.nth(i).locator('[data-input=catalyst]').press('End');
      await page.locator('.gx-index a').nth(i).click();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.waitForTimeout(370);
      if (Number(await page.locator('[aria-current=step]').textContent()) !== i+1) throw new Error(`Wrong step in capture ${slug} ${width} ${i+1}`);
      const scope = scopes.nth(i);
      const figure = await scope.locator('.gx-figure-column').boundingBox();
      const copy = await scope.locator('.gx-copy').boundingBox();
      const height = Math.ceil(Math.max(figure.y + figure.height, copy.y + copy.height) + 20);
      if (height > page.viewportSize().height) throw new Error(`Capture clipped: ${slug} ${width} step ${i + 1}`);
      await page.screenshot({ path: `${out}/${slug}-${width}-${i + 1}.png`, clip: { x: 0, y: 0, width, height }, animations: 'disabled' });
    }
    if (errors.length) throw new Error(errors.join('\n'));
    await page.close();
  }
} finally { await browser.close(); }
