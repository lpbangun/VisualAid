#!/usr/bin/env node
// Standalone offline acceptance runner. No installation, source/private-store mutation, or snapshots.
import {mkdir,writeFile,readFile,symlink,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {cases,widths,wire} from './cases.mjs';
import {measure,selectors} from './measure.mjs';
import {authorJourney} from './author-observation.mjs';
const args=Object.fromEntries(process.argv.slice(2).reduce((a,s,i,all)=>i%2?a:[...a,[s.replace(/^--/,''),all[i+1]]],[]));
if(!args.package||!args.playwright||!args.out||!['all','control','regression'].includes(args.group??'all')) {
  console.error('Usage: node run.mjs --package /unpacked/package --playwright /installed/playwright/index.mjs --chromium /installed/chromium --out /new/output --group all|control|regression');process.exit(2);
}
const output=resolve(args.out), pkg=resolve(args.package);
try{await stat(output);console.error('Output must not already exist. Preserve prior runs.');process.exit(2);}catch(e){if(e.code!=='ENOENT')throw e;}
await mkdir(join(output,'node_modules/@visualaid'),{recursive:true});
await symlink(pkg,join(output,'node_modules/@visualaid/core'),'dir');
await writeFile(join(output,'public-import.mjs'),"import * as api from '@visualaid/core/explainer/v2'; export default api;\n");
const customSelectors=args.selectors?JSON.parse(await readFile(resolve(args.selectors),'utf8')):{};
if(Object.keys(customSelectors).some(k=>!(k in selectors))||Object.values(customSelectors).some(v=>typeof v!=='string'||!v))throw new Error('Invalid selector-only adapter');
const activeSelectors={...selectors,...customSelectors};
const results={suiteVersion:'1.1',group:args.group??'all',packageIdentity:{},environment:{},counts:{},cases:[],fatalCount:0};
let browser;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const settle=page=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
function diagnosticUseful(issues,test) {
  return issues.some(d=>typeof d?.code==='string'&&typeof d.path==='string'&&typeof d.message==='string'&&d.message.length>0&&typeof d.repair==='string'&&d.repair.length>0&&/^\/(claims\/0(?:\/text)?|entities\/0(?:\/label)?|datasets\/0\/rows(?:\/[01])?)(?:\/|$)/.test(d.path)&&(test.diagnosticOnly||/blank|visible|empty|invisib|distinct|ambig|duplicat|confus|trim|text length|label|categor/i.test(d.code+' '+d.message)));
}
const addResult=(entry,checks,counts={})=>{
  entry.views.push({checks,counts});
  for(const [key,ok] of Object.entries(checks))if(!ok)entry.failedChecks[key]=(entry.failedChecks[key]??0)+1;
};
try {
  const api=(await import(pathToFileURL(join(output,'public-import.mjs')).href)).default;
  const packageJson=JSON.parse(await readFile(join(pkg,'package.json'),'utf8'));
  results.packageIdentity={name:packageJson.name,version:packageJson.version,packageJsonSha256:hash(await readFile(join(pkg,'package.json'))),assets:{}};
  for(const key of ['runtime','style','store'])results.packageIdentity.assets[key]=hash(await readFile(fileURLToPath(api.assets[key])));
  const {chromium}=await import(pathToFileURL(resolve(args.playwright)).href);
  browser=await chromium.launch({headless:true,...(args.chromium?{executablePath:resolve(args.chromium)}:{}),args:['--disable-background-networking','--disable-breakpad','--disable-crash-reporter']});
  results.environment={node:process.version,chromium:browser.version(),widths,reducedMotion:true,deviceScaleFactor:1};
  const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline synthetic chart identity</title><link rel="stylesheet" href="${api.assets.style}"><body><div id="slot"></div><script src="${api.assets.store}"></script><script src="${api.assets.runtime}"></script></body></html>`;
  await writeFile(join(output,'harness.html'),html);
  for(const test of cases.filter(c=>results.group==='all'||c.group===results.group)) {
    const entry={id:test.id,group:test.group,views:[],failedChecks:{},counts:{}};results.cases.push(entry);
    // Input-shape guard: keeps oversized/duplicate/illegal fixture assumptions out of a purported product failure.
    const fixtureValid=test.names.length>=2&&test.names.length<=16&&new Set(test.names).size===test.names.length&&test.names.every(s=>typeof s==='string'&&s.length<=48&&(test.diagnosticOnly||s.length>0&&s===s.trim()))&&test.values.length===test.names.length&&test.values.every(Number.isFinite);
    addResult(entry,{fixtureInputValid:fixtureValid});
    if(!fixtureValid)continue;
    let host,compiled,issues=[];
    try {const input=wire(test);host=api.createExplainerHost(input.brief);compiled=host.compile(input.draft);issues=compiled.diagnostics??[];}
    catch(e){if(e.issue)issues=[e.issue];else throw e;}
    const diagnostic=diagnosticUseful(issues,test),visual=compiled?.outcome==='visual';
    // Only input-invalid empty/ordinary-space assertions remain at the compiler stage.
    addResult(entry,{compileOrUsefulDiagnostic:visual||(test.diagnosticAlternative&&diagnostic),blankAuthorDiagnostic:!test.diagnosticOnly||diagnostic,fontDependentNamesReachMountedCheck:!test.rasterProbe||test.diagnosticOnly||visual},{diagnostics:issues.length,compiledVisual:visual?1:0});
    if(!visual)continue;
    // Synthetic protocol fixture approval is NOT a human approval of this failing candidate.
    const release=host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic acceptance protocol fixture',sourceFit:'checked',pixels:'checked',instruction:'checked'});
    const reopened=host.reopen(host.archive(release));
    const projection=host.render(release);
    const authorProjections={humanPreview:host.render(compiled),writerPreview:host.authorPreview(compiled),...(reopened.ok?{archiveReopenedWriter:host.authorPreview(reopened.release)}:{})};
    addResult(entry,{archiveReopen:reopened.ok===true&&JSON.stringify(host.render(reopened.release))===JSON.stringify(projection)});
    for(const width of widths) {
      const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,offline:true,reducedMotion:'reduce',serviceWorkers:'block'});
      let pageErrors=0,forbiddenRequests=0;
      await context.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.protocol==='file:'||u.protocol==='data:')return route.continue();
        forbiddenRequests++;return route.abort();
      });
      const page=await context.newPage();page.on('pageerror',()=>pageErrors++);
      try {
        await page.goto(pathToFileURL(join(output,'harness.html')).href);
        await authorJourney(page,{projections:authorProjections,test,selectors:activeSelectors,settle,record:(m,meta)=>addResult(entry,m.checks,{width,...meta,...m.counts})});
        await page.evaluate(({p,S})=>{
          let handle=VisualAidExplainerV2.mount(document.querySelector('#slot'),p),savedIdentity='';
          let record=null,sequence=0;
          const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
          // Caller-owned in-memory adapter implementing the PUBLIC persistence protocol.
          const store={async read(){return structuredClone(record);},async compareAndSwap(key,token,value){if((record?.token??null)!==token)return {status:'conflict'};record={token:String(++sequence),value:structuredClone(value)};return {status:'written',token:record.token};}};
          function identity(){return JSON.stringify([...document.querySelector(S.figure).querySelectorAll(S.marks)].map(m=>[m.dataset.entity,[...m.querySelectorAll('text')].map(t=>t.textContent)]));}
          window.chartSuite={
            remember(){savedIdentity=identity();return true;},sameIdentity(){return savedIdentity===identity();},
            async saveReopen(){
              const expected=handle.snapshot(),write=await handle.save(store,'synthetic-chart',record?.token??null);
              const read=await VisualAidStoreV2.readStored(store,'synthetic-chart');
              const equal=write.ok&&read.ok&&canonical(read.record?.value)===canonical(expected);
              if(!equal)return false;
              handle.destroy();handle=VisualAidExplainerV2.mount(document.querySelector('#slot'),p,{state:read.record.value});
              return canonical(handle.snapshot())===canonical(expected);
            }
          };
        },{p:projection,S:activeSelectors});
        await settle(page);
        await page.evaluate(()=>chartSuite.remember());
        const select=page.locator(activeSelectors.stage);
        // Both initial and nondefault focus, not merely one saved non-overview stage.
        for(const stage of ['overview','focus']) {
          await select.focus();await select.press(stage==='overview'?'Home':'End');await settle(page);
          addResult(entry,{nativeStageSelection:await select.inputValue()===stage,...await page.evaluate(S=>({focusRemainsOnControl:document.activeElement===document.querySelector(S.stage),stageControlLabeled:document.querySelector(S.stage).labels.length>0,identityStableAcrossFocus:chartSuite.sameIdentity()}),activeSelectors)},{width});
          const measured=await page.evaluate(measure,{test,selectors:activeSelectors});
          addResult(entry,measured.checks,{width,...measured.counts});
          const saved=await page.evaluate(()=>chartSuite.saveReopen());await settle(page);
          addResult(entry,{publicSaveReadbackReopen:saved,identityStableAfterReopen:await page.evaluate(()=>chartSuite.sameIdentity())},{width});
          const again=await page.evaluate(measure,{test,selectors:activeSelectors});addResult(entry,again.checks,{width,...again.counts});
        }
        // Resize without re-compiling or rewriting state, then return to the original width.
        const other=width===1280?320:1280;
        for(const resized of [other,width]) {
          await page.setViewportSize({width:resized,height:900});await settle(page);
          const m=await page.evaluate(measure,{test,selectors:activeSelectors});addResult(entry,m.checks,{width:resized,...m.counts});
        }
        // Native keyboard focusability of the published chart region; no synthetic runtime events.
        const rail=page.locator(activeSelectors.figure+' '+activeSelectors.rail);
        await select.focus();
        const tabStops=await page.locator('button,input,select,textarea,a[href],[tabindex]').count();
        for(let i=0;i<=tabStops&&!await rail.evaluate(r=>document.activeElement===r);i++)await page.keyboard.press('Tab');
        addResult(entry,{nativeRailTabReachable:await rail.evaluate(r=>document.activeElement===r)},{width});
        const before=await rail.evaluate(r=>r.scrollLeft);
        const canScroll=await rail.evaluate(r=>r.scrollWidth>r.clientWidth);
        await rail.press('ArrowRight');await settle(page);
        if(canScroll)await page.waitForFunction(({old,S})=>document.querySelector(S.figure).querySelector(S.rail).scrollLeft>old,{old:before,S:activeSelectors},{timeout:5000});
        addResult(entry,{nativeRailFocusable:await rail.evaluate(r=>document.activeElement===r),nativeRailScroll:!canScroll||await rail.evaluate(r=>r.scrollLeft>0)},{width});
      } catch(e) {addResult(entry,{browserJourneyCompleted:false},{width});entry.counts.journeyExceptions=(entry.counts.journeyExceptions??0)+1;}
      finally {addResult(entry,{noPageErrors:pageErrors===0,noForbiddenRequests:forbiddenRequests===0},{width,pageErrors,forbiddenRequests});await context.close();}
    }
  }
} catch(e) {results.fatalCount++;console.error('Harness infrastructure failure (details suppressed to prevent snapshot/data disclosure).');}
finally {await browser?.close();}
const viewCount=results.cases.reduce((n,c)=>n+c.views.length,0);
const failed=results.cases.filter(c=>Object.keys(c.failedChecks).length>0);
results.counts={cases:results.cases.length,passedCases:results.cases.length-failed.length,failedCases:failed.length,aggregateObservations:viewCount,failedAssertions:results.cases.reduce((n,c)=>n+Object.values(c.failedChecks).reduce((a,b)=>a+b,0),0)};
const compatibilityFailures=results.cases.reduce((n,c)=>n+(c.counts.journeyExceptions??0)+(c.failedChecks.fixtureInputValid??0)+(c.failedChecks.instructionRecognized??0),0);
results.counts.compatibilityFailures=compatibilityFailures;
results.exitCode=results.fatalCount||compatibilityFailures?2:failed.length?1:0;
await writeFile(join(output,'result.json'),JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify({group:results.group,...results.counts,fatalCount:results.fatalCount,exitCode:results.exitCode}));
process.exitCode=results.exitCode;
