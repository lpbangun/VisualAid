import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);
test('offline catalog atlas reflows, mounts by keyboard and preserves forced-colour marks', { skip: !playwright && 'Set PLAYWRIGHT_MODULE to an existing local Playwright.' }, async () => {
  execFileSync(process.execPath, ['examples/catalog-atlas/build.mjs']);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 800 }, offline: true });
    const errors = [], remote = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
    await page.goto(atlas.href);
    assert.equal(await page.locator('section.family').count(), 8);
    assert.equal(await page.locator('.swatch').count(), 8);
    assert.equal(await page.getByRole('navigation', { name: 'Table of contents' }).locator('a[href^="#kind-"]').count(), 80);
    assert.equal(await page.locator('section.kind').count(), 80);
    assert.equal(await page.locator('.specimen .prompt').count(), await page.locator('.specimen').count());
    await page.locator('.va-alt').evaluateAll(details => details.forEach(d => { d.open = true; }));
    const overflow = () => page.evaluate(() => ({
      document: document.documentElement.scrollWidth - innerWidth,
      frames: [...document.querySelectorAll('.va-frame')].filter(e => e.scrollWidth - e.clientWidth > 1).map(e => e.querySelector('.va-caption').textContent),
    }));
    assert.deepEqual(await overflow(), { document: 0, frames: [] });

    const roots = page.locator('[data-va-kind="view-toggle"]');
    const visual = roots.first();
    const button = visual.getByRole('button', { name: 'Dot view' });
    const other = roots.nth(1).getByRole('button', { name: 'Dot view' });
    await button.focus();
    assert.equal(await button.evaluate(e => e.matches(':focus-visible')), true);
    assert.equal(await button.evaluate(e => getComputedStyle(e).outlineWidth), '2px');
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
    assert.equal(await visual.getByRole('heading', { name: 'Dots' }).count(), 0);
    await page.keyboard.press('Enter');
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await other.getAttribute('aria-pressed'), 'false');
    assert.equal(await visual.getByRole('heading', { name: 'Dots' }).isVisible(), true);
    await page.keyboard.press('Tab');
    assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /Park.*550 m/);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
    const disclosure = visual.locator('xpath=..').locator('.va-alt summary');
    await disclosure.focus();
    await page.keyboard.press('Space');
    assert.equal(await disclosure.evaluate(e => e.parentElement.open), false);
    await page.keyboard.press('Enter');
    assert.equal(await disclosure.evaluate(e => e.parentElement.open), true);
    assert.match(await disclosure.evaluate(e => e.parentElement.textContent), /550 m/);

    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    const observation = page.locator('.va-observation').first();
    assert.ok(await observation.locator('.va-bar').evaluate(e => {
      const mark = getComputedStyle(e);
      return mark.borderLeftStyle === 'solid' && Number.parseFloat(mark.borderLeftWidth) >= 1 && mark.borderLeftColor !== getComputedStyle(e.closest('figure')).backgroundColor;
    }));
    assert.equal(await observation.locator('.va-marker').evaluate(e => getComputedStyle(e).fill === getComputedStyle(e).color), true);
    assert.deepEqual(await overflow(), { document: 0, frames: [] });
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);

    const noScript = await browser.newPage({ javaScriptEnabled: false });
    await noScript.goto(atlas.href);
    const staticToggle = noScript.locator('[data-va-kind="view-toggle"]').first();
    assert.equal(await staticToggle.getByRole('heading', { name: 'Bars' }).isVisible(), true);
    assert.equal(await staticToggle.getByRole('heading', { name: 'Dots' }).isVisible(), true);
    assert.equal(await staticToggle.getByRole('button').count(), 0);
  } finally { await browser.close(); }
});
