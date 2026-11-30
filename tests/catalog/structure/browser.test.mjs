import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aim, available, openAtlas } from '../process/diagram-browser.mjs';

test('structure labels and their alternatives remain readable at 320px', {skip: !available}, async () => {
  const {browser,page}=await openAtlas(320,{javaScriptEnabled:false});
  try {
    const frames=page.locator('#structure figure.va-frame');
    assert.equal(await frames.count(),22);
    for(const frame of await frames.all()) {
      await frame.locator('summary').click();
      assert.ok(await frame.evaluate(el=>el.scrollWidth <= el.clientWidth+1),await frame.locator('figcaption').innerText());
      await frame.locator('summary').click();
    }
    assert.equal(await page.locator('[data-va-kind="cell-grid"] .st-grid-drawing circle').count(),144);
    const lookup=page.locator('[data-va-kind="lookup"]').last();
    assert.match(await lookup.innerText(),/1\.03125 µmol\/L/);
  } finally { await browser.close(); }
});

test('forced colours keep contours, cells and the exact inspection ring visible', {skip: !available}, async () => {
  const {browser,page}=await openAtlas(390,{forcedColors:'active'});
  try {
    const outline=page.locator('[data-va-kind="set-diagram"] .st-ring').first();
    assert.equal(await outline.evaluate(e=>getComputedStyle(e).stroke),await outline.evaluate(e=>getComputedStyle(e).color));
    const grid=page.locator('[data-va-kind="cell-grid"]').last();
    const lit=grid.locator('.st-grid-drawing circle.st-on').first(), unlit=grid.locator('.st-grid-drawing circle:not(.st-on)').first();
    assert.notEqual(await lit.getAttribute('r'),await unlit.getAttribute('r'));
    assert.notEqual(await lit.evaluate(e=>getComputedStyle(e).fill),await unlit.evaluate(e=>getComputedStyle(e).fill));
    await aim(page,lit);
    const ring=grid.locator('.va-inspect-ring');
    const padding=await ring.evaluate((e,r)=> (Number(e.getAttribute('r'))-Number(r))*Math.hypot(e.getScreenCTM().a,e.getScreenCTM().b),await lit.getAttribute('r'));
    assert.ok(padding>=3 && padding<=4,`circle ring clearance: ${padding}px`);
    assert.equal(await ring.evaluate(e=>getComputedStyle(e).stroke),await ring.evaluate(e=>getComputedStyle(e).color));
  } finally { await browser.close(); }
});
