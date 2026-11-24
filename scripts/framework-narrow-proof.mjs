import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const proof=resolve(process.argv[2] ?? '.visualaid-build/proof/framework-narrow');
const host=resolve(process.env.VAX2_PROOF_HOST ?? '.visualaid-build/host');
const site=join(host,'site/framework');
const fromHost=path=>import(pathToFileURL(join(host,path)).href);
const {createExplainerHost}=await fromHost('node_modules/@visualaid/core/src/explainer/v2/index.mjs');
const {trend,editorial}=await fromHost('framework/scenarios.mjs');
function release(brief,draft) {
  const h=createExplainerHost(brief), c=h.compile(draft);
  assert.equal(c.outcome,'visual',JSON.stringify(c.diagnostics));
  return h.render(h.approve(c,{revision:c.artifact.revision,reviewer:'Browser fixture',sourceFit:'checked',instruction:'checked',pixels:'checked'}));
}
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
await mkdir(proof,{recursive:true});
const browser=await chromium.launch({headless:true});
const data={rails:{},charts:{},stored:{},movement:{},errors:[]};
const failures=[];
function check(label,fn) {
  try { fn(); } catch(e) { failures.push(`${label}: ${e.message}`); }
}
const assertEqual=(label,actual,expected)=>check(label,()=>assert.deepEqual(actual,expected));
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const go=(page,name)=>page.goto(pathToFileURL(join(site,`${name}.html`)).href);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const open=async page=>{await button(page,'Open aid').press('Enter');await page.locator('.vax2').waitFor();await settle(page);};
const shot=(locator,name)=>locator.screenshot({path:join(proof,`${name}.png`)});

// Derive clipping from browser rectangles, not from runtime.inspect() or the cue's data.
const measure=page=>page.locator('.vax2-rail').evaluateAll(rails=>rails.map(rail=>{
  const host=rail.closest('figure'), g=rail.querySelector('svg'), box=rail.getBoundingClientRect();
  const left=box.left+rail.clientLeft, right=left+rail.clientWidth;
  const key=n=>n.dataset.entity ?? n.dataset.relation ?? n.dataset.sample;
  const names=new Map([...host.querySelectorAll(':is(li[data-entity],li[data-relation]) > strong')].map(n=>[key(n.parentElement),n.textContent]));
  [...host.querySelectorAll('tbody tr')].forEach((n,i)=>names.set(key(n)??String(i),g.dataset.categoryMode==='key' ? `Bar ${i+1}` : n.querySelector('th').lastChild.textContent));
  const parts=[...g.querySelectorAll('[data-entity],[data-relation],[data-sample]')];
  const focused=parts.filter(n=>n.hasAttribute('data-focused'));
  const relevant=focused.length ? focused : parts;
  const expected={left:[],right:[]};
  let min=Infinity,max=-Infinity;
  for (const mark of relevant) {
    const b=mark.getBoundingClientRect();
    if (!(b.width || b.height)) continue;
    min=Math.min(min,b.left);max=Math.max(max,b.right);
    if (b.left<left-0.75) expected.left.push(names.get(key(mark)));
    if (b.right>right+0.75) expected.right.push(names.get(key(mark)));
  }
  for (const side of Object.keys(expected)) expected[side]=[...new Set(expected[side])].sort();
  const cue=host.querySelector('.vax2-rail-cue');
  const visible=!!cue?.checkVisibility()&&!rail.contains(cue)&&cue.getBoundingClientRect().width>0;
  const found=Object.fromEntries(['left','right'].map(side=>[side,visible?[...cue.querySelectorAll(`[data-side="${side}"] [data-part]`)].map(n=>n.textContent).sort():[]]));
  return {view:host.dataset.view,width:rail.clientWidth,content:rail.scrollWidth,x:rail.scrollLeft,span:max-min,focused:focused.length,
    expected,found,visible,instructions:visible?cue.innerText:'',described:visible&&rail.getAttribute('aria-describedby')===cue.id,
    labelPx:parseFloat(getComputedStyle(g.querySelector('text')).fontSize)*g.getScreenCTM().a};
}));
async function rails(page,label) {
  const read=await measure(page);data.rails[label]=read;
  for (const r of read) {
    const name=`${label}/${r.view}`;
    assertEqual(`${name} left/right cue matches clipped marks`,r.found,r.expected);
    assertEqual(`${name} cue visible iff scrollable`,r.visible,r.content>r.width);
    if (r.visible) check(`${name} visible and described native scroll instructions`,()=>{
      assert(r.described);assert.match(r.instructions,/swipe/i);assert.match(r.instructions,/arrow keys/i);
      for(const side of ['left','right']) if(r.expected[side].length) assert.match(r.instructions,new RegExp(`\\b${side}:`,'i'));
    });
    check(`${name} readable drawing label size`,()=>assert(r.labelPx>=11.9,`${r.labelPx}px`));
  }
  assertEqual(`${label} no document horizontal overflow`,await page.evaluate(()=>document.documentElement.scrollWidth),await page.evaluate(()=>innerWidth));
  return read;
}

async function chart(page,label,rows,focusX) {
  const fig=page.locator('.vax2 figure');
  const result=await fig.evaluate(n=>{
    const xs=[...n.querySelectorAll('svg circle.vax2-point')].map(m=>({x:+m.getAttribute('cx'),y:+m.getAttribute('cy')}));
    const ticks=[...n.querySelectorAll('svg .vax2-x-tick')].map(t=>+t.getAttribute('x1'));
    const g=n.querySelector('svg'), bottom=ticks.length?g.querySelector('.vax2-x-tick').getAttribute('y1'):null;
    const labels=[...g.querySelectorAll('text.vax2-tick')].filter(t=>t.checkVisibility()&&Number.isFinite(Number(t.textContent))&&+t.getAttribute('y')>(bottom??242)).map(t=>{
      const r=t.getBoundingClientRect();return {text:t.textContent,x:+t.getAttribute('x'),l:r.left,r:r.right};
    });
    const note=n.querySelector('.vax2-chart-note');
    return {xs,ticks,labels,note:note?.checkVisibility()?note.innerText:'',svgW:g.viewBox.baseVal.width,
      axisText:(n.querySelector('.vax2-chart-axes')??g).textContent,
      summary:n.querySelector('summary').textContent,open:n.querySelector('details').open};
  });
  data.charts[label]=result;
  assertEqual(`${label}: every supplied sample has a point`,result.xs.length,rows.length);
  assertEqual(`${label}: every sample has a tick at the actual point`,result.ticks,result.xs.map(p=>p.x));
  const range=rows.at(-1).x-rows[0].x, span=result.xs.at(-1).x-result.xs[0].x;
  check(`${label}: actual x spacing and non-overlapping numeric labels`,()=>{
    assert(span>0);
    const low=rows.findIndex(r=>r.y===Math.min(...rows.map(r=>r.y))), high=rows.findIndex(r=>r.y===Math.max(...rows.map(r=>r.y)));
    const dy=result.xs[low].y-result.xs[high].y;
    assert(dy>0);
    assert.match(result.axisText,/Elapsed time \(min\)/);
    result.xs.forEach(({x,y},i)=>{
      assert(Math.abs((x-result.xs[0].x)/span-(rows[i].x-rows[0].x)/range)<1e-10);
      assert(Math.abs((result.xs[low].y-y)/dy-(rows[i].y-rows[low].y)/(rows[high].y-rows[low].y))<1e-10);
    });
    for(const [i,a] of result.labels.entries()) {
      const point=result.xs[rows.findIndex(row=>String(row.x)===a.text)];
      assert.equal(a.x,point?.x,`misbound label ${a.text}`);
      for(const b of result.labels.slice(i+1)) assert(a.r<=b.l||b.r<=a.l,`${a.text} overlaps ${b.text}`);
    }
  });
  const missing=rows.length-result.labels.length;
  if (missing) check(`${label}: visible omission count and native exact-values disclosure`,()=>{
    assert.match(result.note,new RegExp(`${missing} of ${rows.length} sample times`));
    assert.match(result.note,/exact values/i);assert.equal(result.summary,'Read the exact values');assert.equal(result.open,false);
  });
  if (focusX!==undefined) check(`${label}: tight focused sample wins`,()=>assert(result.labels.some(t=>t.text===String(focusX))));
  if (label.startsWith('trend-')) assertEqual(`${label}: all four task-critical times labelled`,result.labels.map(t=>t.text),['0','1','4','10']);
  await fig.getByText('Read the exact values',{exact:true}).press('Enter');
  assertEqual(`${label}: exact supplied x/y values`,await fig.locator('tbody tr').evaluateAll(r=>r.map(n=>[n.firstElementChild.lastChild.textContent,n.lastElementChild.textContent])),rows.map(r=>[String(r.x),String(r.y)]));
  await fig.getByText('Read the exact values',{exact:true}).press('Enter');
  await shot(fig,label);
}

try {
  for (const width of [320,390,1280]) {
    const page=await browser.newPage({viewport:{width,height:850},offline:true,reducedMotion:'reduce'});
    page.on('pageerror',e=>data.errors.push(String(e)));
    for (const name of ['exchanger','workflow']) {
      await go(page,name);await open(page);
      const select=page.getByLabel('Focus of the view');
      const stages=await select.locator('option').evaluateAll(ns=>ns.map(n=>n.value));
      for (const stage of stages) {
        const key=`${name}-${width}-${stage}`;
        const position=()=>page.evaluate(()=>({x:scrollX,y:scrollY,focused:document.activeElement===document.querySelector('.vax2 select')}));
        // Place the native control in view without pinning the viewport to the bottom of a short document.
        await select.evaluate(n=>{n.focus({preventScroll:true});window.scrollTo(0,Math.max(0,n.getBoundingClientRect().top+scrollY-205));});
        await settle(page);const before=await position();
        await select.selectOption(stage);await settle(page);
        const after=await position();data.movement[key]={before,after};assertEqual(`${key}: stage leaves page and keyboard focus alone`,after,before);
        const measured=await rails(page,key);
        if (name==='exchanger'&&stage==='warm-pass'&&width<400) check(`${key}: 2-D focus is actually wider than the viewport`,()=>assert(measured[0].span>measured[0].width));
        for (const [i,fig] of (await page.locator('.vax2-view').all()).entries()) await shot(fig,`${key}-${i}`);
        if (stage===stages[0]) continue;
        await button(page,'Save draft').press('Enter');await page.getByText(/Saved and read back/).waitFor();
        const stored=await page.evaluate(()=>window.frameworkFixture.stored());
        await button(page,'Close aid').press('Enter');await open(page);
        const reopened=await page.evaluate(()=>window.frameworkFixture.snapshot());
        data.stored[key]={stored,reopened};assertEqual(`${key}: retained selection and draft`,[await select.inputValue(),reopened],[stage,stored.value]);
        await rails(page,`${key}-reopened`);
        if (name==='exchanger'&&stage==='cool-pass') await shot(page.locator('[data-view=cutaway]'),`${key}-reopened`);
      }
    }
    await go(page,'trend');await open(page);
    await chart(page,`trend-${width}`,trend().brief.datasets[0].rows);
    await page.close();
  }
  const page=await browser.newPage({viewport:{width:320,height:850},offline:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>data.errors.push(String(e)));
  await go(page,'exchanger');await open(page);
  const select=page.getByLabel('Focus of the view'), rail=page.locator('[data-view=cutaway] .vax2-rail');
  await select.press('ArrowDown');await settle(page);assertEqual('native stage ArrowDown',await select.inputValue(),'warm-pass');
  await page.keyboard.press('Tab');assertEqual('native rail immediately after select',await rail.evaluate(n=>n===document.activeElement),true);
  const start=await rails(page,'keyboard-start');
  const y=await page.evaluate(()=>scrollY);
  await rail.press('ArrowRight');await page.waitForFunction(x=>document.querySelector('.vax2-rail').scrollLeft>x,start[0].x);await settle(page);
  await rails(page,'keyboard-right');
  assertEqual('native rail arrow does not move page/focus',[await page.evaluate(()=>scrollY),await rail.evaluate(n=>n===document.activeElement)],[y,true]);
  // Move to the far edge using the same native control; direction must now be left.
  for(let i=0;i<16;i++) await rail.press('ArrowRight',{delay:35});
  await page.waitForFunction(()=>{const n=document.querySelector('.vax2-rail');return n.scrollLeft>=n.scrollWidth-n.clientWidth-1;});
  const edge=await rails(page,'keyboard-edge');
  await shot(page.locator('[data-view=cutaway]'),'keyboard-edge');
  check('far edge shows clipped parts to the left only',()=>{assert(edge[0].expected.left.length);assert.deepEqual(edge[0].found.right,[]);});
  // Moving left once leaves an interior manual scroll offset that also fits after resize.
  for(let i=0;i<4;i++) await rail.press('ArrowLeft',{delay:60});
  await page.waitForFunction(x=>document.querySelector('.vax2-rail').scrollLeft<x-95,edge[0].x);
  // Let any native key scrolling finish before measuring the offset.
  let x=await rail.evaluate(n=>n.scrollLeft);
  for(let i=0;i<30;i++) { await settle(page);const next=await rail.evaluate(n=>n.scrollLeft);if(next===x&&i>6)break;x=next; }
  await page.setViewportSize({width:390,height:850});await settle(page);
  const resized=await rails(page,'manual-resized');
  data.movement.resize={offset:x,resized:resized[0].x};assertEqual('valid manual offset survives resize',resized[0].x,x);
  assertEqual('resize leaves keyboard focus on rail',await rail.evaluate(n=>n===document.activeElement),true);
  const immediateStage=await select.evaluate(n=>{
    const rail=document.querySelector('.vax2-rail');
    const from=rail.scrollLeft;n.value='exchange';n.dispatchEvent(new Event('change',{bubbles:true}));
    return {from,to:rail.scrollLeft,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
  });
  await settle(page);
  const afterReduced=await rails(page,'reduced-motion-stage');
  check('fitting stage actually scrolls when clipped',()=>assert.notEqual(immediateStage.to,immediateStage.from));
  data.movement.reducedMotion={...immediateStage,settled:afterReduced[0].x};
  assertEqual('reduced-motion stage has no ongoing scroll animation',[immediateStage.reduced,afterReduced[0].x],[true,immediateStage.to]);
  assertEqual('fitting focus is revealed in a single jump',afterReduced[0].expected,{left:[],right:[]});
  // A native disclosure followed by native Save in the same JS turn (before toggle dispatch).
  const immediate=await page.evaluate(()=>{
    const summary=[...document.querySelectorAll('summary')].find(n=>n.textContent==='A hint');summary.click();
    const snapshot=window.frameworkFixture.snapshot();document.querySelector('#save').click();
    return {snapshot,open:summary.parentElement.open};
  });
  await page.getByText(/Saved and read back/).waitFor();
  const stored=await page.evaluate(()=>window.frameworkFixture.stored());
  // A second same-turn save does not call snapshot() first; it must reconcile by itself.
  const openedExample=await page.evaluate(()=>{
    const summary=[...document.querySelectorAll('summary')].find(n=>n.textContent==='An example');summary.click();
    document.querySelector('#save').click();return summary.parentElement.open;
  });
  await page.waitForFunction(()=>window.frameworkFixture.stored()?.token==='2');
  await page.getByText(/Saved and read back/).waitFor();
  const savedWithoutSnapshot=await page.evaluate(()=>window.frameworkFixture.stored());
  await button(page,'Close aid').press('Enter');await open(page);
  const restored=await page.evaluate(()=>window.frameworkFixture.snapshot());
  data.stored.immediate={immediate,stored,openedExample,savedWithoutSnapshot,restored};
  assertEqual('support opens and immediate snapshot records the hint',[immediate.open,immediate.snapshot.opened,stored.value.opened],[true,['hint'],['hint']]);
  assertEqual('save itself reconciles newly opened support and reopens with both',[openedExample,savedWithoutSnapshot.value.opened,restored.opened],[true,['hint','example'],['hint','example']]);
  check('no inferred mastery on assistance',()=>assert.deepEqual(Object.keys(stored.value).sort(),['opened','reflection','stage','stateKey','version']));

  // Caller-authored data through the real packaged API, not hand-edited SVG or a wider private test chart.
  for(const [name,values] of [['tight',[0,.000001,4,10]],['dense',Array.from({length:16},(_,i)=>Number((999999+i/100000).toFixed(6))) ]]) {
    const {brief,draft}=trend(), rows=values.map((x,i)=>({x,y:i-2}));
    if(name==='tight') {
      const add=(id,text)=>brief.claims.push({id,text,scope:'illustrative',sources:[],modelInput:'allow'})&&id;
      brief.entities.push({id:'sample',label:add('sample-name','Early sample'),description:add('sample-desc','The measured sample just after zero.')});
      rows[1].entity='sample';
      draft.stages=[{id:'all',label:add('all-label','Overview'),note:add('all-note','Read all supplied observations.'),entities:[],relations:[]},
        {id:'early',label:add('early-label','Early sample'),note:add('early-note','Inspect the sample just after zero.'),entities:['sample'],relations:[]}];
    }
    brief.datasets[0].rows=rows;
    const projection=release(brief,draft);
    await page.setViewportSize({width:320,height:850});await go(page,'trend');
    await page.evaluate(p=>window.VisualAidExplainerV2.mount(document.querySelector('#slot'),p),projection);
    if(name==='tight') await page.getByLabel('Focus of the view').press('ArrowDown');
    await settle(page);await chart(page,name,rows,name==='tight'?rows[1].x:undefined);
  }
  const compact=editorial(), {brief,draft}=compact;
  brief.task.keep={entities:['layout','proof'],relationships:['make-proof'],claims:[]};
  delete draft.stages;
  const shape={type:'rect',width:85,height:40};
  draft.views=[{type:'scene',id:'compact',size:[265,100],caption:'make-proof-claim',objects:[
    {id:'l',entity:'layout',geometry:{shape,anchors:{right:[1,.5]}},transform:{move:[10,20]},labelAt:[23,45]},
    {id:'p',entity:'proof',geometry:{shape,anchors:{left:[0,.5]}},transform:{move:[165,20]},labelAt:[180,45]}],
    relations:[{relation:'make-proof',from:{object:'l',anchor:'right'},to:{object:'p',anchor:'left'}}]}];
  for(const width of [320,390]) {
    await page.setViewportSize({width,height:850});await go(page,'trend');
    await page.evaluate(p=>window.VisualAidExplainerV2.mount(document.querySelector('#slot'),p),release(brief,draft));
    await settle(page);
    const [read]=await rails(page,`compact-${width}`);
    assertEqual(`compact-${width}: no artificial overflow`,read.content,read.width);
    await shot(page.locator('[data-view=compact]'),`compact-${width}`);
  }
  await go(page,'photo-plain');await open(page); // DOM only: no photo screenshots or pixels read by this proof.
  const literalNull=await page.locator('.vax2 figure').evaluate(n=>[...n.childNodes].some(c=>c.nodeType===Node.TEXT_NODE&&c.textContent.trim()==='null'));
  data.plainPhoto={literalNull};assertEqual('no plain-photo null placeholder',literalNull,false);
  assertEqual('no browser errors',data.errors,[]);
} finally {
  await browser.close();
  await writeFile(join(proof,'readback.json'),JSON.stringify({...data,failures},null,2));
}
if (failures.length) { console.error(failures.join('\n'));process.exitCode=1; }
else console.log(`Framework narrow PASS: viewport/direction truth, save/reopen, native keyboard and resize, sample spacing/ticks and exact values, immediate assistance, photo DOM. ${proof}`);
