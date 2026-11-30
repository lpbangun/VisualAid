import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
const file = new URL('../../../examples/catalog-atlas/index.html', import.meta.url);

const playwright = process.env.PLAYWRIGHT_MODULE;
test('an off-screen hotspot reading stays visible on the phone without obscuring its pin', {skip:!playwright}, async ()=>{
  const { chromium }=await import(pathToFileURL(playwright).href);
  const browser=await chromium.launch({args:['--disable-gpu']});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true});
    await page.goto(file.href);
    const frame=page.locator('#kind-hotspot-photo .specimen[data-level="advanced"] > figure').first();
    const pin=frame.locator('svg:visible .im-pin').first();
    await pin.evaluate(el=>{
      el.scrollIntoView({block:'center'});
      window.scrollBy(0,el.getBoundingClientRect().top-(innerHeight-80));
    });
    assert.ok(await frame.locator('.va-inspect-readout').evaluate(el=>el.getBoundingClientRect().top>innerHeight));
    const before=await pin.boundingBox();
    await page.touchscreen.tap(before.x+before.width/2,before.y+before.height/2);
    assert.equal(await pin.getAttribute('data-va-focused'),'');
    const result=await frame.evaluate(frame=>{
      const mark=frame.querySelector('[data-va-focused]').getBoundingClientRect();
      const chip=frame.querySelector('.va-inspect-edge:not([hidden])');
      const status=frame.querySelector('.va-inspect-status');
      const r=(chip??status).getBoundingClientRect();
      return {chip:!!chip,match:(chip??status).textContent===status.textContent, reading:status.textContent,
        visible:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,
        apart:r.right<=mark.left||mark.right<=r.left||r.bottom<=mark.top||mark.bottom<=r.top};
    });
    assert.ok(result.chip && result.match && result.reading && result.visible && result.apart,JSON.stringify(result));
  } finally { await browser.close(); }
});
