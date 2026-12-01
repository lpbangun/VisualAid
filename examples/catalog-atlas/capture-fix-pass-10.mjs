import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const output = process.env.VA_CAPTURE_DIR ? pathToFileURL(`${process.env.VA_CAPTURE_DIR}/`) : new URL('./screenshots/fix-pass-10/', import.meta.url);
await mkdir(output,{recursive:true});
const pairs = {
  'definition-card':['introductory','advanced'], 'annotated-text':['introductory'], 'analogy-map':['advanced'],
  'token-strip':['advanced'], 'code-trace':['advanced'], 'predict-reveal':['introductory','advanced'],
  'view-toggle':['advanced'], sampler:['introductory','advanced'], 'parameter-probe':['advanced'], playback:['advanced'], 'live-input':['advanced'],
  heatmap:['introductory','advanced'], line:['advanced'], 'multi-line':['advanced'], area:['advanced'], 'banded-bars':['advanced'],
  'grouped-bar':['advanced'], 'stacked-bar':['advanced'], box:['advanced'], 'part-whole':['introductory','advanced'],
  'model-3d':['introductory','advanced'], 'system-3d':['introductory','advanced'], 'exploded-view':['introductory','advanced'],
  'network-schematic':['introductory'], 'surface-3d':['introductory','advanced'], 'annotated-illustration':['advanced'], 'block-diagram':['advanced'],
};
const browser = await chromium.launch();
try {
  for (const [width,height] of [[1200,800],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:2,offline:true,reducedMotion:process.argv.slice(2).join()==='playback'?'no-preference':'reduce'});
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]',{timeout:60_000});
    await page.evaluate(()=>document.fonts.ready);
    const figure = (kind, level) => page.locator(`#kind-${kind} .specimen[data-level=${level}] > figure`).first();
    if (process.argv.slice(2).includes('--states')) {
      for (const [kind,selector] of [['definition-card','[data-va-part-datum]:visible'], ['code-trace','[data-va-part-datum]:visible']]) {
        const fig=figure(kind,'advanced'), target=fig.locator(selector).first();
        await target.evaluate(el=>{
          const b=el.getBoundingClientRect();
          scrollBy(0,b.top+b.height/2-innerHeight+44);
        });
        const b=await target.boundingBox();
        await page.mouse.move(b.x+15,b.y+b.height/2);
        await page.screenshot({path:fileURLToPath(new URL(`${kind}-edge-${width}.png`,output))});
        await page.mouse.move(0,0);
      }
      const assembled=figure('exploded-view','advanced');
      await assembled.locator('[data-va3-slider]').press('Home');
      await assembled.locator('.va3-leader[data-occluded]:visible').first().waitFor();
      await assembled.screenshot({path:fileURLToPath(new URL(`exploded-view-assembled-${width}.png`,output)),style:'.family-nav {visibility:hidden}'});
    }
    for (const [kind,levels] of Object.entries(pairs)) {
      if (process.argv.length>2 && !process.argv.slice(2).includes(kind)) continue;
      for (const level of levels) {
        const fig = figure(kind,level);
        await fig.evaluate(el=>{el.scrollIntoView({block:'start',behavior:'instant'});scrollBy(0,-68);});
        if (kind==='predict-reveal') { await fig.locator('[data-va-choice]').first().click(); await fig.locator('[data-va-reveal]').click(); }
        if (kind==='playback' && await fig.locator('[data-va-step]').isVisible()) await fig.locator('[data-va-step]').click();
        const target=kind==='token-strip' ? fig.locator('.token-piece').filter({hasText:'0x10'}).first() :
          kind==='line' ? fig.locator('[data-va-datum*="2010"]:visible').first() :
          ['definition-card','code-trace','annotated-text','analogy-map','heatmap','area','banded-bars'].includes(kind) ? fig.locator(':is([data-va-part-datum],[data-va-datum]):visible').first() : null;
        if (target && await target.count()) {
          await target.scrollIntoViewIfNeeded();
          const xy=await target.evaluate(el=>{
            if(el.dataset.vaDatum){const {x,y}=JSON.parse(el.dataset.vaDatum);return new DOMPoint(x,y).matrixTransform(el.ownerSVGElement.getScreenCTM()).toJSON();}
            const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};
          });
          await page.mouse.move(xy.x,xy.y);
        }
        const path = fileURLToPath(new URL(`${kind}-${level}-${width}.png`,output));
        await fig.screenshot({path,style:'.family-nav {visibility:hidden}', timeout:10000});
        await page.mouse.move(0,0);
      }
    }
    await page.close();
  }
} finally { await browser.close(); }
