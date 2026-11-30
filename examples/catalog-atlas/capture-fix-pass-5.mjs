import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const output = process.argv[2] ?? new URL('./screenshots/fix-pass-5/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const atlas = new URL('./index.html', import.meta.url);
const browser = await chromium.launch();
const kinds = ['schematic-scene','cross-section','exploded-view','plan-map','network-schematic','model-3d','system-3d','parameter-probe','playback','sampler','predict-reveal','live-input','small-multiples','view-toggle','annotated-photo','image-grid','image-sequence','embedding-plot','vector-field','scatter-3d','surface-3d','coordinate-plane','equation-breakdown'];
try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport:{width,height:1700}, deviceScaleFactor:2, offline:true, reducedMotion:'no-preference' });
    const shot = (name, target) => target.screenshot({path:`${output}/${name}-${width}.png`, animations:'disabled'});
    if (process.env.VA_REFERENCE) {
      await page.goto('file:///home/logani/projects/al-mockup/views-v2/chosen.html');
      await shot('reference', page.locator('#doc figure').first());
      await page.goto(new URL('../notebook-atlas/notebook-atlas.html', atlas).href);
      for (const id of ['minutes','ramp','readings']) {
        await page.locator(`#${id}`).evaluate(el=>{for(let p=el;p;p=p.parentElement) {p.hidden=false; if(p.tagName==='DETAILS') p.open=true;}});
        await shot(`notebook-${id}`,page.locator(`#${id}`));
      }
    }
    await page.goto(process.env.VA_ATLAS ? pathToFileURL(process.env.VA_ATLAS).href : atlas.href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({content:'.family-nav {position:static !important}'});
    for (const kind of kinds) {
      await page.mouse.move(1,1);
      const figure = page.locator(`#kind-${kind} .specimen[data-level="advanced"] > figure`).first();
      await figure.scrollIntoViewIfNeeded();
      await figure.locator('img:visible').evaluateAll(images=>Promise.all(images.map(img=>{img.loading='eager'; return img.decode();})));
      if (kind==='system-3d') await figure.locator('[data-va3-pause]').click();
      if (kind==='playback') await figure.locator('[data-va-step]').click();
      if (kind==='sampler') for(let i=0;i<4;i++) await figure.locator('[data-va-draw]').click();
      if (kind==='predict-reveal') {
        await figure.locator('[data-va-choice]').first().click();
        await figure.locator('[data-va-reveal]').click();
      }
      const preferred={ 'plan-map':'[data-va-datum][data-va-datum*="Tidal creek"]','network-schematic':'[data-va-datum][data-va-datum*="Fuse"]', 'exploded-view':'.va3-live-key li', 'model-3d':'.va3-live-key li', 'system-3d':'.va3-live-key li', 'surface-3d':'[data-va-anchor]', 'vector-field':'[data-va-datum][data-va-datum*="East"]' }[kind];
      const target = figure.locator(preferred ? `${preferred}:visible` : '[data-va-part-datum]:visible, [data-va-datum]:visible:not([data-va-anchor]), [data-va-inspect-key]:visible').first();
      if (await target.count()) {
        await target.scrollIntoViewIfNeeded();
        const position=await target.evaluate(el=>{
          const path=el.matches('path,line')?el:el.querySelector('path,line');
          if(!path) return null;
          const p=path.getPointAtLength(path.getTotalLength()*.62).matrixTransform(path.getScreenCTM());
          return {x:p.x,y:p.y};
        });
        if(position) await page.mouse.move(position.x,position.y); else await target.hover({force:true});
      }
      else {
        const editor=figure.locator('textarea').first();
        if (await editor.isVisible()) await editor.focus();
      }
      await shot(kind,figure);
    }
    await page.close();
  }
} finally { await browser.close(); }
