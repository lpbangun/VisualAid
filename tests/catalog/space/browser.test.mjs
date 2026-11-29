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
        const svg = frame.locator('.pa-plot:visible').first();
        const view = await svg.getAttribute('viewBox');
        assert.ok(view.startsWith(`0 0 ${{1200:760,680:540,320:304}[width]} `), `${kind} ${view}`);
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
    const host=page.locator('#space [data-va-kind="function-plot"] [data-va-inspection]').first();
    await host.focus();
    const bounds=await host.boundingBox();
    await host.press('End');
    assert.match(await host.locator('.va-inspect-tip').textContent(),/Quadratic/);
    await host.press('Shift+ArrowRight');
    const tracer=host.locator('.pa-plot:visible .va-inspect-ring');
    const distance=await tracer.evaluate(dot=>{
      const svg=dot.ownerSVGElement, path=svg.querySelector('[data-va-trace]');
      const a=new DOMPoint(+dot.getAttribute('cx'),+dot.getAttribute('cy')).matrixTransform(svg.getScreenCTM());
      const m=svg.getScreenCTM(), total=path.getTotalLength();
      let best=Infinity;
      for(let i=0;i<=total*10;i++){
        const p=path.getPointAtLength(i/10).matrixTransform(m);
        best=Math.min(best,Math.hypot(p.x-a.x,p.y-a.y));
      }
      return best;
    });
    assert.ok(distance<.25,`tracer differs by ${distance} CSS px`);
    await host.press('Enter');
    assert.ok(await host.getAttribute('data-va-pinned')!==null);
    await host.press('Escape');
    assert.equal(await host.locator('.va-inspect-ring').count(),0);
    assert.deepEqual(await host.boundingBox(),bounds);
    await page.emulateMedia({ forcedColors: 'active' });
    const ring = page.locator('#space [data-va-kind="vector-field"] .pa-narrow circle').first();
    assert.notEqual(await ring.evaluate(e => getComputedStyle(e).stroke), 'none');
    if (shots) await page.locator('#space [data-va-kind="embedding-plot"]').last().screenshot({ path: join(shots, 'forced-320-embedding-advanced.png') });
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  } finally { await browser.close(); }
});
