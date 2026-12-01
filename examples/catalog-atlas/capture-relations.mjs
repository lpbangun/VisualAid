import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { relationKinds } from '../../src/catalog/lib/relation-fields.mjs';

const modulePath=process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const { chromium }=await import(pathToFileURL(modulePath).href);
const out=new URL('./screenshots/relations/',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try {
  for (const width of [1200,390]) {
    const page=await browser.newPage({viewport:{width,height:1740},deviceScaleFactor:2,reducedMotion:'reduce',offline:true});
    await page.goto(new URL('./relations.html',import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.addStyleTag({content:'.family-nav { position: static !important }'});
    await page.evaluate(()=>document.fonts.ready);
    for (const id of Object.keys(relationKinds)) {
      const figure=page.locator(`#kind-${id} [data-relation-specimen][data-level="introductory"] > figure`);
      await page.mouse.move(1,1);
      await figure.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const hits=figure.locator('.va-rel-label:visible, [data-va-relation]:visible');
      const positions=await hits.evaluateAll(els=>els.flatMap(el=>{
        const box=el.getBoundingClientRect();
        if (el instanceof SVGGeometryElement && !(el instanceof SVGRectElement)) {
          const m=el.getScreenCTM(), length=el.getTotalLength();
          return [.32,.52,.72].map(t=>el.getPointAtLength(length*t).matrixTransform(m)).map(({x,y})=>[x,y]);
        }
        const target=el.querySelector('.va-rel-title,.va-rel-bridge,.va-rel-equation')?.getBoundingClientRect() ?? box;
        return [[target.left+target.width/2,target.top+target.height/2]];
      }));
      let selected=false;
      for (const [x,y] of positions) {
        if (x<0||y<0||x>=width||y>=1740) continue;
        await page.mouse.move(x,y);
        selected=await figure.locator('[data-va-relation][data-va-focused]').count()>0;
        if(selected) break;
      }
      if (!selected) console.warn(`${id} at ${width}: no active relation`);
      await figure.screenshot({path:new URL(`${id}-${width}.png`,out).pathname,animations:'disabled',timeout:12000});
    }
    await page.close();
  }
} finally { await browser.close(); }
