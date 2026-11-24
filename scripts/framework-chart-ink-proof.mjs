// Standalone offline public-package regression/performance probe. Run with an
// isolated unpacked package; emit only aggregates, not DOM/AX. Optional
// synthetic writer-preview screenshots are for local human review only.
import assert from 'node:assert/strict';
import {mkdir,writeFile,symlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {wire} from '../tests/chart-identity-adversarial-v1.1/cases.mjs';

const [pkg,output,pw,ch]=process.argv.slice(2).map(s=>resolve(s));
assert(ch,'Usage: node scripts/framework-chart-ink-proof.mjs UNPACKED_PACKAGE NEW_OUTPUT PLAYWRIGHT CHROMIUM');
await mkdir(output);await mkdir(join(output,'node_modules/@visualaid'),{recursive:true});
await symlink(pkg,join(output,'node_modules/@visualaid/core'));
const entry=join(output,'public-import.mjs');
await writeFile(entry,'export * from "@visualaid/core/explainer/v2";');
const api=await import(pathToFileURL(entry).href);
const html=join(output,'probe.html');
await writeFile(html,`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<link rel=stylesheet href="${api.assets.style}"><div id=slot></div><script src="${api.assets.store}"></script><script src="${api.assets.runtime}"></script>`);
const {chromium}=await import(pathToFileURL(pw).href);
const browser=await chromium.launch({executablePath:ch,args:['--disable-background-networking','--disable-breakpad','--disable-crash-reporter']});
const result={browser:browser.version(),checks:[],dense:[],state:[],observations:[]};
const check=(id,ok)=>result.checks.push({id,ok:!!ok});
const near=['I','l','0','O'];
const pair=['P','Р'];
const dense=Array.from({length:16},(_,i)=>`${String(i+1).padStart(2,'0')} ${['مدخل','流量','פתח','Värde'][i%4]} ${'Sample'.repeat(6)}`);
const sample=(id,names)=>{
  const values=names.map((_,i)=>7-i*2),{brief,draft}=wire({id,names,values});
  const host=api.createExplainerHost(brief),compiled=host.compile(draft);
  assert.equal(compiled.outcome,'visual');
  const release=host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic protocol fixture',sourceFit:'checked',pixels:'checked',instruction:'checked'});
  const reopened=host.reopen(host.archive(release));assert(reopened.ok);
  return {names,values,preview:host.authorPreview(reopened.release),released:host.render(reopened.release)};
};
let errors=0,requests=0;
async function pageAt(width,lang,dir,mode='normal') {
  const context=await browser.newContext({viewport:{width,height:900},locale:lang,offline:true,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.route('**/*',r=>/^(file|data):/.test(r.request().url())?r.continue():(requests++,r.abort()));
  await context.addInitScript(mode=>{
    const native=CanvasRenderingContext2D.prototype.getImageData;
    window.ops={calls:0,pixels:0};
    CanvasRenderingContext2D.prototype.getImageData=function(x,y,w,h,...args){
      ops.calls++;ops.pixels+=w*h;
      const image=native.call(this,x,y,w,h,...args);
      if(mode==='noisy') image.data[3]^=ops.calls%2?255:121;
      if(mode==='inset-noise') image.data[3]=1;
      return image;
    };
  },mode);
  const page=await context.newPage();page.on('pageerror',()=>errors++);
  await page.goto(pathToFileURL(html).href);
  await page.evaluate(({lang,dir})=>{document.documentElement.lang=lang;document.documentElement.dir=dir;},{lang,dir});
  return {page,context};
}
const frames=page=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
const mount=async(page,p)=>{
  const ms=await page.evaluate(p=>{const start=performance.now();window.handle=VisualAidExplainerV2.mount(document.querySelector('#slot'),p);return performance.now()-start;},p);
  await frames(page);return ms;
};
const read=async(page,fixture)=>page.evaluate(({names,values})=>{
  const fig=document.querySelector('figure');
  const marks=[...fig.querySelectorAll('svg [data-sample]')],list=[...fig.querySelectorAll('.vax2-bar-key li')],table=[...fig.querySelectorAll('tbody tr')];
  const keys=marks.map(m=>m.querySelector('.vax2-bar-badge')?.textContent);
  const mode=fig.querySelector('svg').dataset.categoryMode;
  const report=handle.inspect().charts?.[0];
  const note=fig.querySelector('.vax2-chart-note:not([hidden])');
  return {preserved:marks.length===names.length&&list.length===names.length&&table.length===names.length&&list.every((li,i)=>{
    const scene=marks[i],tr=table[i];
    return scene.dataset.entity===li.dataset.entity&&tr.dataset.entity===li.dataset.entity&&scene.dataset.bar===String(i+1)&&
      li.querySelector('bdi').textContent===names[i]&&tr.querySelector('th bdi').textContent===names[i]&&
      li.querySelector('.vax2-bar-amount').textContent===`${values[i]} °C`&&+tr.lastElementChild.textContent===values[i]&&
      (mode==='key'?keys[i]===String(i+1)&&keys[i]===li.querySelector('.vax2-bar-badge').textContent:scene.querySelector('.vax2-bar-name')?.textContent===names[i]);
  }), focus:marks[1].hasAttribute('data-focused')&&list[1].hasAttribute('data-focused'),mode,
    collision:report?.findings.some(f=>f.kind==='collision'&&f.bars.join()==='1,2'),
    blank:report?.findings.some(f=>f.kind==='blank'&&f.bars.join()==='1'),
    unavailable:report?.measured===false&&report.findings.length===1&&report.findings[0].kind==='verification-unavailable'&&report.findings[0].bars.length===names.length,
    repair:!!note&&/author needs to clarify/.test(note.textContent), width:document.documentElement.scrollWidth,
    measured:report?.measured??false, ...ops};
},{names:fixture.names,values:fixture.values});
async function compareActualSVG(page) {
  // Same attached label, same screen position and baseline, two probe strings.
  // Compare the screenshots as PNG bytes in process memory; do not store images.
  const item=page.locator('.vax2-bar-name').nth(1);
  const clip=await item.evaluate(n=>{
    const p=new DOMPoint(+n.getAttribute('x'),+n.getAttribute('y')).matrixTransform(n.getScreenCTM());
    return {x:Math.floor(p.x)-14,y:Math.floor(p.y)-20,width:28,height:26};
  });
  const original=await item.textContent();
  const capture=async text=>{await item.evaluate((n,s)=>{n.textContent=s;},text);return page.screenshot({clip});};
  const paint=await capture(pair[0]),other=await capture(pair[1]),control=await capture('X');
  await item.evaluate((n,s)=>{n.textContent=s;},original);
  return {same:paint.equals(other),distinctFromX:!paint.equals(control)};
}
try {
  const controls=sample('near',near), collision=sample('glyph-twin',pair), many=sample('dense-mixed',dense);
  {
    const {page,context}=await pageAt(1280,'en-US','ltr');
    await mount(page,controls.preview);
    check('near-confusables with distinct paint still use names', (await read(page,controls)).mode==='names');
    for(const focus of [false,true]) {
      await page.locator('select').focus();await page.locator('select').press(focus?'ArrowDown':'Home');await frames(page);
      const witness=await compareActualSVG(page);
      check(`attached SVG paint witness (${focus?'focus':'normal'})`,witness.same&&witness.distinctFromX);
    }
    await context.close();
  }
  for(const [width,lang,dir] of [[320,'ar','rtl'],[390,'he','rtl'],[1280,'en-US','ltr']]) {
    const {page,context}=await pageAt(width,lang,dir);
    await mount(page,collision.preview);
    const redGreen=await read(page,collision);result.observations.push({width,collision:redGreen});
    check(`${width}: mounted author collision and complete keyed association`,redGreen.collision&&redGreen.repair&&redGreen.mode==='key'&&redGreen.preserved);
    if(width===390&&process.env.VISUALAID_CHART_SCREENSHOTS==='1') await page.locator('figure').screenshot({path:join(output,'synthetic-collision-390.png')});
    await page.evaluate(()=>handle.destroy());
    const ms=await mount(page,many.released);
    const initial=await read(page,many);
    await page.locator('select').focus();await page.locator('select').press('ArrowDown');await frames(page);
    const focused=await read(page,many);
    const rail=page.locator('.vax2-rail');await page.keyboard.press('Tab');
    check(`${width}: native focus and Tab reach rail`,focused.focus&&await rail.evaluate(n=>n===document.activeElement));
    const scroll=await rail.evaluate(n=>({before:n.scrollLeft,max:n.scrollWidth-n.clientWidth}));
    if(scroll.before<scroll.max-1) {
      await rail.press('ArrowRight');await page.waitForFunction(before=>document.querySelector('.vax2-rail').scrollLeft>before,scroll.before);
      check(`${width}: ArrowRight scrolls overflowing rail`,true);
    }
    check(`${width}: dense exact mapping, no overflow/key changes, no focus paint cost`,initial.preserved&&focused.preserved&&initial.measured&&initial.mode==='key'&&focused.mode===initial.mode&&initial.width===width&&initial.calls===focused.calls);
    const stored=await page.evaluate(async p=>{
      let record;const s={read:async()=>record??null,compareAndSwap:async(_k,t,value)=>{if(t!==null)return {status:'conflict'};record={token:'1',value};return {status:'written',token:'1'};}};
      const save=await handle.save(s,'chart',null),read=await VisualAidStoreV2.readStored(s,'chart');
      if(!save.ok||!read.ok)return {ok:false};
      handle.destroy();window.handle=VisualAidExplainerV2.mount(document.querySelector('#slot'),p,{state:read.record.value});
      const {version,stage,opened,reflection,stateKey}=read.record.value;
      const restored=handle.snapshot();
      return {ok:stage==='focus'&&restored.stage===stage&&restored.stateKey===stateKey&&opened.length===0&&reflection==='',token:read.record.token,version,stage,openedCount:opened.length,reflectionLength:reflection.length,stateKeyMatches:restored.stateKey===stateKey};
    },many.released);
    await frames(page);
    const reopened=await read(page,many);result.observations.push({width,initial,focused,reopened});
    check(`${width}: public stored readback and reopened association`,stored.ok&&reopened.preserved&&reopened.mode===initial.mode&&reopened.focus);
    check(`${width}: dense paint reads are bounded`,initial.calls>0&&initial.calls<=200&&initial.pixels<=2**21);
    result.dense.push({width,lang,dir,mountMs:+ms.toFixed(1),callsThroughMount:initial.calls,pixelsThroughMount:initial.pixels,extraFocusCalls:focused.calls-initial.calls});
    result.state.push({width,...stored});await context.close();
  }
  for(const mode of ['noisy','inset-noise']) {
    const {page,context}=await pageAt(390,'en-US','ltr',mode);
    await mount(page,controls.preview);const seen=await read(page,controls);result.observations.push({mode,seen});
    check(`${mode}: refuses unreliable sampled paint without guessing`,seen.unavailable&&!seen.blank&&!seen.collision&&seen.mode==='key'&&seen.preserved);
    await context.close();
  }
  {
    const {page,context}=await pageAt(390,'en-US','ltr');
    const fixture=sample('focus-type',['\u2800','Quill']);
    // Start in a font where both names paint. Switch only the focused SVG text
    // to the original font (the list stays in Unifont), without changing stage.
    await page.addStyleTag({content:'.vax2 { --sans: "Unifont", system-ui, sans-serif }'});
    await mount(page,fixture.preview);
    check('painted both weights before CSS change',(await read(page,fixture)).mode==='names');
    const css=await page.evaluateHandle(()=>{
      const el=document.createElement('style');el.textContent='.vax2 svg [data-focused] .vax2-bar-name {font-family:system-ui,sans-serif}';document.head.append(el);return el;
    });
    await frames(page);
    const overview=await read(page,fixture);
    await page.locator('select').focus();await page.locator('select').press('ArrowDown');await frames(page);
    const focus=await read(page,fixture);
    check('same mount: focus-only blank gets correct bar before and after focus',overview.mode==='key'&&overview.blank&&focus.blank&&focus.mode==='key'&&focus.focus&&focus.preserved);
    await css.evaluate(el=>el.remove());await frames(page);
    const restored=await read(page,fixture);result.observations.push({overview,focus,restored});
    check('same mount: restoring paint retracts warning',restored.mode==='names'&&restored.measured&&!restored.blank&&restored.focus);
    await context.close();
  }
} finally {
  check('no requests outside file/data and no browser errors',!requests&&!errors);
  await browser.close();
  const failed=result.checks.filter(c=>!c.ok).map(c=>c.id);
  const outcome={passed:result.checks.length-failed.length,failed,requests,errors};
  await writeFile(join(output,'result.json'),JSON.stringify({...outcome,...result},null,2)+'\n');
  console.log(JSON.stringify(outcome));
  if(failed.length)process.exitCode=1;
}
