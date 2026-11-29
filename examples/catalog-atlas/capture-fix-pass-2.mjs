import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE || `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const atlas = new URL('./index.html',import.meta.url);
const output = new URL('./screenshots/fix-pass-2/',import.meta.url);
mkdirSync(output,{recursive:true});
const html = readFileSync(atlas,'utf8');
const samples = {quantity:'box',process:'timeline',structure:'split-diagram',image:'annotated-photo',language:'equation-breakdown',probe:'live-input',scene:'cross-section',space:'coordinate-plane'};
const browser = await chromium.launch({args:['--disable-gpu']});
try {
  for (const width of [1200,390]) {
    const page = await browser.newPage({viewport:{width,height:1050},deviceScaleFactor:2,offline:true});
    await page.route(atlas.href, route=>{
      const start=html.indexOf('<section class="family"');
      const end=html.indexOf('</main>',start);
      const section=html.slice(start,end).split(/(?=<section class="family")/).filter(f=>Object.entries(samples).some(([family])=>f.startsWith(`<section class="family" id="${family}"`)));
      const filtered=section.map(f=>{
        const [,family]=f.match(/^<section class="family" id="([^"]+)/);
        const start=f.indexOf(`<section class="kind" id="kind-${samples[family]}"`);
        const next=f.indexOf('<section class="kind"',start+1);
        return next===-1 ? f.slice(0,f.indexOf('<section class="kind"'))+f.slice(start) : f.slice(0,f.indexOf('<section class="kind"'))+f.slice(start,next)+'</section>';
      });
      return route.fulfill({contentType:'text/html',body:html.slice(0,start)+filtered.join('')+html.slice(end)});
    });
    await page.goto(atlas.href);
    await page.locator('#atlas[data-ready]').waitFor({state:'attached'});
    await page.addStyleTag({content:'.family-nav{position:static!important}'});
    await page.evaluate(()=>document.fonts.ready);
    for(const [family,kind] of Object.entries(samples)) {
      const frame=page.locator(`#kind-${kind} .specimen[data-level="advanced"] > figure`).first();
      const target=frame.locator('[data-va-datum]:visible,[data-va-part-datum]:visible').first();
      await target.scrollIntoViewIfNeeded();
      const b=await target.boundingBox();
      await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
      if (!await frame.locator('[data-va-focused]').count()) throw new Error(`Missed ${kind} at ${width}`);
      await frame.screenshot({path:new URL(`${family}-${kind}-${width}.png`,output).pathname});
    }
    await page.close();
  }
} finally { await browser.close(); }
