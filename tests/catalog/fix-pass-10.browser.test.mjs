import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { mount } from '../../src/catalog/lib/inspect.mjs';

const playwright=process.env.PLAYWRIGHT_MODULE;
const atlas=new URL('../../examples/catalog-atlas/index.html',import.meta.url).href;
const css=await readFile(new URL('../../src/catalog/frame.css',import.meta.url),'utf8');

test('a wrapped readout grows below its part and clears both short edge slices', {skip:!playwright,timeout:30_000}, async()=>{
  const {chromium}=await import(pathToFileURL(playwright).href);
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},offline:true});
    const sentence='Distinguish this case from the non-example. The complete reading needs enough room to wrap on a phone.';
    await page.setContent(`<!doctype html><style>${css} body{margin:10px}.spacer{height:900px}.test-mark{height:86px}</style>
      <div class="spacer"></div><figure class="va-frame"><div class="va-visual"><div data-va-inspection data-va-direct>
      <article class="test-mark" data-va-part-datum='${JSON.stringify({name:'Test part',rows:[['',sentence]],readoutOnly:true})}'>Test part</article>
      </div></div></figure><div class="spacer"></div>`);
    await page.addScriptTag({content:`(${mount.toString()})(document.querySelector('.va-visual'));`});
    const mark=page.locator('.test-mark');
    const band=page.locator('.va-inspect-panel');
    const at=async y=>mark.evaluate((el,y)=>scrollBy(0,el.getBoundingClientRect().top-y),y);
    const move=async()=>{
      const b=await mark.boundingBox();
      await page.mouse.move(b.x+18,Math.min(830,b.y+28));
      assert.equal(await band.locator('[role=status]').textContent(),`Test part · ${sentence}`);
    };
    await at(330);
    const idle=await band.boundingBox();
    await move();
    const wrapped=await band.boundingBox();
    assert.equal(wrapped.y,idle.y);
    assert.ok(wrapped.height>idle.height);
    for (const y of [806,-12]) {
      await at(y);
      await move();
      await page.waitForFunction(()=>document.querySelector('.va-inspect-panel').hasAttribute('data-va-edge') || document.querySelector('.test-mark').getBoundingClientRect().top<0);
      const b=await band.boundingBox(), m=await mark.boundingBox();
      assert.ok(b.y>=0 && b.y+b.height<=844 && (b.y+b.height<=m.y || b.y>=m.y+m.height),JSON.stringify({b,m}));
      assert.equal(await band.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    }
  } finally {await browser.close();}
});

test('the hexadecimal token is literal in its chip, note, readout and text alternative', {skip:!playwright,timeout:120_000}, async()=>{
  const {chromium}=await import(pathToFileURL(playwright).href);
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},offline:true});
    await page.goto(atlas);
    await page.waitForSelector('#atlas[data-ready]',{timeout:60_000});
    const fig=page.locator('#kind-token-strip .specimen[data-level=advanced] > figure').first();
    const token=fig.locator('.token-piece code').filter({hasText:'0x10'});
    assert.equal(await token.textContent(),'0x10');
    await token.hover();
    const status=fig.locator('.va-inspect-status');
    const note=fig.locator('[data-va-linked]').filter({hasText:'hexadecimal integer'});
    for (const surface of [token,note,status,fig.locator('.va-alt')]) {
      assert.match(await surface.first().textContent(),/0x10/u);
      assert.doesNotMatch(await surface.first().textContent(),/0×10/u);
    }
    assert.match(await status.evaluate(el=>getComputedStyle(el).fontFeatureSettings),/"calt" 0/u);
  } finally {await browser.close();}
});
