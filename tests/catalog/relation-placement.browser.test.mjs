import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { relationKinds } from '../../src/catalog/lib/relation-fields.mjs';

const modulePath = process.env.PLAYWRIGHT_MODULE;
for (const width of [1200, 390]) test(`relation specimens share the figure inspector at ${width}px`, {skip:!modulePath}, async () => {
  const {chromium} = await import(pathToFileURL(modulePath).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width,height:1500},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
    await page.goto(new URL('../../examples/catalog-atlas/relations.html', import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.addStyleTag({content:'.family-nav {position:static!important}'});
    await page.evaluate(()=>document.fonts.ready);
    for (const kind of Object.keys(relationKinds)) for (const level of ['introductory','advanced']) {
      const name = `${kind}/${level}`;
      const figure = page.locator(`#kind-${kind} [data-relation-specimen][data-level="${level}"] figure`);
      assert.equal(await figure.locator('.va-inspect-readout').count(),1,name);
      const chips=figure.locator('.va-rel-label:visible');
      assert.ok(await chips.count(),`${name}: missing on-figure label`);
      const paint=await figure.locator('.va-rel-stroke:visible').evaluateAll(els=>els.map(el=>{
        const style=getComputedStyle(el);
        return [style.stroke,style.strokeDasharray,style.strokeLinecap,style.strokeWidth,el.classList.contains('va-rel-strong')];
      }));
      for(const [stroke,dash,cap,weight,strong] of paint) assert.deepEqual([stroke,dash,cap,weight],['rgb(43, 48, 58)','none','round',strong?'2.5px':'1.5px'],name);
      const overlaps=await figure.locator('svg .va-rel-label:visible rect').evaluateAll(labels=>labels.flatMap(label=>{
        const a=label.getBoundingClientRect(), svg=label.ownerSVGElement;
        return [...svg.querySelectorAll('text:not(.va-rel-label text),.q-label-box')].filter(el=>{
          const b=el.getBoundingClientRect();
          return Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
        }).map(el=>el.textContent);
      }));
      assert.deepEqual(overlaps,[],`${name}: labels intersect other text`);
      const label=chips.first(), target=label.locator('rect').first();
      const hit=await target.count()?target:label;
      await page.mouse.move(1,1);
      await hit.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const box=await hit.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      assert.ok(await figure.locator('[data-va-relation][data-va-focused]').count(),`${name}: label does not activate its relation`);
    }
    for (const level of ['introductory','advanced']) {
      const figure=page.locator(`#kind-coordinate-plane [data-level="${level}"] figure`);
      const distances=await figure.locator('polyline[data-va-relation="slope"]:visible').first().evaluate(line=>{
        const m=line.getScreenCTM(), path=JSON.parse(line.dataset.vaDatum).route.map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
        const endpoints=[...line.ownerSVGElement.querySelectorAll('circle[data-va-datum]')].slice(0,2).map(c=>new DOMPoint(+c.getAttribute('cx'),+c.getAttribute('cy')).matrixTransform(c.getScreenCTM()));
        const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
        return [distance(path[0],endpoints[0]),distance(path.at(-1),endpoints[1]),Math.abs(path[0].y-path[1].y)];
      });
      assert.ok(distances.slice(0,2).every(d=>d<=2),`${level}: secant does not touch both operands`);
      assert.ok(distances[2]>=6&&distances[2]<=10,`${level}: zero secant is not offset (${distances[2]} px)`);
    }
  } finally { await browser.close(); }
});
