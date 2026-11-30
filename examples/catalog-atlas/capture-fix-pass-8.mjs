import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const target = new URL('./screenshots/fix-pass-8/', import.meta.url);
const scene = ['schematic-scene','cross-section','plan-map','network-schematic','exploded-view','model-3d','system-3d'];
const others = ['cycle','staged-scene','sequence-strip','exchange','pipeline','state-machine','tree','side-by-side','comparison-matrix','lookup','set-diagram','equation-breakdown','predict-reveal','token-strip','sampler','view-toggle','parameter-probe','playback','analogy-map','worked-solution','annotated-photo','annotated-illustration','hotspot-photo','image-grid','image-pair','image-sequence','before-after','surface-3d','scatter-3d','line'];
const wanted = process.argv.slice(2);
await mkdir(target, { recursive:true });
const browser = await chromium.launch();
try {
  for (const width of [1200,390]) {
    const page = await browser.newPage({viewport:{width,height:width===390?844:800},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.addStyleTag({content:'.family-nav {position:static !important}'});
    await page.evaluate(()=>document.fonts.ready);
    for (const id of wanted.length?wanted:[...scene,...others]) for (const level of ['introductory','advanced']) {
      if(id==='playback' && level==='introductory') {
        // The atlas chooses the playback fallback at initial mount when
        // reduced motion is set. Capture its manual step, not the fallback.
        await page.emulateMedia({reducedMotion:'no-preference'});
        await page.reload();
        await page.waitForSelector('#atlas[data-ready]');
        await page.addStyleTag({content:'.family-nav {position:static !important}'});
        await page.evaluate(()=>document.fonts.ready);
      }
      const f = page.locator(`#kind-${id} .specimen[data-level="${level}"] > figure`).first();
      await page.mouse.move(0,0);
      if(id==='playback') await f.locator('[data-va-step]').press('Enter');
      if(id==='before-after') await f.locator('input[type=range]').press('End');
      if (id==='exploded-view') {
        const slider=f.locator('[data-va3-slider]');
        await slider.press('Home'); await slider.blur();
      }
      await f.locator('.va-visual').evaluate(async visual=>{
        await Promise.all([...visual.querySelectorAll('img')].filter(im=>im.getClientRects().length).map(im=>im.decode().catch(()=>{})));
        visual.scrollIntoView({block:'start',behavior:'instant'});
        if(visual.getBoundingClientRect().height < innerHeight-70) scrollBy(0,-42);
      });
      const host=f.locator('[data-va-inspection]:has(> .va-inspect-readout):visible').first();
      const spot=await f.evaluate((figure,preferred)=>{
        const candidates=[...figure.querySelectorAll('[data-va-callout-layer] [data-va-inspect-key],.pa-plot [data-va-inspect-key],[data-va-datum],[data-va-part-datum]')];
        const priority=el=>preferred && (el.textContent.trim()===preferred || (el.dataset.vaDatum??el.dataset.vaPartDatum??'').includes(`\"name\":\"${preferred}\"`));
        if(preferred) candidates.sort((a,b)=>Number(priority(b))-Number(priority(a)));
        for(const el of candidates){
          if(!el.getClientRects().length) continue;
          const r=JSON.parse(el.dataset.vaDatum??el.dataset.vaPartDatum??'{}'), svg=el.ownerSVGElement, rect=el.getBoundingClientRect();
          const [u,v]=el.dataset.vaAnchor?.split(' ').map(Number)??[r.x,r.y];
          const {x,y}=svg&&Number.isFinite(u)?new DOMPoint(u,v).matrixTransform(svg.getScreenCTM()):{x:rect.x+rect.width/2,y:rect.y+rect.height/2};
          if(y>25 && y<innerHeight-120 && el.closest('[data-va-inspection]')?.contains(document.elementFromPoint(x,y))) return [x,y];
        }
      }, { 'schematic-scene':level==='advanced'?'Convex objective':'Storage tank', 'system-3d':'Main switch', 'model-3d':level==='advanced'?'Palisade mesophyll':'Shaft', 'plan-map':level==='advanced'?'Station B':'Great hall', 'network-schematic':'Return junction', 'token-strip':'0x10', 'equation-breakdown':level==='advanced'?'v':'h' }[id]);
      if(spot) await page.mouse.move(...spot);
      if(await host.count() && !await f.locator('[data-va-focused]').count()) await host.press('Home');
      console.log(width,id,level,(await f.locator('.va-inspect-status').allTextContents()).filter(Boolean).join(' / ')||'no reading');
      await page.screenshot({path:new URL(`${id}-${level}-${width}.png`,target).pathname});
      if (id==='system-3d' && level==='introductory') {
        const trigger=f.locator('[data-va3-parts] summary');
        await trigger.press('Enter');
        await trigger.evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:new URL(`picker-open-${width}.png`,target).pathname});
        await trigger.press('Escape');
      }
      if(id==='predict-reveal') {
        await f.locator('[data-va-choice]').first().press('Enter');
        await f.locator('[data-va-reveal]').press('Enter');
        const mark=f.locator('[data-va-measured][data-va-part-datum]').first();
        await mark.evaluate(el=>el.scrollIntoView({block:'center'}));
        await mark.hover();
        await page.screenshot({path:new URL(`prediction-revealed-${level}-${width}.png`,target).pathname});
      }
    }
    await page.close();
  }
} finally {await browser.close();}
