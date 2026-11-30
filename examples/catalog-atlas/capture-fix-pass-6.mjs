import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out = new URL('./screenshots/fix-pass-6/', import.meta.url);
const atlas = new URL('./index.html', import.meta.url);
const review = new Set(['cycle','sequence-strip','staged-scene','state-machine','routing','relation-list','side-by-side','set-diagram','layer-stack','timeline']);
const only = new Set(process.argv.slice(2));
const browser = await chromium.launch();
await mkdir(out, { recursive: true });
try {
  for (const width of [1200, 390]) {
    const phone = width === 390, height = phone ? 844 : 800;
    const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:2, offline:true, hasTouch:phone});
    await page.goto(atlas.href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({content:'.family-nav { position:static !important; }'});
    const specimens = await page.locator('.specimen > figure').all();
    const counts = new Map();
    for (const specimen of specimens) {
      const info = await specimen.evaluate(f => ({kind:f.querySelector('.va-visual').dataset.vaKind, level:f.parentElement.dataset.level,
        height:f.querySelector('.va-visual').getBoundingClientRect().height,
        mounted:!!f.querySelector('.va-inspect-readout:not([hidden])')}));
      if (only.size ? !only.has(info.kind) : !review.has(info.kind) && (!phone || !info.mounted || info.height < height)) continue;
      const label = `${info.kind}-${info.level}`;
      const n = counts.get(label) ?? 0;
      counts.set(label,n+1);
      const spot = await specimen.evaluate(async (f, phone) => {
        const visual=f.querySelector('.va-visual');
        await Promise.all([...visual.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
        visual.scrollIntoView({block:'start',behavior:'instant'});
        if (visual.getBoundingClientRect().height < innerHeight-80) scrollBy(0,-60);
        const parts=[...visual.querySelectorAll('[data-va-datum],[data-va-part-datum]')].filter(el=>el.checkVisibility({visibilityProperty:true}));
        const preferred={ 'staged-scene':'inlet','side-by-side':phone?'0-0-0':'1-0-0','state-machine':'edge-5','relation-list':'edge-2','set-diagram':'region-7' };
        const record=el=>JSON.parse(el.dataset.vaDatum??el.dataset.vaPartDatum);
        parts.sort((a,b)=>Number(record(b).key===preferred[visual.dataset.vaKind])-Number(record(a).key===preferred[visual.dataset.vaKind]));
        for (const el of parts) {
          const host=el.closest('[data-va-inspection]');
          if (!host?.querySelector(':scope > .va-inspect-tip') || el.closest('details:not([open])')) continue;
          const {x,y,width,height}=el.getBoundingClientRect();
          const data=record(el), svg=el.ownerSVGElement;
          const p=svg&&Number.isFinite(data.x) ? new DOMPoint(data.x,data.y).matrixTransform(svg.getScreenCTM()) : {x:x+width/2,y:y+height/2};
          if (p.y<75 || p.y>innerHeight-140 || p.x<12 || p.x>innerWidth-12 || !host.contains(document.elementFromPoint(p.x,p.y))) continue;
          return p;
        }
        return null;
      }, phone);
      if (spot) {
        if (phone) await page.touchscreen.tap(spot.x,spot.y);
        else await page.mouse.move(spot.x,spot.y);
      }
      const active = await specimen.locator('[data-va-focused]').count();
      if (info.mounted && !active) {
        const host=specimen.locator('[data-va-inspection]:has(> .va-inspect-readout):visible').first();
        await host.evaluate(el=>el.focus({preventScroll:true}));
        await page.keyboard.press('Home');
      }
      await page.screenshot({path:new URL(`${label}${n?`-${n+1}`:''}-${width}.png`,out).pathname});
      console.log(width,label,n+1,info.height.toFixed(0),await specimen.locator('[data-va-focused]').count());
      if (!phone) await page.mouse.move(0,0);
    }
    await page.close();
  }
} finally { await browser.close(); }
