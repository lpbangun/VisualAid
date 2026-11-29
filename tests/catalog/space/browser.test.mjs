import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { familyAtlas } from '../image/atlas-fixture.mjs';

const modulePath = process.env.PLAYWRIGHT_MODULE;
test('offline space atlas at wide, notebook and mobile widths, with keyboard and forced colours', { skip: !modulePath && 'Point PLAYWRIGHT_MODULE at the installed local Playwright.' }, async t => {
  const atlas = await familyAtlas(t);
  const { chromium } = await import(pathToFileURL(modulePath).href);
  const browser = await chromium.launch();
  const shots = process.env.SPACE_SCREENSHOTS;
  if (shots) await mkdir(shots, { recursive: true });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 800, height: 950 } });
    const requests = [], errors = [];
    page.on('request', r => { if (!r.url().startsWith('file:')) requests.push(r.url()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(atlas.href);
    for (const width of [1200, 680, 320]) {
      await page.setViewportSize({ width, height: 950 });
      // Simulate the exact notebook-column width, excluding the atlas page gutters.
      await page.addStyleTag({ content: 'main { padding-inline: 0 }' });
      const frames = page.locator('#space .specimen > figure:has(> .va-visual:not([data-va-kind$="-3d"]))');
      assert.equal(await frames.count(), 18);
      for (const [index, frame] of (await frames.all()).entries()) {
        const kind = await frame.locator('.va-visual').getAttribute('data-va-kind');
        const svg = frame.locator('.space-svg:visible').first();
        const view = await svg.getAttribute('viewBox');
        assert.ok(view.startsWith(`0 0 ${{1200:960,680:560,320:288}[width]} `), `${kind} ${view}`);
        assert.equal(await frame.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, `${kind} ${width}`);
        const clipped = await svg.evaluate(el => [...el.querySelectorAll('text')].filter(t => {
          const b = t.getBoundingClientRect(), root = el.getBoundingClientRect();
          return b.left < root.left - 1 || b.right > root.right + 1 || b.top < root.top - 1 || b.bottom > root.bottom + 1;
        }).map(t => t.textContent));
        assert.deepEqual(clipped, [], `${kind} ${width} clipped text`);
        if (shots) await frame.screenshot({ path: join(shots, `${width}-${kind}-${index % 2}.png`) });
        await frame.getByText('Text alternative', { exact: true }).click();
        assert.equal(await frame.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, `${kind} ${width} text alternative`);
        await frame.getByText('Text alternative', { exact: true }).click();
      }
    }
    const plot = page.locator('#space [data-va-kind="function-plot"] .space-narrow').first();
    const slider = plot.getByRole('slider');
    await slider.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await slider.evaluate(e => e === document.activeElement), true);
    assert.equal(await slider.evaluate(e => getComputedStyle(e).outlineWidth), '2px');
    await slider.press('Home');
    assert.equal(await slider.getAttribute('aria-valuetext'), 'x = −3 · y = 5');
    await slider.press('End');
    assert.equal(await slider.getAttribute('aria-valuetext'), 'x = 3 · y = 5');
    const last = await plot.evaluate(panel => {
      const dot = panel.querySelector('[data-fn-tracing] circle');
      const hit = panel.querySelector('[data-fn-hit]');
      const [l,t,w,h] = ['x','y','width','height'].map(name => Number(hit.getAttribute(name)));
      return Math.hypot(+dot.getAttribute('cx') - (l+w), +dot.getAttribute('cy') - (t+h/12));
    });
    assert.ok(last < .25, `tracer differs by ${last} SVG units`);
    const hit = plot.locator('[data-fn-hit]');
    const box = await hit.boundingBox();
    await page.mouse.move(box.x + box.width/2, box.y + box.height/2);
    assert.equal(await slider.getAttribute('aria-valuetext'), 'x = 0 · y = −4');
    const advanced = page.locator('#space [data-va-kind="function-plot"] .space-narrow').last();
    const linear = advanced.getByRole('button', {name:'Linear comparison'});
    await linear.press('Enter');
    assert.equal(await linear.getAttribute('aria-pressed'),'true');
    assert.match(await advanced.locator('output').textContent(), /^x = [\d.]{1,5} · y = [\d.]{1,5}$/);
    await page.emulateMedia({ forcedColors: 'active' });
    const ring = page.locator('#space [data-va-kind="vector-field"] .space-narrow circle').first();
    assert.notEqual(await ring.evaluate(e => getComputedStyle(e).stroke), 'none');
    if (shots) await page.locator('#space [data-va-kind="embedding-plot"]').last().screenshot({ path: join(shots, 'forced-320-embedding-advanced.png') });
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  } finally { await browser.close(); }
});
