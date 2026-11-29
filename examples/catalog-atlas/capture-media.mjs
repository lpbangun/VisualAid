import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const out = new URL('./screenshots/round3-media/',import.meta.url);
const atlas = new URL('./index.html',import.meta.url);
const marks = '[data-va-datum]:visible,[data-va-part-datum]:visible';
const width = Number(process.argv[2]);
if (![1200,390].includes(width)) throw new Error('Pass 1200 or 390.');
const filter = new Set(process.argv.slice(3));
await mkdir(out,{recursive:true});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width,height:2800},deviceScaleFactor:2});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(atlas.href);
  await page.waitForSelector('#atlas[data-ready]');
  await page.addStyleTag({content:'.family-nav{position:static!important}'});
  for (const section of await page.locator(':is(#image,#language,#probe) .kind').all()) {
    const kind = (await section.getAttribute('id')).slice(5);
    if (filter.size && !filter.has(kind)) continue;
    // Review the denser specimen, except where the introductory one presents
    // the audited Aral crop or the language/photograph detail of interest.
    const level = ['before-after','annotated-photo','image-grid','worked-solution'].includes(kind) ? 'introductory' : 'advanced';
    const f = section.locator(`.specimen[data-level="${level}"] figure`).first();
    const save = async state=>f.screenshot({path:fileURLToPath(new URL(`${kind}-${level}-${width}-${state}.png`,out)),animations:'disabled',timeout:15000});
    await f.evaluate(async e=>{
      e.scrollIntoView({block:'start'});
      await Promise.all([...e.querySelectorAll('img')].filter(img=>img.getClientRects().length).map(img=>img.decode()));
    });
    await page.mouse.move(0,0);
    await save('static');
    if (kind==='before-after') {
      const input=f.locator('input');
      await input.press('Home'); await save('hover-a');
      await input.press('End'); await save('hover-b');
      continue;
    }
    if (kind==='playback') await f.locator('[data-va-step]').click();
    if (kind==='predict-reveal') {
      await f.locator('[data-va-choice]').first().click(); await f.locator('[data-va-reveal]').click();
    }
    const parts=f.locator(marks);
    const n=await parts.count();
    for (const [state,index] of [['hover-a',0],['hover-b',n-1]]) {
      if (index<0) continue;
      if (state==='hover-b' && kind==='view-toggle') await f.getByRole('button',{name:'Dots',exact:true}).click();
      const part=parts.nth(index);
      await page.mouse.move(0,0);
      await f.evaluate(e=>e.scrollIntoView({block:'start'}));
      const b=await part.boundingBox();
      await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
      await save(state);
    }
    console.log(`${kind} ${width}`);
  }
} finally { await browser.close(); }
