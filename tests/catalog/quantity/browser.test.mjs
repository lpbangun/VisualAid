import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const shotDir = process.env.QUANTITY_SCREENSHOTS;

test('quantity atlas fits narrow and wide notebooks and exposes details without JavaScript', { skip: !playwright && 'Set PLAYWRIGHT_MODULE to existing Playwright.' }, async t => {
  const atlas = await familyAtlas(t);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  if (shotDir) mkdirSync(shotDir, { recursive: true });
  try {
    for (const width of [680, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, javaScriptEnabled: false, offline: true });
      await page.goto(atlas.href);
      const figures = page.locator('#quantity .va-frame');
      assert.equal(await figures.count(), 34);
      if (shotDir) for (let i = 0; i < 34; i++) {
        const frame = figures.nth(i);
        const kind = await frame.locator('.va-visual').getAttribute('data-va-kind');
        await frame.screenshot({ path: join(shotDir, `${width}-${kind}-${i % 2}.png`) });
      }
      assert.equal(await page.locator('#quantity .q-wide > .q-chart:visible').count() > 0, width === 680);
      const groups = page.locator('#quantity .specimen > figure > [data-va-kind="grouped-bar"]').last();
      const chart = groups.locator('.q-chart:visible');
      const bars = await chart.locator('.q-bar').evaluateAll(nodes => nodes.slice(0, 4).map(n => { const b = n.getBBox(); return { x:b.x, y:b.y, bottom:b.y+b.height }; }));
      const sideBySide = bars.every((b, i) => i === 0 || b.x > bars[i - 1].x);
      if (sideBySide) assert.ok(bars.every(b => Math.abs(b.bottom - bars[0].bottom) < 0.001));
      else assert.ok(bars.every((b,i) => Math.abs(b.x - bars[0].x) < .001 && (!i || b.y>bars[i-1].y)));
      assert.equal(await chart.locator('.q-value').count(), await chart.locator('.q-bar').count());
      const goal = chart.locator('.q-target').first();
      await chart.focus().catch(() => {});
      await goal.focus();
      assert.ok(await goal.locator('.q-tip').isVisible());
      assert.match(await goal.locator('.q-tip').textContent(), /Central · 2021: 71%/);
      assert.ok(await goal.locator('.q-hit').evaluate(hit => {
        const rect = hit.getBoundingClientRect();
        return rect.width >= 24 && rect.height >= 24 && getComputedStyle(hit).stroke !== 'none';
      }));
      await page.keyboard.press('Tab');
      assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /Harbor/);
      const threshold = page.locator('[data-va-kind="threshold-bars"] .q-chart:visible').last();
      const overlapsCutoff = await threshold.evaluate(svg => {
        const x = svg.querySelector('.q-limit').getBoundingClientRect().left;
        return [...svg.querySelectorAll('.q-value')].map(el => [el.textContent,el.getBoundingClientRect()])
          .filter(([,box]) => box.left < x && box.right > x).map(([s]) => s);
      });
      assert.deepEqual(overlapsCutoff,[]);
      const table = page.locator('[data-va-kind="value-table"] .q-sheet .va-table').last();
      const aligned = await table.evaluate(el => {
        const cells=[...el.tBodies[0].rows].map(row=>row.cells[1]);
        return cells.every(cell=>cell.classList.contains('q-decimal') && !cell.textContent.includes('µS/cm')) &&
          [...el.tHead.querySelectorAll('th')].filter(h=>h.textContent.includes('µS/cm')).length===1;
      });
      assert.ok(aligned);
      const inspect = page.locator('details.q-heat-inspect').first();
      await inspect.locator('summary').focus();
      await page.keyboard.press('Enter');
      assert.equal(await inspect.evaluate(el => el.open), true);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role')), 'region');
      for (const summary of await page.locator('#quantity .va-alt > summary').all()) await summary.click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const denseHeat = page.locator('[data-va-kind="heatmap"] .q-chart:visible').last();
      assert.equal(await denseHeat.locator('.q-heat-dot:visible').count(),0);
      await page.emulateMedia({ forcedColors: 'active' });
      assert.notEqual(await chart.locator('.q-bar').first().evaluate(n => getComputedStyle(n).stroke), 'none');
      const dots = page.locator('[data-va-kind="heatmap"] .q-chart:visible').last().locator('.q-heat-dot');
      assert.ok(await dots.evaluateAll(nodes => new Set(nodes.map(n => n.r.baseVal.value)).size >= 4));
      assert.notEqual(await dots.first().evaluate(n => getComputedStyle(n).fill), 'none');
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
