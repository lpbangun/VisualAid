import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const modulePath=process.env.PLAYWRIGHT_MODULE;
const url=new URL('../../../examples/catalog-atlas/index.html',import.meta.url);

test('schematic leaders meet real symbol profiles and each label inspects the part', {skip:!modulePath,timeout:90_000},async()=>{
  const {chromium}=await import(pathToFileURL(modulePath).href);
  const browser=await chromium.launch();
  try {
    for (const width of [1200,390]) {
      const page=await browser.newPage({viewport:{width,height:width===390?844:800},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
      await page.goto(url.href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.addStyleTag({content:'.family-nav { position:static !important; }'});
      await page.evaluate(()=>document.fonts.ready);
      const result=await page.locator('#kind-schematic-scene figure').evaluateAll(figures=>figures.flatMap(f=>{
        const svg=[...f.querySelectorAll('.pa-plot')].find(el=>el.getClientRects().length);
        const host=svg.closest('[data-va-inspection]');
        svg.scrollIntoView({block:'center'});
        return [...svg.querySelectorAll('.pa-scene-attachment')].map(lead=>{
          const key=lead.dataset.vaLink, badge=svg.querySelector(`[data-va-inspect-key="${key}"]`);
          const line=lead.querySelector('path'), start=line.getPointAtLength(0).matrixTransform(line.getScreenCTM());
          const id=badge.textContent;
          const part=[...svg.querySelectorAll('[data-va-edge-only]')].find(el=>String(JSON.parse(el.dataset.vaDatum).key)===key);
          const distance=Math.min(...[...part.querySelectorAll('[data-va-part-edge]')].map(el=>{
            const len=el.getTotalLength(), matrix=el.getScreenCTM();
            return Math.min(...Array.from({length:401},(_,i)=>{
              const p=el.getPointAtLength(len*i/400).matrixTransform(matrix);
              return Math.hypot(p.x-start.x,p.y-start.y);
            }));
          }));
          host.dispatchEvent(new PointerEvent('pointerleave'));
          const box=badge.getBoundingClientRect();
          badge.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:box.x+box.width/2,clientY:box.y+box.height/2}));
          const expected=JSON.parse(part.dataset.vaDatum).name;
          return {id,expected,distance,length:line.getTotalLength()*Math.hypot(line.getScreenCTM().a,line.getScreenCTM().b),hilite:part.hasAttribute('data-va-focused')&&!!part.previousElementSibling?.querySelector('.va-inspect-ring')};
        });
      }));
      assert.equal(result.length,7);
      for (const r of result) {
        assert.equal(r.id,r.expected,`${width}: ${r.expected} needs a direct label`);
        assert.ok(r.distance<=4&&r.length<=48,`${width}: ${JSON.stringify(r)}`);
        assert.ok(r.hilite,`${width}: ${r.id} has no rendered part halo`);
      }
      await page.close();
    }
  } finally { await browser.close(); }
});
