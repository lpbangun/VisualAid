import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { inlineFrame } from '../../../src/catalog/fonts/inline.mjs';
import { assets, browserMountSource, compile, kindStyles, registeredKinds, render } from '@visualaid/core/catalog';

const path = process.env.PLAYWRIGHT_MODULE || `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const playwright = existsSync(path) && await import(pathToFileURL(path));
const kinds = ['scatter','dot-strip','line','multi-line','area','bar','grouped-bar','stacked-bar','histogram','heatmap','box','slope','threshold-bars','banded-bars','part-whole'];
const css = readFileSync(new URL(assets.tokens),'utf8') + inlineFrame(new URL(assets.frame)) + kindStyles();
const renderExample = (kind, example) => render(compile(example.brief, example.proposal, { evidence: example.evidence, capabilities: ['render.interact'] }));

async function show(page, kind, example, active = true) {
  await page.setContent(`<style>${css}body{margin:10px}figure.va-frame{max-width:786px}</style>${renderExample(kind,example)}`);
  await page.evaluate(async()=>{ await document.fonts.load('650 14px "Inter Tight"'); await document.fonts.ready; });
  if (active) await page.addScriptTag({content:`window.dispose = ${browserMountSource(kind)}(document.querySelector('.va-visual'));`});
}

test('datum inspection follows real marks at notebook and phone widths', { skip: !playwright, timeout: 240000 }, async t => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [1200,390]) {
      const page = await browser.newPage({viewport:{width,height:1900},deviceScaleFactor:2,offline:true});
      for (const kind of kinds) await t.test(`${kind} at ${width}`, async () => {
        const { examples } = registeredKinds.find(k=>k.id===kind);
        for (const example of examples) {
          await show(page,kind,example);
          const plot=page.locator('svg[data-va-plot]:visible');
          const data=await plot.evaluate(svg=>[...svg.querySelectorAll('[data-va-datum]')].map(el=>{
            const r=el.getBoundingClientRect(); return { x:r.x+r.width/2,y:r.y+r.height/2, box:JSON.parse(JSON.stringify(r)) };
          }));
          assert.ok(data.length);
          assert.equal(await page.locator('[data-va-inspection] [tabindex="0"]').count(),0);
          const results = await plot.evaluate((svg, data) => {
            const figure = svg.closest('figure');
            const frame = figure.getBoundingClientRect();
            const els = [...svg.querySelectorAll('[data-va-datum]')];
            const labels = [...svg.querySelectorAll('.va-axis text, .q-axis-title, [data-va-axis-label]')].map(l=>(l.querySelector('bdi')??l).getBoundingClientRect());
            const tip = figure.querySelector('.va-inspect-tip');
            const status = figure.querySelector('[role="status"]');
            const host = svg.closest('[data-va-inspection]');
            const bounds=host.getBoundingClientRect();
            const values=[...svg.querySelectorAll('.q-value,.q-heat-number')].map(el=>el.getBoundingClientRect());
            const keys=[...host.querySelectorAll('.va-legend li,.q-part-key li')].map(el=>(el.querySelector('bdi')??el).getBoundingClientRect()).filter(b=>b.width&&b.height);
            const hits=(a,b)=>a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            const problems=[];
            for (const [i,{x,y,box}] of data.entries()) {
              // Dispatch a pointer move at the exact CSS-pixel center. This
              // permits zero-length lines and fractional-pixel SVG marks.
              svg.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,pointerType:'mouse'}));
              const ring=svg.querySelector('.va-inspect-ring')?.getBoundingClientRect();
              const ti=tip.getBoundingClientRect();
              const readout=status.getBoundingClientRect();
              const focus=els.indexOf(svg.querySelector('[data-va-focused]'));
              if (focus!==i) problems.push([i,'focus',focus]);
              else if (!ring || Math.abs(ring.x+ring.width/2-x)>1.5 || Math.abs(ring.y+ring.height/2-y)>1.5) problems.push([i,'ring']);
              else if (tip.hidden || hits(ti,box) || ti.left < frame.left || ti.right>frame.right || ti.top<frame.top || ti.bottom>frame.bottom || hits(ti,{left:x-1,right:x+1,top:y-1,bottom:y+1})) problems.push([i,'tooltip']);
              else if (hits(ti,readout)||labels.some(l=>hits(l,ti)||hits(l,readout))) problems.push([i,'label overlap']);
              else if (data.some((q,j)=>j!==i && hits(ti,q.box)) || values.some(v=>hits(ti,v))) {
                // Independent exhaustive witness for the fallback. At a given
                // width a free box must fit into an interval between forbidden
                // x ranges at one of these y edges. Test all supported widths.
                const pad=(b,n)=>({left:b.left-n,right:b.right+n,top:b.top-n,bottom:b.bottom+n});
                const all=[...data.map((q,j)=>i===j?pad(q.box,6):q.box),...values,...labels,...keys,readout,
                  {left:x-9,right:x+9,top:y-9,bottom:y+9},...Array.from(svg.querySelectorAll('.va-inspect-axis-value'),e=>e.getBoundingClientRect())];
                const previous=tip.style.inlineSize;
                const free=['','220px','185px','155px'].some(width=>{
                  tip.style.inlineSize=width;
                  const {width:w,height:h}=tip.getBoundingClientRect();
                  const l=Math.ceil(bounds.left+2), r=Math.floor(bounds.right-w-2), t=Math.ceil(bounds.top+2), b=Math.floor(bounds.bottom-h-2);
                  const ys=[t,...new Set(all.map(r=>Math.ceil(r.bottom)))].filter(y=>y>=t && y<=b);
                  for (const y of ys) {
                    const blocked=all.filter(q=>q.top<y+h && q.bottom>y).sort((a,b)=>(a.left-w)-(b.left-w));
                    let x=l;
                    for (const q of blocked) {
                      if (x+w<=q.left) break;
                      if (x<q.right) x=Math.ceil(q.right);
                    }
                    if (x<=r) return true;
                  }
                  return false;
                });
                tip.style.inlineSize=previous;
                if (free) problems.push([i,'avoidable data overlap']);
              }
            }
            return problems;
          },data);
          assert.deepEqual(results.slice(0,10),[],`${example.level}: ${results.length} failing centres`);
          const host=page.locator('[data-va-inspection]');
          await page.mouse.move(data[0].x,data[0].y);
          assert.equal(await plot.locator('[data-va-focused]').count(),1);
          await host.focus();
          await page.keyboard.press('Home');
          assert.equal(await plot.locator('[data-va-focused]').count(),1);
          await page.keyboard.press('Escape');
          assert.equal(await plot.locator('[data-va-focused]').count(),0);
        }
      });
      await page.close();
    }
  } finally { await browser.close(); }
});

test('keyboard reaches all overlapping samples; touch pins and cleanup restores static render', { skip: !playwright }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:390,height:900},hasTouch:true,offline:true});
    const example = structuredClone(registeredKinds.find(k=>k.id==='multi-line').examples[0]);
    example.brief.datasets[1].rows[0].y = example.brief.datasets[0].rows[0].y;
    example.brief.datasets[1].rows[1].y = example.brief.datasets[0].rows[1].y + .05;
    await show(page,'multi-line',example,false);
    const visual=page.locator('.va-visual');
    const original=await visual.innerHTML();
    assert.equal(await visual.locator('[tabindex]').count(),0);
    await page.addScriptTag({content:`window.dispose = ${browserMountSource('multi-line')}(document.querySelector('.va-visual'));`});
    const plot=page.locator('svg[data-va-plot]:visible');
    const host=page.locator('[data-va-inspection]');
    await host.focus();
    await page.keyboard.press('Home');
    const total=await plot.locator('[data-va-datum]').count(), visited=new Set();
    for(let i=0;i<total;i++) {
      visited.add(await plot.locator('[data-va-focused]').getAttribute('data-va-datum'));
      await page.keyboard.press('ArrowRight');
    }
    assert.equal(visited.size,total);
    await page.keyboard.press('Home');
    const first=await plot.locator('[data-va-focused]').getAttribute('data-va-datum');
    await page.keyboard.press('ArrowDown');
    assert.notEqual(await plot.locator('[data-va-focused]').getAttribute('data-va-datum'),first);
    await page.keyboard.press('Escape');
    const b=await plot.locator('[data-va-datum]').first().boundingBox();
    await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
    assert.equal(await host.getAttribute('data-va-pinned'),'');
    await page.touchscreen.tap(5,5);
    assert.equal(await host.getAttribute('data-va-pinned'),null);
    await page.evaluate(()=>window.dispose());
    assert.equal(await visual.innerHTML(),original);
  } finally { await browser.close(); }
});
