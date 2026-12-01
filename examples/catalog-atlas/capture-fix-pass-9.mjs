import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const output = new URL('./screenshots/fix-pass-9/', import.meta.url);
await mkdir(output,{recursive:true});
const browser = await chromium.launch();
try {
  for (const [width,height] of [[1200,800],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:2,offline:true});
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]',{timeout:60_000});
    await page.evaluate(()=>document.fonts.ready);
    const figure = (kind,level='advanced') => page.locator(`#kind-${kind} .specimen[data-level=${level}] > figure`).first();
    for (const [kind,level,locator] of [
      ['flow','advanced','[data-va-datum]:visible'], ['tree','advanced','.dg-block:visible'],
      ['hotspot-photo','advanced','.im-pin:visible'],
    ]) {
      const frame = figure(kind,level);
      const target=frame.locator(locator).nth(kind==='flow' ? 4 : kind==='tree' ? 2 : 0);
      await target.evaluate(el=>{
        el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(); scrollBy(0,b.top+b.height/2-innerHeight+55);
      });
      const box = await target.boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      if (Math.abs(y-height+55)>1) throw Error(`${kind}: mark not in bottom 60px`);
      if (kind==='flow') await page.screenshot({path:fileURLToPath(new URL(`${kind}-${width}-idle.png`,output))});
      await page.mouse.move(x,y);
      const result=await frame.evaluate(el=>({reading:el.querySelector('.va-inspect-status')?.textContent, edge:el.querySelector('.va-inspect-panel')?.dataset.vaEdge}));
      if (!result.reading) throw Error(`${kind}: no active readout`);
      console.log(kind,width,y,result.edge??'row',result.reading);
      await page.screenshot({path:fileURLToPath(new URL(`${kind}-${width}-active.png`,output))});
      await page.mouse.move(0,0);
    }
    for (const [kind,level] of [['cycle','introductory'],['cycle','advanced'],['exchange','advanced'],['state-machine','advanced'],['staged-scene','advanced'],['sequence-strip','advanced'],['block-diagram','advanced'],['set-diagram','advanced'],['side-by-side','advanced'],['coordinate-plane','advanced'],['surface-3d','advanced'],['multi-line','advanced'],['value-table','advanced']]) {
      const fig=figure(kind,level), visual=fig.locator('.va-visual');
      await fig.evaluate(el=>{el.scrollIntoView({block:'start',behavior:'instant'});scrollBy(0,-68);});
      if (kind==='staged-scene') await fig.getByLabel('Stage',{exact:true}).selectOption('1');
      if (kind==='sequence-strip') await fig.getByRole('button',{name:'Next →'}).click();
      if (kind==='coordinate-plane'||kind==='set-diagram') {
        const selector=kind==='coordinate-plane'?'polygon[data-va-region-highlight]:visible':'.st-svg-label[data-va-link="region-6"]';
        const el=fig.locator(selector).first();
        const xy=await el.evaluate(n=>{
          if(n.dataset.vaDatum){const {x,y}=JSON.parse(n.dataset.vaDatum);return new DOMPoint(x,y).matrixTransform(n.ownerSVGElement.getScreenCTM()).toJSON();}
          const b=n.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};
        });
        await page.mouse.move(xy.x,xy.y);
      }
      if(kind==='cycle') console.log(kind,level,width,await fig.locator('.ring-label').allTextContents());
      if(kind==='surface-3d') console.log(kind,width,await fig.locator('.sp-overlay:visible').allTextContents());
      const target = new URL(`${kind}-${level}-${width}.png`,output);
      if ((await visual.boundingBox()).height < height-100) await page.screenshot({path:fileURLToPath(target)});
      else await visual.screenshot({path:fileURLToPath(target),style:'.family-nav {visibility:hidden}'});
      await page.mouse.move(0,0);
    }
    await page.close();
  }
} finally { await browser.close(); }
