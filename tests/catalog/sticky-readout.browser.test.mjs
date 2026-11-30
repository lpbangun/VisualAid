import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { mount } from '../../src/catalog/lib/inspect.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);

test('tall figures keep one complete reading in the viewport without shifting the frame', {skip:!playwright,timeout:120_000}, async () => {
  const {chromium} = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    for (const [width,height] of [[1200,800],[390,844]]) {
      const phone=width===390;
      const page=await browser.newPage({viewport:{width,height},hasTouch:phone,deviceScaleFactor:2,offline:true});
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.evaluate(()=>document.fonts.ready);
      for (const kind of ['side-by-side','tree','concept-graph','block-diagram','layer-stack','set-diagram','exchange','pipeline','timeline','state-machine','multi-line']) {
        const figure=page.locator(`#kind-${kind} .specimen[data-level=advanced] > figure`).first();
        const visual=figure.locator('.va-visual');
        const host=visual.locator('[data-va-inspection]:has(> .va-inspect-readout):visible').first();
        const before=await visual.evaluate(el=>el.getBoundingClientRect().height);
        await visual.evaluate(el=>{ el.scrollIntoView({block:'start',behavior:'instant'}); scrollBy(0,-64); });
        const spot=await host.evaluate(el=>{
          for(const mark of el.querySelectorAll('[data-va-datum],[data-va-part-datum]')) {
            if (!mark.checkVisibility() || mark.closest('details:not([open])')) continue;
            const r=mark.getBoundingClientRect();
            const datum=JSON.parse(mark.dataset.vaDatum??mark.dataset.vaPartDatum);
            const p=mark.ownerSVGElement && (datum.route||datum.geometry==='stroke') ? new DOMPoint(datum.x,datum.y).matrixTransform(mark.ownerSVGElement.getScreenCTM()) : {x:r.x+r.width/2,y:r.y+r.height/2};
            if (p.y>80&&p.y<innerHeight-160&&el.contains(document.elementFromPoint(p.x,p.y))) return {x:p.x,y:p.y};
          }
        });
        assert.ok(spot, `${kind}/${width}: missing visible target`);
        const scroll=await page.evaluate(()=>scrollY);
        if (phone) await page.touchscreen.tap(spot.x,spot.y);
        else {
          await page.mouse.move(spot.x,spot.y);
          assert.equal(await page.evaluate(()=>scrollY),scroll,`${kind}: hover scrolled`);
        }
        const check=async label=>{
          const result=await host.evaluate(el=>{
            const active=el.querySelector('[data-va-focused]');
            const status=el.querySelector('.va-inspect-status');
            const panel=status.parentElement.getBoundingClientRect();
            const mark=active?.getBoundingClientRect();
            return {text:status.textContent,active:!!active,onscreen:panel.top>=-1&&panel.bottom<=innerHeight+1&&panel.left>=0&&panel.right<=innerWidth+1,
              clear:!!mark && (panel.top>=mark.bottom-.5||panel.bottom<=mark.top+.5||panel.right<=mark.left||panel.left>=mark.right),
              uncut:status.scrollWidth<=status.clientWidth&&status.scrollHeight<=status.clientHeight&&getComputedStyle(status).webkitLineClamp==='none',
              docks:el.querySelectorAll('.va-inspect-readout:not([hidden])').length};
          });
          assert.ok(result.text&&result.active&&result.onscreen&&result.clear&&result.uncut&&result.docks===1,`${kind}/${width}/${label}: ${JSON.stringify(result)}`);
          assert.equal(await visual.evaluate(el=>el.getBoundingClientRect().height),before,`${kind}/${width}/${label}: changed figure height`);
        };
        await check(phone?'tap':'hover');
        if (phone) {
          await host.evaluate(el=>el.focus({preventScroll:true}));
          await page.keyboard.press('Escape');
          await page.keyboard.press('Home');
          await check('Home');
          await page.keyboard.press('End');
          await check('End');
        } else await page.mouse.move(0,0);
      }
      await page.close();
    }
  } finally { await browser.close(); }
});

test('a long reading grows upward and a tap scrolls the selected mark clear of the dock', {skip:!playwright,timeout:30_000}, async () => {
  const {chromium} = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,offline:true});
    const css = await readFile(new URL('../../src/catalog/frame.css', import.meta.url),'utf8');
    const note = 'A long explanation stays complete, even when the reading takes more than three lines. '.repeat(6).trim();
    await page.setContent(`<style>${css} body{margin:0}.va-visual{background:var(--va-paper-2)} [data-va-inspection]{height:1250px;display:flex;flex-direction:column} .test-mark{margin:705px 0 350px;height:30px;background:var(--va-blue-mark)}</style><figure class="va-frame"><div class="va-visual"><div data-va-inspection><div data-va-plot="dom"><div class="test-mark" data-va-datum='${JSON.stringify({name:'Test sample',rows:[['',note]]})}'></div></div></div></div></figure>`);
    await page.addScriptTag({content:`(${mount.toString()})(document.querySelector('.va-visual'));`});
    const before = await page.locator('.va-inspect-panel').evaluate(el=>({top:el.getBoundingClientRect().top, bottom:el.getBoundingClientRect().bottom, height:el.closest('figure').offsetHeight}));
    const spot=await page.locator('.test-mark').boundingBox();
    await page.touchscreen.tap(spot.x+spot.width/2,spot.y+spot.height/2);
    const after = await page.locator('.va-inspect-panel').evaluate(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,
      reading:el.querySelector('[role=status]').textContent,height:el.closest('figure').offsetHeight,mark:el.closest('[data-va-inspection]').querySelector('[data-va-focused]').getBoundingClientRect().bottom, y:scrollY}));
    assert.equal(after.reading,`Test sample · ${note}`);
    assert.equal(after.height,before.height);
    assert.equal(after.bottom,before.bottom);
    assert.ok(after.top<before.top && after.top>=0);
    assert.ok(after.mark<after.top && after.y>0, JSON.stringify(after));
  } finally { await browser.close(); }
});
