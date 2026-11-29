import assert from 'node:assert/strict';
import { test } from 'node:test';
import { available, openAtlas } from './diagram-browser.mjs';

test('process cards preserve text and fit at 320px without JavaScript', {skip: !available}, async () => {
  const {browser,page}=await openAtlas(320,{javaScriptEnabled:false});
  try {
    const figures=page.locator('#process .va-frame');
    assert.equal(await figures.count(),20);
    for(const fig of await figures.all()) {
      const disclosure=fig.locator('.va-alt');
      await disclosure.locator('summary').click();
      assert.ok((await disclosure.innerText()).length>40);
      assert.ok(await fig.evaluate(el=>el.scrollWidth <= el.clientWidth+1));
      await disclosure.locator('summary').click();
    }
    assert.equal(await page.locator('[data-scene-static] > li:visible').count(),7);
    assert.equal(await page.locator('[data-strip-frame]:visible').count(),7);
    assert.equal(await page.locator('[data-va-inspection][tabindex]').count(),0);
  } finally { await browser.close(); }
});

test('touching a branch pins the same part until tapping outside', {skip: !available}, async () => {
  const {browser,page}=await openAtlas(390,{hasTouch:true});
  try {
    const branch=page.locator('[data-va-kind="routing"]').first().locator('.branch-route').nth(1);
    await branch.evaluate(el=>el.scrollIntoView({block:'center'}));
    const point=await branch.evaluate(el=>{
      const {x,y}=JSON.parse(el.dataset.vaDatum), p=new DOMPoint(x,y).matrixTransform(el.ownerSVGElement.getScreenCTM());
      return [p.x,p.y];
    });
    const host=page.locator('[data-va-kind="routing"] [data-va-inspection]').first();
    await page.touchscreen.tap(...point);
    assert.notEqual(await host.getAttribute('data-va-pinned'),null);
    assert.notEqual(await branch.getAttribute('data-va-focused'),null);
    await page.touchscreen.tap(2,2);
    assert.equal(await host.getAttribute('data-va-pinned'),null);
    assert.equal(await branch.getAttribute('data-va-focused'),null);
  } finally { await browser.close(); }
});
