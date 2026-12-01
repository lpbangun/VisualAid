import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../../examples/catalog-atlas/index.html',import.meta.url);
const out = new URL('../../../examples/catalog-atlas/screenshots/round3-media/',import.meta.url);
const kinds = '[data-va-datum]:visible,[data-va-part-datum]:visible';
async function examine(page, figure, info) {
  // Route pointer probes through Chromium's painted hit surface. A single
  // evaluation per specimen avoids several protocol round trips per mark.
  const findings = await figure.evaluate(f => {
    const intersects = (a,b) => b && Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
    const issues = [];
    const marks = [...f.querySelectorAll('[data-va-datum],[data-va-part-datum]')];
    let visible = 0;
    for (const [i,el] of marks.entries()) {
      const b0=el.getBoundingClientRect();
      if (!(b0.width || b0.height)) continue;
      visible++;
      const host=el.closest('[data-va-inspection]');
      host.dispatchEvent(new PointerEvent('pointerleave'));
      el.scrollIntoView({block:'center',inline:'nearest'});
      const b=el.getBoundingClientRect();
      const row=host.querySelector('.va-inspect-readout'), reserved=row?.offsetHeight ?? 0;
      const x=b.x+b.width/2, y=b.y+b.height/2;
      document.elementFromPoint(x,y)?.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y,pointerType:'mouse'}));
      const popup=host.querySelector(':scope > .va-inspect-tip:not([hidden])') ?? host.querySelector('.va-inspect-status');
      const after=el.getBoundingClientRect();
      if (!el.hasAttribute('data-va-focused')) issues.push(`wrong focus on mark ${i}: ${JSON.parse(el.dataset.vaPartDatum ?? el.dataset.vaDatum).name}`);
      else if (!popup || intersects(b,popup.getBoundingClientRect())) issues.push(`readout overlaps mark ${i}`);
      if (['width','height','x','y'].some(key=>Math.abs(after[key]-b[key])>.25)) issues.push(`hover moved mark ${i}`);
      if (row?.offsetHeight>reserved && row.getBoundingClientRect().top<b.bottom) issues.push(`readout grew over mark ${i}`);
    }
    if (!visible) issues.push('no inspectable parts');
    return issues;
  });
  return findings.map(s=>`${info}: ${s}`);
}

async function staticOverlaps(figure) {
  return figure.evaluate(el=>{
    const boxes=[];
    const push=(b,s,scroller)=>{
      if (scroller) {
        const {left,top,right,bottom}=scroller.getBoundingClientRect();
        b={left:Math.max(b.left,left),right:Math.min(b.right,right),top:Math.max(b.top,top),bottom:Math.min(b.bottom,bottom)};
      }
      if(b.right>b.left && b.bottom>b.top) boxes.push([b,s]);
    };
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) {
      const node=walker.currentNode, p=node.parentElement;
      if (!node.textContent.trim() || p.closest('[hidden], .va-alt, .va-inspect-readout, .va-inspect-tip, .va-probe-sr, title, desc') || p.matches('style,script') || p.closest('math')) continue;
      if (!p.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}) || p.closest('.va-setting')?.getBoundingClientRect().width===1) continue;
      if (p instanceof SVGElement) { if (p.matches('text:not(:has(tspan)),tspan')) push(p.getBoundingClientRect(),node.textContent); }
      else { const r=document.createRange(); r.selectNodeContents(node); for (const b of r.getClientRects()) push(b,node.textContent,p.closest('.va-live-strip')); }
    }
    const overlaps=[];
    for(let i=0;i<boxes.length;i++) for(let j=i+1;j<boxes.length;j++){
      const [a,s]=boxes[i], [b,t]=boxes[j];
      if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3) overlaps.push(`${s.trim().slice(0,35)} × ${t.trim().slice(0,35)}`);
    }
    return overlaps;
  });
}

for (const family of ['image','language','probe']) test(`${family} atlas: every marked part, non-intersecting readouts and stable layout at both widths`,{skip:!playwright && 'Set PLAYWRIGHT_MODULE', timeout:180_000}, async()=>{
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  const failures=[];
  try {
    if(process.env.VA_MEDIA_CAPTURE) await mkdir(out,{recursive:true});
    for (const width of [1200,390]) {
      const page=await browser.newPage({viewport:{width,height:1100},deviceScaleFactor:2});
      page.setDefaultTimeout(15_000);
      page.on('pageerror',error=>failures.push(String(error)));
      await page.route(/^https?:/,r=>r.abort());
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.addStyleTag({content:'.family-nav{position:static!important}'});
      await page.evaluate(()=>document.fonts.ready);
      const articles=await page.locator(`#${family} .specimen`).all();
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
          await figure.locator('[data-va-choice]').first().press('Enter');
          await figure.locator('[data-va-reveal]').press('Enter');
        }
        if (id==='playback') await figure.locator('[data-va-step]').press('Enter');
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
          await figure.getByRole('button',{name:'Dots',exact:true}).press('Enter');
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
