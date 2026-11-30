import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const target = new URL('./screenshots/fix-pass-7/', import.meta.url);
const fixtures = {
  scatter: 'Loam', box: 'Upper whisker', line: 'Regional output', 'multi-line': 'Pulsed flow', area: '',
  heatmap: '', 'value-table': '', contour: '', 'coordinate-plane': 'Control cage',
  'vector-diagram': 'Reversed', 'embedding-plot': '', 'function-plot': '', 'number-line': '',
  'parametric-curve': '', 'geometry-figure': '', 'vector-field': '', 'scatter-3d': 'Civic', 'surface-3d': '',
  'annotated-photo': 'Register window', 'hotspot-photo': 'Register window', 'annotated-illustration': '',
  'image-grid': '', 'before-after': '', 'image-pair': '', 'image-sequence': '', 'source-photo': '', 'sourced-photo': '', 'generated-illustration': '',
  'token-strip': '0x10', 'live-input': '',
};
const requested = process.argv.slice(2);
await mkdir(target, { recursive:true });
const browser = await chromium.launch();
try {
  for (const width of [1200,390]) {
    const height = width===390 ? 844 : 800;
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.addStyleTag({content:'.family-nav {position:static !important}'});
    await page.evaluate(()=>document.fonts.ready);
    for (const id of requested.length ? requested : Object.keys(fixtures)) {
      const specimen = page.locator(`#kind-${id} .specimen[data-level="advanced"] > figure`).first();
      await page.mouse.move(0,0);
      const spot = await specimen.evaluate(async (f, {id,name}) => {
        const visual=f.querySelector('.va-visual');
        await Promise.all([...visual.querySelectorAll('img')].filter(im=>im.getClientRects().length).map(im=>im.decode().catch(()=>{})));
        visual.scrollIntoView({block:'start',behavior:'instant'});
        if (visual.getBoundingClientRect().height<innerHeight-110) scrollBy(0,-55);
        if (id==='contour') {
          const label=[...f.querySelectorAll('[data-va-trace-anchor]')].find(e=>e.getClientRects().length && e.textContent.trim()==='0');
          if(label){const b=label.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];}
        }
        const els=[...f.querySelectorAll('[data-va-datum],[data-va-part-datum]')].filter(e=>e.getClientRects().length);
        const read=e=>JSON.parse(e.dataset.vaDatum??e.dataset.vaPartDatum);
        const pref=e=>Number(!!name&&read(e).name?.includes(name));
        els.sort((a,b)=>pref(b)-pref(a));
        for (const el of els) {
          const host=el.closest('[data-va-inspection]'), r=read(el);
          if (!host?.querySelector(':scope > .va-inspect-tip')) continue;
          if (id==='scatter'&&r.rows[0][1]!==9) continue;
          const svg=el.ownerSVGElement;
          const [u,v]=el.dataset.vaAnchor?.split(' ').map(Number)??[r.x,r.y];
          const b=el.getBoundingClientRect();
          const {x,y}=svg ? new DOMPoint(u,v).matrixTransform(svg.getScreenCTM()) : {x:b.x+b.width/2,y:b.y+b.height/2};
          if(y>30 && y<innerHeight-95 && host.contains(document.elementFromPoint(x,y))) return [x,y];
        }
        return null;
      }, {id,name:fixtures[id]});
      if (spot) await page.mouse.move(...spot.map(Math.round));
      if (id==='before-after') await specimen.locator('input[type=range]').press('End');
      const host=specimen.locator('[data-va-inspection]:has(> .va-inspect-readout):visible').first();
      if (!await specimen.locator('[data-va-focused]').count() && await host.count()) await host.press('Home');
      const status = await specimen.locator('.va-inspect-status').allTextContents();
      console.log(width,id,status.filter(Boolean).join(' / ')||'static');
      await page.screenshot({path:new URL(`${id}-${width}.png`,target).pathname});
    }
    await page.close();
  }
} finally { await browser.close(); }
