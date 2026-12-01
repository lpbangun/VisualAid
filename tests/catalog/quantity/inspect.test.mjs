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
            const r=el.getBoundingClientRect();
            const body = el.classList.contains('q-outline') && JSON.parse(el.dataset.vaDatum).name.endsWith(' · Middle half');
            return { x:r.x+r.width/2,y:r.y+r.height*(body ? .24 : .5), box:JSON.parse(JSON.stringify(r)), body };
          }));
          assert.ok(data.length);
          assert.equal(await page.locator('[data-va-inspection] [tabindex="0"]').count(),0);
          const results = await plot.evaluate((svg, data) => {
            const figure = svg.closest('figure');
            const frame = figure.getBoundingClientRect();
            const els = [...svg.querySelectorAll('[data-va-datum]')];
            const labels = [...svg.querySelectorAll('text, foreignObject')].map(l=>l.getBoundingClientRect());
            const tip = figure.querySelector('.va-inspect-tip');
            const status = figure.querySelector('[role="status"]');
            const host = svg.closest('[data-va-inspection]');
            const keys=[...host.querySelectorAll('.va-legend li,.q-part-key li')].map(el=>(el.querySelector('bdi')??el).getBoundingClientRect()).filter(b=>b.width&&b.height);
            const hits=(a,b)=>a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            const problems=[];
            for (const [i,{x,y,box,body}] of data.entries()) {
              // Dispatch a pointer move at the exact CSS-pixel center. This
              // permits zero-length lines and fractional-pixel SVG marks.
              svg.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,pointerType:'mouse'}));
              const ring=svg.querySelector('.va-inspect-ring')?.getBoundingClientRect();
              const ti=tip.getBoundingClientRect();
              const readout=status.getBoundingClientRect();
              const focus=els.indexOf(svg.querySelector('[data-va-focused]'));
              if (focus!==i) problems.push([i,'focus',focus]);
              else if (!ring || Math.abs(ring.x+ring.width/2-x)>1.5 || Math.abs(ring.y+ring.height/2-(body?box.y+box.height/2:y))>1.5) problems.push([i,'ring']);
              else if (tip.hidden ? (!status.textContent || !status.closest('.va-inspect-readout').hasAttribute('data-va-docked') || hits(readout,box)) :
                (hits(ti,box) || ti.left < frame.left || ti.right>frame.right || ti.top<frame.top || ti.bottom>frame.bottom || hits(ti,{left:x-1,right:x+1,top:y-1,bottom:y+1}))) problems.push([i,'tooltip']);
              else if (hits(ti,readout)||labels.some(l=>hits(l,ti)||hits(l,readout))) problems.push([i,'label overlap']);
              else if (data.some(q=>hits(ti,q.box)) || keys.some(k=>hits(ti,k)) || [...svg.querySelectorAll('.va-inspect-axis-value')].some(el=>hits(ti,el.getBoundingClientRect()))) problems.push([i,'ink covered']);
              else if (!tip.hidden && Math.hypot(Math.max(ti.left-box.right,box.left-ti.right,0),Math.max(ti.top-box.bottom,box.top-ti.bottom,0))>120) problems.push([i,'not local']);
              const after=els[i].getBoundingClientRect();
              if (['x','y','width','height'].some(k=>Math.abs(after[k]-box[k])>.25)) problems.push([i,'mark moved']);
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
