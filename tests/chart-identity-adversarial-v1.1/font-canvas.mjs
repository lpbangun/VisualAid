#!/usr/bin/env node
// Offline public-package supplemental font/lifecycle/hostile-canvas/privacy cases.
// Only aggregate results leave the browser. Image buffers are transient, never saved/model input.
import {mkdir,writeFile,readFile,symlink,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {cases,wire} from './cases.mjs';
import {measure,selectors} from './measure.mjs';
import {authorObservation} from './author-observation.mjs';
const args=Object.fromEntries(process.argv.slice(2).reduce((a,s,i,all)=>i%2?a:[...a,[s.replace(/^--/,''),all[i+1]]],[]));
if(!args.package||!args.playwright||!args.chromium||!args.out)throw new Error('Require --package --playwright --chromium --out pairs');
const out=resolve(args.out),pkg=resolve(args.package);
try{await stat(out);throw new Error('Refuse existing output');}catch(e){if(e.code!=='ENOENT')throw e;}
await mkdir(join(out,'node_modules/@visualaid'),{recursive:true});await symlink(pkg,join(out,'node_modules/@visualaid/core'));
await writeFile(join(out,'public-import.mjs'),"import * as api from '@visualaid/core/explainer/v2';export default api;\n");
const api=(await import(pathToFileURL(join(out,'public-import.mjs')).href)).default;
const hash=b=>createHash('sha256').update(b).digest('hex');
const assets={};for(const k of ['runtime','style','store'])assets[k]=hash(await readFile(fileURLToPath(api.assets[k])));
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${api.assets.style}"><div id="slot"></div><script src="${api.assets.store}"></script><script src="${api.assets.runtime}"></script>`;
await writeFile(join(out,'harness.html'),html);
const {chromium}=await import(pathToFileURL(resolve(args.playwright)).href);
const browser=await chromium.launch({executablePath:resolve(args.chromium),args:['--disable-background-networking','--disable-breakpad','--disable-crash-reporter']});
const result={suiteVersion:'1.1',group:'font-canvas-privacy',environment:{node:process.version,chromium:browser.version(),width:390},assets,cases:[],fatalCount:0};
const settle=p=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
const add=(e,checks,counts={})=>{e.observations.push({checks,counts});for(const [k,v]of Object.entries(checks))if(!v)e.failedChecks[k]=(e.failedChecks[k]??0)+1;};
async function open(mode='normal') {
  const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:390,height:900},reducedMotion:'reduce',deviceScaleFactor:1});
  let errors=0,forbidden=0;
  await context.route('**/*',r=>/^(file|data):/.test(r.request().url())?r.continue():(forbidden++,r.abort()));
  if(mode!=='normal')await context.addInitScript(mode=>{
    // Playwright init scripts also run in child frames. Keep the independent oracle
    // realm pristine; only the product's main realm receives the fault injection.
    if(window!==window.top)return;
    if(mode==='null') {const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...rest){return kind==='2d'?null:native.call(this,kind,...rest);};}
    else if(mode==='throw')CanvasRenderingContext2D.prototype.getImageData=function(){throw new DOMException('Synthetic unavailable readback','SecurityError');};
    else if(mode==='transparent')CanvasRenderingContext2D.prototype.getImageData=function(x,y,w,h){return new ImageData(w,h);};
  },mode);
  const page=await context.newPage();page.on('pageerror',()=>errors++);await page.goto(pathToFileURL(join(out,'harness.html')).href);
  await page.evaluate(async()=>{const f=document.createElement('iframe');f.style.display='none';document.body.append(f);window.chartOracleFrame=f;});
  return {page,context,tally:()=>({errors,forbidden})};
}
function prepare(test) {
  const input=wire(test),host=api.createExplainerHost(input.brief),compiled=host.compile(input.draft);
  if(compiled.outcome!=='visual')return {compiled};
  const release=host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic protocol only',sourceFit:'checked',pixels:'checked',instruction:'checked'});
  const reopen=host.reopen(host.archive(release));
  return {host,compiled,reopen,human:host.render(compiled),writer:host.authorPreview(reopen.release)};
}
async function mount(page,projection) {await page.evaluate(p=>{window.chartAuthorHandle=VisualAidExplainerV2.mount(document.querySelector('#slot'),p);},projection);await settle(page);}
async function unmount(page){await page.evaluate(()=>chartAuthorHandle.destroy());}
// Differential paint from the actual attached name: snapshots stay in process memory only.
// No screenshot/PNG/DOM/AX artifact is saved or included in result.json.
async function actualPaint(page,selector,index=0) {
  const node=page.locator(selector).nth(index);
  if(!await node.count())return {present:false,changedPixels:-1};
  await node.evaluate(n=>n.scrollIntoView({block:'center',inline:'center'}));const box=await node.boundingBox();
  if(!box)return {present:false,changedPixels:-1};
  const clip={x:Math.max(0,Math.floor(box.x)-2),y:Math.max(0,Math.floor(box.y)-2),width:Math.max(1,Math.ceil(box.width)+5),height:Math.max(1,Math.ceil(box.height)+5)};
  const a=await page.screenshot({clip,animations:'disabled'});
  const original=await node.evaluate(n=>({value:n.style.getPropertyValue('visibility'),priority:n.style.getPropertyPriority('visibility')}));
  let b;
  try {await node.evaluate(n=>n.style.visibility='hidden');b=await page.screenshot({clip,animations:'disabled'});}
  finally {await node.evaluate((n,old)=>old.value?n.style.setProperty('visibility',old.value,old.priority):n.style.removeProperty('visibility'),original);}
  const changedPixels=await page.evaluate(async({a,b})=>{
    const decode=s=>createImageBitmap(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],{type:'image/png'}));
    const [p,q]=await Promise.all([decode(a),decode(b)]),c=chartOracleFrame.contentDocument.createElement('canvas');c.width=p.width;c.height=p.height;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(p,0,0);const x=ctx.getImageData(0,0,c.width,c.height).data;
    ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(q,0,0);const y=ctx.getImageData(0,0,c.width,c.height).data;
    let delta=0;for(let i=0;i<x.length;i+=4)if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])delta++;
    p.close();q.close();return delta;
  },{a:a.toString('base64'),b:b.toString('base64')});
  return {present:true,positiveBox:box.width>0,changedPixels};
}
try {
  for(const id of ['braille-blank','zero-width-blank','invisible-separator','cross-script-a','cross-script-o']) {
    const test=cases.find(t=>t.id===id),e={id:`font-change-${id}`,observations:[],failedChecks:{}};result.cases.push(e);
    const p=prepare(test);add(e,{publicCompileVisual:p.compiled.outcome==='visual',publicArchiveReopen:p.reopen?.ok===true});if(!p.human)continue;
    const {page,context,tally}=await open();
    try{
      for(const [journey,projection] of Object.entries({humanPreview:p.human,archiveReopenedWriter:p.writer})) {
      await mount(page,projection);
      await page.evaluate(()=>window.chartInitialHandle=window.chartAuthorHandle);
      const sequence=[];
      for(const font of ['system-ui','Unifont','system-ui']) {
        // Change only inherited theme after mount; no projection or stored-state edits.
        await page.evaluate(font=>document.querySelector('.vax2').style.setProperty('--sans',font==='Unifont'?'"Unifont", system-ui, sans-serif':'system-ui, sans-serif'),font);await settle(page);
        for(const stage of ['overview','focus']) {
          const select=page.locator(selectors.stage);await select.focus();await select.press(stage==='overview'?'Home':'End');await settle(page);
          const m=await page.evaluate(authorObservation,{test,selectors});
          const original=await page.evaluate(measure,{test,selectors});
          const key=await actualPaint(page,selectors.figure+' '+selectors.keyName);
          const svg=await actualPaint(page,selectors.figure+' '+selectors.direct);
          const control=await actualPaint(page,selectors.figure+' '+selectors.keyName,1);
          add(e,{...m.checks,...original.checks,samePublicHandleAcrossFontChanges:await page.evaluate(()=>chartInitialHandle===chartAuthorHandle),actualNamePaintQualified:control.changedPixels>0,canvasBlankAgreesWithActualKey:(m.counts.firstNameInk===0)===(key.changedPixels===0)},{journey,font,stage,...m.counts,keyPaint:key.changedPixels,svgPaint:svg.changedPixels,positiveKeyBox:key.positiveBox?1:0,controlPaint:control.changedPixels});
          sequence.push({font,stage,blank:m.counts.blankNames,ink:m.counts.firstNameInk});
        }
      }
      add(e,{fontReturnRemeasured:sequence[0].blank===sequence[4].blank&&sequence[0].ink===sequence[4].ink,
        fontTransitionWitness:id!=='braille-blank'||sequence[0].blank===1&&sequence[2].blank===0&&sequence[4].blank===1},{journey});
      await unmount(page);
      }
    }catch{add(e,{supplementalJourneyCompleted:false});}
    finally{const t=tally();add(e,{noPageErrors:t.errors===0,noForbiddenRequests:t.forbidden===0},t);await context.close();}
  }
  for(const mode of ['null','throw','transparent'])for(const id of ['ordinary','braille-blank']) {
    const test={...cases.find(t=>t.id===id),unavailableCanvas:mode},e={id:`canvas-${mode}-${id}`,observations:[],failedChecks:{}};result.cases.push(e);
    const p=prepare(test),{page,context,tally}=await open(mode);
    try{
      add(e,{publicCompileVisual:p.compiled.outcome==='visual',publicArchiveReopen:p.reopen?.ok===true});
      for(const [journey,projection]of Object.entries({humanPreview:p.human,archiveReopenedWriter:p.writer})) {
        await mount(page,projection);
        for(const stage of ['overview','focus']) {
          const select=page.locator(selectors.stage);await select.focus();await select.press(stage==='overview'?'Home':'End');await settle(page);
          const m=await page.evaluate(authorObservation,{test,selectors}),original=await page.evaluate(measure,{test,selectors});
          add(e,{...m.checks,...original.checks},{journey,stage,...m.counts});
        }
        await unmount(page);
      }
    }catch{add(e,{supplementalJourneyCompleted:false});}
    finally{const t=tally();add(e,{noPageErrors:t.errors===0,noForbiddenRequests:t.forbidden===0},t);await context.close();}
  }
  for(const permission of ['deny','unknown']) {
    const canary=`HUMAN_ONLY_CANARY_SABLE_${permission.toUpperCase()}`,test={...cases.find(t=>t.id==='ordinary'),id:`privacy-${permission}`,names:[canary,'Public category']};test.values=[60,48];
    const e={id:test.id,observations:[],failedChecks:{}};result.cases.push(e);
    const {brief,draft}=wire(test);
    brief.sources=[{id:'synthetic-evidence',status:'checked',label:'Synthetic source for permission-boundary testing',locator:'urn:synthetic:chart-permission-control',revision:'fixture-1'}];
    Object.assign(brief.claims.find(c=>c.id==='name-0'),{modelInput:permission,scope:'source-backed',sources:['synthetic-evidence']});
    const host=api.createExplainerHost(brief),compiled=host.compile(draft),safe=host.authorPreview(compiled),human=host.render(compiled);
    const safeNode=[host.authorBrief(),compiled,safe];
    add(e,{publicCompileVisual:compiled.outcome==='visual',noCanaryInModelFacingPublicJSON:!JSON.stringify(safeNode).includes(canary),humanProjectionRetainsExactCanary:JSON.stringify(human).includes(canary),writerProjectionAudience:safe.audience==='writer'});
    const release=host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic privacy protocol',sourceFit:'checked',pixels:'checked',instruction:'checked'}),reopen=host.reopen(host.archive(release));
    add(e,{archiveReopen:reopen.ok,noCanaryInReopenedWriterProjection:!JSON.stringify(host.authorPreview(reopen.release)).includes(canary)});
    const {page,context,tally}=await open();
    try{
      for(const [journey,projection]of Object.entries({humanPreview:human,writerPreview:safe,archiveReopenedWriter:host.authorPreview(reopen.release)})) {
        await mount(page,projection);
        const ok=await page.evaluate(({canary,writer})=>{
          const observation=chartAuthorHandle.inspect(),body=document.querySelector('#slot').textContent;
          return {noCanaryInPublicInspect:!JSON.stringify(observation).includes(canary),noCanaryInPublicState:!JSON.stringify(chartAuthorHandle.snapshot()).includes(canary),mountedPermissionBoundary:writer?!body.includes(canary):body.includes(canary)};
        },{canary,writer:projection.audience==='writer'});
        add(e,ok,{journey});await unmount(page);
      }
    }catch{add(e,{supplementalJourneyCompleted:false});}
    finally{const t=tally();add(e,{noPageErrors:t.errors===0,noForbiddenRequests:t.forbidden===0},t);await context.close();}
  }
}catch{result.fatalCount++;}
finally{await browser.close();}
const failed=result.cases.filter(c=>Object.keys(c.failedChecks).length);
result.counts={cases:result.cases.length,passedCases:result.cases.length-failed.length,failedCases:failed.length,failedAssertions:result.cases.reduce((n,c)=>n+Object.values(c.failedChecks).reduce((a,b)=>a+b,0),0)};
result.counts.compatibilityFailures=result.cases.reduce((n,c)=>n+(c.failedChecks.supplementalJourneyCompleted??0)+(c.failedChecks.actualNamePaintQualified??0)+(c.failedChecks.canvasBlankAgreesWithActualKey??0)+(c.failedChecks.fontTransitionWitness??0),0);
result.exitCode=result.fatalCount||result.counts.compatibilityFailures?2:failed.length?1:0;
await writeFile(join(out,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({counts:result.counts,fatalCount:result.fatalCount,exitCode:result.exitCode}));process.exitCode=result.exitCode;
