import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const screenshots = process.env.LANGUAGE_SCREENSHOTS;
const kinds = ['token-strip', 'equation-breakdown', 'worked-solution', 'code-trace', 'analogy-map', 'definition-card'];

test('language atlas reflows and works by keyboard without JavaScript', { skip: !playwright && 'Set PLAYWRIGHT_MODULE and generate the atlas first.' }, async t => {
  const atlas = await familyAtlas(t);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 680, height: 900 }, offline: true, javaScriptEnabled: false });
    const remote = [];
    page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
    await page.goto(atlas.href);
    // Playwright waits for document.fonts when capturing screenshots. Use a
    // separate page with scripting enabled for the screenshot review only.
    const camera = screenshots ? await browser.newPage({ offline: true }) : null;
    if (camera) {
      mkdirSync(screenshots, { recursive: true });
      await camera.goto(atlas.href);
      await camera.addStyleTag({ content: '#atlas { width: 100%; max-width: none; padding-inline: 0; } #language, #language .specimen { padding-inline: 0; }' });
    }
    const selector = kind => `#language .specimen > figure > [data-va-kind="${kind}"]`;
    const visual = kind => page.locator(selector(kind));
    const overflow = () => page.evaluate(() => [...document.querySelectorAll('#language .va-frame, #language .va-visual')]
      .filter(e => e.scrollWidth - e.clientWidth > 1).map(e => e.closest('figure').querySelector('.va-caption').textContent));
    for (const width of [680, 320]) {
      await page.setViewportSize({ width, height: 900 });
      if (camera) await camera.setViewportSize({ width, height: 900 });
      for (const kind of kinds) {
        assert.equal(await visual(kind).count(), 2, kind);
        if (camera) {
          const frames = await camera.locator(selector(kind)).locator('..').all();
          for (const [i, frame] of frames.entries()) {
            assert.equal((await frame.boundingBox()).width, width);
            await frame.screenshot({ path: join(screenshots, `${kind}-${i}-${width}.png`), timeout: 5000 });
          }
        }
      }
      assert.deepEqual(await overflow(), []);
      await page.locator('#language details').evaluateAll(ds => ds.forEach(d => { d.open = true; }));
      assert.deepEqual(await overflow(), []);
      await page.locator('#language details').evaluateAll(ds => ds.forEach(d => { d.open = false; }));
    }

    await page.keyboard.press('Tab');
    const checkFocus = async locator => assert.ok(await locator.evaluate(e => {
      const box = e.getBoundingClientRect(), style = getComputedStyle(e);
      return e.matches(':focus-visible') && parseFloat(style.outlineWidth) >= 2 && box.width >= 24 && box.height >= 24;
    }));
    for (const kind of kinds) {
      const note = visual(kind).last().locator('..').locator('.va-alt summary');
      await note.press('Enter');
      await checkFocus(note);
      assert.equal(await note.evaluate(e=>e.parentElement.open),true,kind);
      await note.press('Space');
      assert.equal(await note.evaluate(e=>e.parentElement.open),false,kind);
    }
    const why = visual('worked-solution').last().getByText('Why',{exact:true}).first();
    await why.press('Enter');
    assert.ok(await why.locator('..').locator('p').evaluate(p=>p.getBoundingClientRect().width>200));
    const tokenVisual = visual('token-strip').last();
    const token = tokenVisual.locator('.token-piece').first();
    assert.match(await token.textContent(), /r2.*0–2/s);
    assert.match(await tokenVisual.locator('.token-key').textContent(), /Identifier.*register name/s);
    assert.equal(await tokenVisual.getByText('Space',{exact:true}).count(),4);
    const equation = visual('equation-breakdown').last();
    assert.match(await equation.locator('.eq-key').textContent(), /Elapsed time/);
    assert.equal(await visual('code-trace').last().locator('.trace-head').isVisible(), false);
    await equation.locator('msqrt').evaluate(root => {
      const { width, height } = root.getBoundingClientRect();
      if (width < 5 || height < 15) throw new Error('Root sign collapsed');
    });

    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    for (const shape of [token.locator('path').first(), visual('analogy-map').last().locator('.analogy-wire path').first()]) {
      assert.ok(await shape.evaluate(e => {
        const mark = getComputedStyle(e);
        return mark.stroke === mark.color && mark.stroke !== getComputedStyle(e.closest('figure')).backgroundColor;
      }));
    }
    assert.deepEqual(await overflow(), []);
    assert.deepEqual(remote, []);
  } finally { await browser.close(); }
});
