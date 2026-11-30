import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const pw = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../../examples/catalog-atlas/index.html', import.meta.url);
for (const width of [1200,390]) test(`process routes keep direction and clear their labels at ${width}px`, {skip:!pw}, async () => {
  const {chromium}=await import(pathToFileURL(pw).href);
  const browser=await chromium.launch({args:['--disable-gpu']});
  try {
    const page=await browser.newPage({viewport:{width,height:900},offline:true});
    await page.goto(atlas.href);
    await page.evaluate(()=>document.fonts.ready);
    const result=await page.evaluate(()=>{
      const issues=[];
      let count=0;
      for (const kind of ['exchange','pipeline','state-machine','staged-scene','cycle','routing']) {
        for (const fig of document.querySelectorAll(`#kind-${kind} .specimen figure`)) {
          for (const mark of fig.querySelectorAll('path[data-va-datum]')) {
            const record=JSON.parse(mark.dataset.vaDatum);
            if (!record.route || !mark.getClientRects().length) continue;
            const svg=mark.ownerSVGElement, matrix=mark.getScreenCTM(), length=mark.getTotalLength();
            const links=[...svg.querySelectorAll('[data-va-link]')].filter(el=>el.dataset.vaLink===record.key);
            const label=links.find(el=>el.matches('.ex-number,.ring-label,.dg-badge'))?.getBoundingClientRect();
            const arrows=links.flatMap(el=>el.matches('path')?[el]:[...el.querySelectorAll('path')]);
            if (!length) { issues.push(`${kind}/${record.key}: empty path`); continue; }
            const points=Array.from({length:129},(_,i)=>mark.getPointAtLength(length*i/128).matrixTransform(matrix));
            const inside=(p,r,pad=0)=>r&&p.x>=r.left-pad&&p.x<=r.right+pad&&p.y>=r.top-pad&&p.y<=r.bottom+pad;
            const exposed=points.slice(1).reduce((total,p,i)=>inside(p,label)||inside(points[i],label)?total:total+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
            const css=getComputedStyle(mark), stroke=css.stroke, dash=css.strokeDasharray, weight=parseFloat(css.strokeWidth);
            const arrowOpaque=()=>arrows.every(el=>Number(getComputedStyle(el).opacity)===1 && Number(getComputedStyle(el).fillOpacity)===1);
            const id=`${kind}/${record.key} (${record.name})`;
            if (exposed<24) issues.push(`${id}: ${exposed.toFixed(1)} CSS px of path`);
            if (!arrowOpaque()) issues.push(`${id}: resting arrow faded`);
            // Dispatch to the real path; exact coordinate checks also run in
            // the atlas consistency suite and the relation-list test below.
            const {x,y}=points[64];
            mark.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y}));
            const layers=mark.previousElementSibling?.matches('.va-inspect-edge-ink') && mark.previousElementSibling;
            if (!layers) { issues.push(`${id}: no underlay on hover`); continue; }
            count++;
            const active=getComputedStyle(layers.lastElementChild);
            const delta=(parseFloat(active.strokeWidth)-weight)*(css.vectorEffect==='non-scaling-stroke'?1:Math.hypot(matrix.a,matrix.b));
            if (active.stroke!==stroke || active.strokeDasharray!==dash || delta<0 || delta>1.02) issues.push(`${id}: changed hue/dash or excess weight`);
            if (points.some(p=>inside(p,label,3))) issues.push(`${id}: path intersects label`);
            if (!arrowOpaque()) issues.push(`${id}: hovered arrow faded`);
            mark.closest('[data-va-inspection]').dispatchEvent(new PointerEvent('pointerleave'));
          }
        }
      }
      return {issues,count};
    });
    assert.ok(result.count>=45,JSON.stringify(result));
    assert.deepEqual(result.issues,[]);
  } finally { await browser.close(); }
});
