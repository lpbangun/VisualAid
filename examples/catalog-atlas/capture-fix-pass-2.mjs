import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE || `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const atlas = new URL('./index.html',import.meta.url);
const pass3 = process.argv.includes('--pass3');
const output = new URL(`./screenshots/fix-pass-${pass3?3:2}/`,import.meta.url);
mkdirSync(output,{recursive:true});
const html = readFileSync(atlas,'utf8');
const samples = pass3 ? {process:['state-machine','sequence-strip'], image:['hotspot-photo'], scene:['cross-section','schematic-scene','model-3d'], space:['geometry-figure','vector-diagram','contour','surface-3d']}
  : {quantity:['box'],process:['timeline'],structure:['split-diagram'],image:['annotated-photo'],language:['equation-breakdown'],probe:['live-input'],scene:['cross-section'],space:['coordinate-plane']};
const browser = await chromium.launch({args:pass3?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu']});
try {
  for (const width of [1200,390]) {
    const page = await browser.newPage({viewport:{width,height:1050},deviceScaleFactor:2,offline:true,reducedMotion:'reduce',hasTouch:pass3 && width===390});
    await page.route(atlas.href, route=>{
      const start=html.indexOf('<section class="family"');
      const end=html.indexOf('</main>',start);
      const section=html.slice(start,end).split(/(?=<section class="family")/).filter(f=>Object.entries(samples).some(([family])=>f.startsWith(`<section class="family" id="${family}"`)));
      const filtered=section.map(f=>{
        const [,family]=f.match(/^<section class="family" id="([^"]+)/);
        const first=f.indexOf('<section class="kind"');
        const kinds = f.slice(first).split(/(?=<section class="kind")/);
        const retained=kinds.filter(kind=>samples[family].some(id=>kind.startsWith(`<section class="kind" id="kind-${id}"`)));
        return f.slice(0,first)+retained.join('')+(retained.at(-1)===kinds.at(-1)?'':'</section>');
      });
      return route.fulfill({contentType:'text/html',body:html.slice(0,start)+filtered.join('')+html.slice(end)});
    });
    await page.goto(atlas.href);
    await page.locator('#atlas[data-ready]').waitFor({state:'attached'});
    await page.addStyleTag({content:'.family-nav{position:static!important}'});
    await page.evaluate(()=>document.fonts.ready);
    for(const [family,kinds] of Object.entries(samples)) for (const kind of kinds) {
      const level = ['geometry-figure','vector-diagram'].includes(kind) ? 'introductory' : 'advanced';
      const frame=page.locator(`#kind-${kind} .specimen[data-level="${level}"] > figure`).first();
      const targets=frame.locator('[data-va-datum]:visible,[data-va-part-datum]:visible');
      const target=(kind==='model-3d' ? targets.and(frame.locator('[data-va-datum*="Palisade mesophyll"]')) : targets).first();
      await target.scrollIntoViewIfNeeded();
      const [x,y]=await target.evaluate(el=>{
        const route=el.dataset.vaDatum && JSON.parse(el.dataset.vaDatum);
        if (route && (route.route||route.geometry==='stroke') && el.ownerSVGElement) {
          const p=new DOMPoint(route.x,route.y).matrixTransform(el.ownerSVGElement.getScreenCTM());
          return [p.x,p.y];
        }
        const b=el.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2];
      });
      await page.mouse.move(x,y);
      if (kind==='hotspot-photo') await page.mouse.click(x,y);
      if (!await frame.locator('[data-va-focused]').count()) throw new Error(`Missed ${kind} at ${width}`);
      await frame.screenshot({path:new URL(`${family}-${kind}-${width}.png`,output).pathname});
      if (pass3 && width===390 && kind==='hotspot-photo') {
        await target.evaluate(el=>el.closest('[data-va-inspection]').dispatchEvent(new Event('va-inspection-reset')));
        await page.setViewportSize({width,height:844});
        await target.evaluate(el=>{
          el.scrollIntoView({block:'center'});
          scrollBy(0,el.getBoundingClientRect().top-(innerHeight-80));
        });
        const b=await target.boundingBox();
        await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        await frame.locator('.va-inspect-edge').waitFor({state:'visible'});
        await page.screenshot({path:new URL('image-hotspot-photo-390-edge-chip.png',output).pathname});
        await page.setViewportSize({width,height:1050});
      }
    }
    await page.close();
  }
} finally { await browser.close(); }
