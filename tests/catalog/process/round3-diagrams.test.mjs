import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aim, available, diagrams, openAtlas, partsSelector, textCollisions } from './diagram-browser.mjs';

for (const width of [1200,390]) test(`diagram parts, links and static labels at ${width}px`, {skip: !available, timeout:180_000}, async () => {
  const {browser,page,errors}=await openAtlas(width);
  try {
    const figures=await page.locator(diagrams).all(), issues=[];
    let marks=0;
    assert.equal(figures.length,42);
    for (const fig of figures) {
      const host=fig.locator('[data-va-inspection]'), kind=await fig.locator('.va-visual').getAttribute('data-va-kind'), name=`${kind}/${await fig.locator('figcaption').innerText()}`;
      await fig.evaluate(f=>f.scrollIntoView({block:'start'}));
      await page.mouse.move(0,0);
      const collisions=await textCollisions(fig);
      if(collisions.length)issues.push(`${name} overlapping text: ${JSON.stringify(collisions)}`);
      assert.equal(await host.count(),1,name);
      assert.equal(await host.getAttribute('tabindex'),'0',name);
      assert.equal(await host.locator('[tabindex="0"]:not(.p-strip-scroll)').count(),0,name);
      const parts=await host.locator(partsSelector).all();
      assert.ok(parts.length>1,name);
      marks+=parts.length;
      const size=()=>fig.evaluate(el=>[el.offsetWidth,el.offsetHeight,el.scrollWidth]);
      const original=await size();
      for (const mark of parts) {
        await aim(page,mark);
        const result=await mark.evaluate(mark=>{
          const h=mark.closest('[data-va-inspection]'), tip=h.querySelector('.va-inspect-tip');
          const status=h.querySelector('.va-inspect-status');
          const a=mark.getBoundingClientRect(), b=(tip.hidden?status:tip).getBoundingClientRect();
          return { key:JSON.parse(mark.dataset.vaDatum).key, focus:mark.hasAttribute('data-va-focused'), tip:!!status.textContent, clear:a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top };
        });
        if(!result.focus||!result.tip||!result.clear) issues.push(`${name} · ${result.key}: ${JSON.stringify(result)}`);
        const activeSize=await size();
        if(activeSize[0]!==original[0] || activeSize[2]!==original[2] || activeSize[1]<original[1]) issues.push(`${name} · ${result.key}: unexpected layout change`);
      }
      const key=host.locator('.diagram-key-row[data-va-link]:visible').first();
      if(await key.count()) {
        await key.hover();
        if(await key.getAttribute('data-va-linked')===null)issues.push(`${name} key hover did not link`);
      }
      await host.focus();
      await page.keyboard.press('Home');
      const active=host.locator('[data-va-plot]:visible [data-va-focused]');
      assert.equal(await active.count(),1,name);
      const first=await active.getAttribute('data-va-datum');
      await page.keyboard.press('ArrowRight');
      assert.notEqual(await active.getAttribute('data-va-datum'),first,name);
      await page.keyboard.press('Enter');
      assert.notEqual(await host.getAttribute('data-va-pinned'),null,name);
      await page.keyboard.press('Escape');
      assert.equal(await active.count(),0,name);
      assert.deepEqual(await size(),original,name);
    }
    assert.ok(marks>400,`${marks} parts`);
    assert.deepEqual(errors,[]);
    assert.deepEqual(issues,[]);
  } finally { await browser.close(); }
});

test('staged lock, strip and state transitions stay local to their figures', {skip: !available}, async () => {
  const {browser,page}=await openAtlas(390);
  try {
    const lock=page.locator('[data-va-kind="staged-scene"]').first();
    const boat=lock.locator('[data-canal-stage]:visible .lock-boat');
    const before=await boat.getAttribute('transform');
    await lock.getByRole('button',{name:'Next →'}).click();
    assert.notEqual(await boat.getAttribute('transform'),before);
    assert.match(await lock.locator('[data-scene-note]').innerText(),/chamber fills/);
    await aim(page,boat);
    assert.equal(await boat.getAttribute('data-va-focused'),'');
    const strip=page.locator('[data-va-kind="sequence-strip"]').first();
    assert.match(await strip.locator('[data-strip-frame]:visible').innerText(),/9 mm/);
    await strip.getByRole('button',{name:'Next →'}).click();
    assert.deepEqual(await strip.locator('[data-strip-frame]:visible .p-in-window strong').allTextContents(),['Tu','We','Th']);
    const machine=page.locator('[data-va-kind="state-machine"]').last(), desk=machine.locator('[data-sm-desk]');
    const beforeHeight=await desk.evaluate(el=>el.offsetHeight);
    await desk.getByRole('button').click();
    assert.equal(await desk.locator('[data-sm-state]').inputValue(),'ramp');
    assert.equal(await desk.evaluate(el=>el.offsetHeight),beforeHeight);
    assert.equal(await machine.locator('svg.dg-sheet:visible .dg-wire.sm-chosen').getAttribute('data-dg-edge'),'setpoint');
  } finally { await browser.close(); }
});
