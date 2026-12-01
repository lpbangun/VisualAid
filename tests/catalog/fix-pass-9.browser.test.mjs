import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);

test('pass-nine diagrams, photo features, and exact values at reader widths', {skip:!playwright, timeout:100_000}, async () => {
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    for (const [width,height] of [[1200,800],[390,844]]) {
      const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:2,offline:true});
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]', {timeout:60_000});
      await page.evaluate(()=>document.fonts.ready);
      const figure = (kind,level='advanced') => page.locator(`#kind-${kind} .specimen[data-level=${level}] > figure`).first();
      for (const [level,n] of [['introductory',4],['advanced',6]]) {
        const cycle=figure('cycle',level);
        const labels=await cycle.locator('.ring-label').allTextContents();
        assert.equal(labels.length,n);
        assert.ok(labels.every(label=>/[A-Za-z]/.test(label)));
      }
      const exchange=figure('exchange');
      assert.deepEqual(await exchange.locator('.ex-number:visible').allTextContents(),['1 · Reader request','2 · Loan request','3 · Confirmation','4 · Pickup notice','5 · Receipt','6 · Arrival notice']);
      const scene=figure('staged-scene');
      assert.ok(await scene.locator('.p-stage-deck').evaluate(el=>{
        const bounds=[...el.children].map(n=>n.getBoundingClientRect());
        return Math.max(...bounds.map(b=>b.top)) < Math.min(...bounds.map(b=>b.bottom));
      }));
      assert.equal(await scene.locator('[aria-label="Scene parts"]').count(),0);
      const strip=figure('sequence-strip');
      await strip.getByRole('button',{name:'Next →'}).click();
      assert.deepEqual(await strip.locator('.p-overlap:visible strong').allTextContents(),['C','D']);
      assert.ok((await strip.locator('.p-overlap:visible').first().boundingBox()).width>=36);
      const machine=figure('state-machine');
      await machine.getByLabel('Current state').selectOption('soak');
      await machine.getByRole('button',{name:'Follow transition →'}).click();
      const current=machine.locator('[data-dg-node="cool"].dg-current:visible');
      assert.ok(await current.locator('.dg-current-dot').isVisible());
      const rect=await current.boundingBox();
      assert.ok(rect.y>55 && rect.y+rect.height<=height);
      const edgePaint=await machine.locator('svg:visible :is([data-dg-edge="safe"],[data-dg-edge="probe"])').evaluateAll(els=>els.map(el=>{
        const css=getComputedStyle(el); return [css.stroke,css.strokeDasharray];
      }));
      assert.equal(edgePaint.length,2);
      assert.notEqual(edgePaint[0][0],edgePaint[1][0]);
      assert.notEqual(edgePaint[0][1],edgePaint[1][1]);
      const table=figure('value-table');
      const tableResult=await table.locator('.va-visual tbody').evaluate(el=>{
        const cells=[...el.querySelectorAll('tr > td:nth-child(2)')];
        return {values:cells.slice(0,6).map(c=>c.textContent),decimalPositions:cells.map(c=>Math.round(c.querySelector('.q-fraction').getBoundingClientRect().left))};
      });
      assert.deepEqual(tableResult.values,['111.125','106.45','102.2','98.001','96.4','95']);
      assert.equal(new Set(tableResult.decimalPositions).size,1);
      const surface=figure('surface-3d');
      if (width===390) for (const axis of ['0','1','2']) assert.ok(await surface.locator(`[data-sp-tick-axis="${axis}"]:visible`).count()>=3);
      const meter=figure('annotated-photo');
      for (const part of ['register','brand','unit','plate','disc']) {
        const pin=meter.locator(`svg:visible .im-pin[data-va-datum*='"key":"${part}"']`);
        await pin.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        const xy=await pin.evaluate(el=>new DOMPoint(...JSON.parse(el.dataset.vaDatum).feature).matrixTransform(el.getScreenCTM()).toJSON());
        await page.mouse.move(xy.x,xy.y);
        assert.equal(await pin.getAttribute('data-va-focused'),'',`${part} at its feature, ${width}px`);
      }
      await page.close();
    }
  } finally { await browser.close(); }
});
