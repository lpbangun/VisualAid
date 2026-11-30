import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../../examples/catalog-atlas/index.html',import.meta.url);
const out = new URL('../../../examples/catalog-atlas/screenshots/round3-media/',import.meta.url);
const kinds = '[data-va-datum]:visible,[data-va-part-datum]:visible';
const intersects = (a,b) => b && Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x) > 0.5 && Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>0.5;

async function examine(page, figure, info) {
  const findings = [];
  const marks = await figure.locator('[data-va-datum],[data-va-part-datum]').elementHandles();
  let visible = 0;
  for (const [i,part] of marks.entries()) {
    const geometry = await part.evaluate(el=>{
      const b = el.getBoundingClientRect();
      if (!(b.width || b.height)) return null;
      el.scrollIntoView({block:'center',inline:'nearest'});
      return {box:el.getBoundingClientRect().toJSON(),initial:el.closest('figure').getBoundingClientRect().toJSON()};
    });
    if (!geometry) continue;
    visible++;
    const {box:b, initial} = geometry;
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
    const state = await part.evaluate(el=>{
      const host=el.closest('[data-va-inspection]');
      const popup=host.querySelector(':scope > .va-inspect-tip:not([hidden])') ?? host.querySelector('.va-inspect-status');
      return {focused:el.hasAttribute('data-va-focused'), title:JSON.parse(el.dataset.vaPartDatum ?? el.dataset.vaDatum).name,
        tip:popup?.getBoundingClientRect().toJSON(), after:el.closest('figure').getBoundingClientRect().toJSON()};
    });
    if (!state.focused) findings.push(`wrong focus on mark ${i}: ${state.title}`);
    else if (!state.tip || intersects(b,state.tip)) findings.push(`readout overlaps mark ${i}`);
    if (['width','height','x','y'].some(key=>Math.abs(state.after[key]-initial[key])>.25)) findings.push(`hover shifted figure at mark ${i}`);
  }
  await Promise.all(marks.map(mark=>mark.dispose()));
  if (!visible) findings.push('no inspectable parts');
  return findings.map(s=>`${info}: ${s}`);
}

async function staticOverlaps(figure) {
  return figure.evaluate(el=>{
    const boxes=[];
    const push=(b,s)=>{if(b.width && b.height) boxes.push([b,s]);};
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) {
      const node=walker.currentNode, p=node.parentElement;
      if (!node.textContent.trim() || p.closest('[hidden], .va-alt, .va-inspect-readout, .va-inspect-tip, .va-probe-sr, title, desc') || p.matches('style,script') || p.closest('math')) continue;
      if (!p.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}) || p.closest('.va-setting')?.getBoundingClientRect().width===1) continue;
      if (p instanceof SVGElement) { if (p.matches('text:not(:has(tspan)),tspan')) push(p.getBoundingClientRect(),node.textContent); }
      else { const r=document.createRange(); r.selectNodeContents(node); for (const b of r.getClientRects()) push(b,node.textContent); }
    }
    const overlaps=[];
    for(let i=0;i<boxes.length;i++) for(let j=i+1;j<boxes.length;j++){
      const [a,s]=boxes[i], [b,t]=boxes[j];
      if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3) overlaps.push(`${s.trim().slice(0,35)} × ${t.trim().slice(0,35)}`);
    }
    return overlaps;
  });
}

test('media atlas: every marked part, non-intersecting readouts and stable layout at both widths',{skip:!playwright && 'Set PLAYWRIGHT_MODULE', timeout:360_000}, async()=>{
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  const failures=[];
  try {
    if(process.env.VA_MEDIA_CAPTURE) await mkdir(out,{recursive:true});
    for (const width of [1200,390]) {
      const page=await browser.newPage({viewport:{width,height:1100},deviceScaleFactor:2});
      page.on('pageerror',error=>failures.push(String(error)));
      await page.route(/^https?:/,r=>r.abort());
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.addStyleTag({content:'.family-nav{position:static!important}'});
      await page.evaluate(()=>document.fonts.ready);
      const articles=await page.locator(':is(#image,#language,#probe) .specimen').all();
      const seen = new Map();
      for (const article of articles) {
        const id=await article.locator('.va-visual').getAttribute('data-va-kind');
        const level=await article.getAttribute('data-level');
        const name=`${id}-${level}`, serial=(seen.get(name)??0)+1; seen.set(name,serial);
        const label=`${name}${serial>1?`-${serial}`:''}-${width}`;
        const figure=article.locator('figure').first();
        await figure.evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.mouse.move(0,0);
        const save=async suffix=>{if(process.env.VA_MEDIA_CAPTURE && serial===1)await figure.screenshot({animations:'disabled',path:fileURLToPath(new URL(`${label}-${suffix}.png`,out))});};
        await save('static');
        failures.push(...(await staticOverlaps(figure)).map(message=>`${label}: text overlap ${message}`));
        if (id==='before-after') {
          const drag=figure.locator('[data-img-drag]'), b=await drag.boundingBox();
          const input=figure.locator('[data-img-compare] input[type=range]');
          await page.mouse.move(b.x+b.width*.5,b.y+b.height/2); await page.mouse.down();
          await page.mouse.move(b.x+b.width*.21,b.y+b.height/2); await page.mouse.up();
          assert.equal(await input.inputValue(),'21'); await save('hover-a');
          await input.press('End'); assert.equal(await input.inputValue(),'100'); await save('hover-b');
          continue;
        }
        if (id==='predict-reveal') {
          await figure.locator('[data-va-choice]').first().click();
          await figure.locator('[data-va-reveal]').click();
        }
        if (id==='playback') await figure.locator('[data-va-step]').click();
        if (['source-photo','sourced-photo','generated-illustration','image-pair','image-sequence'].includes(id)) {
          assert.equal(await figure.locator('[data-va-inspection]').count(),0,label);
          continue;
        }
        failures.push(...await examine(page,figure,label));
        const marks=figure.locator(kinds);
        if (process.env.VA_MEDIA_CAPTURE) for (const [suffix,n] of [['hover-a',0],['hover-b',Math.max(0,await marks.count()-1)]]) {
          const part=marks.nth(n);
          if (!await part.count()) continue;
          await part.evaluate(el=>el.scrollIntoView({block:'center'}));
          const b=await part.boundingBox(); await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
          await save(suffix);
        }
        if (id==='view-toggle') {
          await figure.getByRole('button',{name:'Dots',exact:true}).click();
          failures.push(...await examine(page,figure,label+' (dots)'));
        }
        const hosts=await figure.locator('[data-va-inspection][tabindex="0"]:visible').all();
        for(const host of hosts) {
          await host.press('Home'); if (await host.locator('[data-va-focused]').count()!==1) failures.push(`${label}: Home did not focus one part`);
          await host.press('End'); if (await host.locator('[data-va-focused]').count()!==1) failures.push(`${label}: End did not focus one part`);
          await host.press('Escape'); assert.equal(await host.locator('[data-va-focused]').count(),0,label);
        }
      }
      await page.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures,[]);
});
