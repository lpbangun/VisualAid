import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir=dirname(fileURLToPath(import.meta.url));
const modulePath=process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const {chromium}=await import(pathToFileURL(modulePath));
const output=process.env.SPACE_SCREENSHOTS??join(dir,'screenshots','round3-spatial');
const browser=await chromium.launch({args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir(output,{recursive:true});
try {
  for (const width of (process.env.CAPTURE_WIDTHS??'1200,390').split(',').map(Number)) {
    const page=await browser.newPage({offline:true,viewport:{width,height:1450},deviceScaleFactor:2,reducedMotion:'reduce'});
    page.on('pageerror',e=>console.error(e));
    await page.goto(pathToFileURL(join(dir,'index.html')).href);
    await page.locator('#atlas[data-ready]').waitFor();
    await page.addStyleTag({content:'.family-nav{position:static}'});
    await page.evaluate(()=>[...document.querySelectorAll('#atlas > :not(#scene,#space)')].forEach(n=>n.remove()));
    const figures=page.locator(':is(#space,#scene) .specimen figure.va-frame');
    for (const figure of await figures.all()) {
      const id=await figure.locator('.va-visual').getAttribute('data-va-kind');
      if (process.argv.length>2 && !process.argv.slice(2).includes(id)) continue;
      const level=await figure.evaluate(node=>node.closest('[data-level]').dataset.level);
      const name=`${id}-${level}-${width}`;
      await figure.scrollIntoViewIfNeeded();
      await page.mouse.move(1,1);
      await figure.screenshot({path:join(output,`${name}.png`)});
      const plot=figure.locator('svg[data-va-plot]:visible').first();
      if (!(await plot.count())) { console.error(`No inspection plot: ${name}`);continue; }
      const targets=await plot.evaluate(svg=>[...svg.querySelectorAll('[data-va-datum]:not([hidden])')].map(el=>{
        const {x,y,key}=JSON.parse(el.dataset.vaDatum);
        const a=new DOMPoint(...(el.dataset.vaAnchor?.split(' ').map(Number)??[x,y])).matrixTransform(svg.getScreenCTM());
        return {x:a.x,y:a.y,key};
      }));
      let count=0;
      const ordered=width===1200?targets:[...targets.slice(-1),...targets.slice(0,-1)];
      for (const target of ordered) {
        await page.mouse.move(target.x,target.y);
        if (!(await figure.locator('.va-inspect-tip:visible').count())) continue;
        if (count++===0) await figure.screenshot({path:join(output,`${name}-hover.png`)});
        if(count) break;
      }
    }
    await page.close();
  }
} finally { await browser.close(); }
