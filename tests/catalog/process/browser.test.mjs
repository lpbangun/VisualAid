import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { browserMountSource } from '@visualaid/core/catalog';
import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const screenshots = process.env.VA_PROCESS_SCREENSHOTS;

const kinds = ['pipeline', 'cycle', 'timeline', 'sequence-strip', 'staged-scene', 'state-machine', 'exchange', 'routing'];

test('process atlas: responsive SVG, native controls, static content and forced colours', { skip: !playwright && 'Set PLAYWRIGHT_MODULE and build the offline atlas first.' }, async t => {
  const atlas = await familyAtlas(t);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  if (screenshots) mkdirSync(screenshots, { recursive: true });
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' });
    const errors = [], remote = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (/^https?:/.test(r.url())) remote.push(r.url()); });
    await page.goto(atlas.href);
    // Match an exact-width notebook column, without the outer atlas margins.
    await page.addStyleTag({ content: 'main { padding-inline: 0; }' });
    for (const width of [1200, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const kind of kinds) {
        const examples = page.locator(`#process .specimen > figure:has(> .va-visual[data-va-kind="${kind}"])`);
        assert.equal(await examples.count(), 2);
        for (const [i, frame] of (await examples.all()).entries()) {
          assert.equal(Math.round((await frame.boundingBox()).width), Math.min(width, 1152));
          if (['pipeline', 'state-machine'].includes(kind)) {
            assert.equal(await frame.locator('.dg-sheet:visible').count(), 1);
            assert.equal(await frame.locator('.dg-compact').isVisible(), width !== 1200);
            assert.ok(await frame.locator('.dg-sheet:visible .dg-wire').count());
          } else assert.ok(await frame.locator('svg.p-figure').first().isVisible());
          const detail = frame.locator('.p-key-item:has(.p-detail)').first();
          if (await detail.count()) {
            await detail.focus();
            assert.equal(await detail.evaluate(el => el.matches(':focus-visible')), true);
            assert.equal(await detail.locator('.p-detail').isVisible(), true);
            await detail.evaluate(el => el.blur());
          }
          if (kind === 'routing') {
            const option = frame.locator('[data-route-preview="2"]');
            await option.focus();
            assert.ok(await frame.locator('[data-route-note="2"]').isVisible());
            await option.evaluate(el => el.blur());
          }
          if (screenshots) await frame.screenshot({ path: join(screenshots, `${kind}-${i}-${width}.png`) });
          await frame.locator('.va-alt').evaluate(el => { el.open = true; });
          assert.equal(await frame.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, `${kind}/${width} overflow`);
          await frame.locator('.va-alt').evaluate(el => { el.open = false; });
        }
      }
    }
    for (const [kind, prefix] of [['staged-scene', 'scene'], ['sequence-strip', 'strip']]) {
      const root = page.locator(`[data-va-kind="${kind}"]`).first(), control = root.getByRole('radio').first();
      const other = page.locator(`[data-va-kind="${kind}"]`).nth(1).locator('input:checked');
      await control.focus();
      assert.equal(await control.evaluate(el => getComputedStyle(el.parentElement).outlineWidth), '2px');
      assert.ok((await control.boundingBox()).height >= 24);
      await page.keyboard.press('ArrowDown');
      assert.equal(await root.locator('input:checked').inputValue(), '1');
      assert.equal(await other.inputValue(), '0');
      if (prefix === 'scene') {
        assert.deepEqual(await root.locator('g.p-active').evaluateAll(el => el.map(g => g.dataset.scenePart)), ['lock']);
        assert.match(await root.locator('[data-scene-note]').innerText(), /lower gate closes/);
        assert.equal(await root.locator('svg.p-figure').count(), 1);
      } else {
        assert.equal(await root.locator('[data-strip-frame]:visible').count(), 1);
        assert.match(await root.locator('[data-strip-frame]:visible').innerText(), /Items 2–4/);
      }
      // Exercise the serialized mount's lifetime in isolation from the atlas listeners.
      const restored = await root.evaluate((element, { kind, mountSource }) => {
        const { spec } = JSON.parse(document.querySelector('#va-atlas-specs').textContent).find(e => e.kind === kind);
        const clone = element.cloneNode(true), mount = (0, eval)(mountSource);
        const unmount = mount(clone, spec);
        unmount();
        return { hidden: clone.querySelector('form').hidden, visible: clone.querySelectorAll('[data-strip-frame]:not([hidden]), [data-scene-static]:not([hidden])').length,
          expected: kind === 'staged-scene' ? 1 : spec.frames.length };
      }, { kind, mountSource: browserMountSource(kind) });
      assert.equal(restored.hidden, true);
      assert.equal(restored.visible, restored.expected);
    }
    const machine = page.locator('[data-va-kind="state-machine"]').first();
    await machine.getByRole('button', { name: 'Follow transition' }).press('Enter');
    assert.match(await machine.locator('[data-sm-status]').innerText(), /Current state: On loan/);
    assert.equal(await machine.locator('.dg-sheet:visible .dg-current .dg-copy > bdi').textContent(), 'On loan');
    const timeline = page.locator('[data-va-kind="timeline"]').last();
    const wind = timeline.getByRole('button', { name: /Wind shifts/ });
    await wind.press('Space');
    assert.equal(await wind.getAttribute('aria-pressed'), 'true');
    assert.match(await timeline.locator('[data-tm-detail]').innerText(), /direction abruptly/);
    assert.equal(await timeline.locator('[data-tm-plot="3"]').evaluate(g => g.classList.contains('tm-active')), true);
    const list = page.locator('[data-va-kind="ordered-list"]').first();
    await list.getByRole('button',{name:'Next',exact:true}).press('Enter');
    assert.equal(await list.locator('[aria-current="step"] h3').innerText(),'Scan');
    await list.getByRole('button',{name:'Previous',exact:true}).press('Space');
    assert.equal(await list.locator('[aria-current="step"] h3').innerText(),'Choose');
    const attention = page.locator('[data-va-kind="block-diagram"]').last();
    for (const width of [390, 1200]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await attention.locator('.dg-sheet:visible .dg-trunk').count(), 1);
      assert.equal(await attention.locator('.dg-sheet:visible .dg-edge-label').filter({ hasText: 'X · 16 × 512' }).count(), 1);
      assert.equal(await attention.locator('.dg-sheet:visible .dg-block').count(), 7);
    }
    await page.emulateMedia({ forcedColors: 'active' });
    for (const selector of ['[data-va-kind="routing"] .p-quiet', '.p-active .p-part', '[data-strip-frame]:visible .p-window']) {
      const mark = page.locator(selector).first();
      assert.ok(await mark.evaluate(el => {
        const s = getComputedStyle(el);
        return s.stroke !== 'none' && s.stroke !== getComputedStyle(el.closest('figure')).backgroundColor && s.strokeDasharray !== 'none';
      }), selector);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);

    const noJs = await browser.newPage({ javaScriptEnabled: false, offline: true });
    await noJs.goto(atlas.href);
    const scene = noJs.locator('[data-va-kind="staged-scene"]').first(), strip = noJs.locator('[data-va-kind="sequence-strip"]').first();
    assert.equal(await scene.locator('form').isVisible(), false);
    assert.equal(await scene.locator('[data-scene-static] > li:visible').count(), 3);
    assert.equal(await strip.locator('[data-strip-frame]:visible').count(), 3);
  } finally { await browser.close(); }
});
