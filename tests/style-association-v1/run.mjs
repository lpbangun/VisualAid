import {mkdir,readFile,writeFile,symlink,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {cases,fixture} from './fixtures.mjs';
import {installOracle} from './oracle.mjs';
import {contract,expectations} from './expectations.mjs';
const args=Object.fromEntries(process.argv.slice(2).reduce((a,x,i,v)=>i%2?a:[...a,[x.replace(/^--/,''),v[i+1]]],[]));
for(const k of ['package','playwright','chromium','out'])if(!args[k])throw Error(`Missing ${k}`);
const out=resolve(args.out);await mkdir(out,{recursive:false});
await mkdir(join(out,'consumer/node_modules/@visualaid'),{recursive:true});
await symlink(resolve(args.package),join(out,'consumer/node_modules/@visualaid/core'));
await writeFile(join(out,'consumer/entry.mjs'),'export * from "@visualaid/core/explainer/v2";\n');
const api=await import(pathToFileURL(join(out,'consumer/entry.mjs')).href);
const assets={};
for(const k of ['runtime','style','store']) {const b=await readFile(fileURLToPath(api.assets[k]));assets[k]=createHash('sha256').update(b).digest('hex');await copyFile(fileURLToPath(api.assets[k]),join(out,`${k}.${k==='style'?'css':'js'}`));}
await writeFile(join(out,'harness.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><style>body{margin:0;background:#fff}#slot{width:100%}</style><div id="slot"></div><script src="store.js"></script><script src="runtime.js"></script></html>');
const {chromium}=await import(pathToFileURL(resolve(args.playwright)).href);
const browser=await chromium.launch({executablePath:resolve(args.chromium),headless:true,args:['--disable-background-networking','--disable-breakpad','--disable-crash-reporter','--host-resolver-rules=MAP * ~NOTFOUND']});
let network=0,pageErrors=0;
const result={contract,browser:browser.version(),assets,group:args.group??'all',cases:[],network:0,pageErrors:0,infrastructure:0};
const selected=cases.filter(c=>!args.group||args.group==='all'||(args.group==='control'?c.control:!c.control));
function payload(c) {
  const f=fixture(c),host=api.createExplainerHost(f.brief),compiled=host.compile(f.draft);
  if(compiled.outcome!=='visual')throw Error('compile-not-visual');
  const release=host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic protocol only',sourceFit:'checked',pixels:'checked',instruction:'checked'}),archive=host.archive(release),fresh=api.createExplainerHost(f.brief),reopened=fresh.reopen(archive);
  if(!reopened.ok)throw Error('archive-reopen');
  const equal=JSON.stringify(fresh.archive(reopened.release))===JSON.stringify(archive);
  const writer=host.authorPreview(compiled),again=fresh.authorPreview(reopened.release),human=host.render(release);
  const canary=c.permission?f.names[0]:null;
  return {fixture:{...f,...c,canary},writer,again,human,archiveEqual:equal,publicSafe:!canary||!JSON.stringify([host.authorBrief(),compiled,writer,again]).includes(canary),humanRetains:!canary||JSON.stringify(human).includes(canary)};
}
async function open(c,p,projection=p.writer) {
  const context=await browser.newContext({viewport:{width:c.width,height:1000},offline:true,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.route('**/*',r=>/^(file|data):/.test(r.request().url())?r.continue():(network++,r.abort()));
  await context.addInitScript(()=>{
    window.metrics={styles:0,boxes:0,canvas:0,resizes:0};window.fault='';
    const style=window.getComputedStyle,box=SVGGraphicsElement.prototype.getBBox,canvas=HTMLCanvasElement.prototype.getContext;
    window.testNativeStyle=style;
    const relevant=n=>n?.closest?.('.vax2')&&(n.matches?.('text,bdi,.vax2-bar-copy,.vax2-bar-amount,.vax2-bar-badge')||n.closest?.('.vax2-scene-key'));
    window.getComputedStyle=function(n,...a){if(n?.closest?.('.vax2'))window.metrics.styles++;if(relevant(n)&&window.fault==='style-throws')throw Error('synthetic-style-fault');if(relevant(n)&&window.fault==='style-null')return null;return style.call(this,n,...a);};
    SVGGraphicsElement.prototype.getBBox=function(...a){window.metrics.boxes++;if(window.fault==='bbox-throws')throw Error('synthetic-metric-fault');return box.call(this,...a);};
    HTMLCanvasElement.prototype.getContext=function(k,...a){window.metrics.canvas++;if(window.fault==='canvas-null'&&k==='2d')return null;return canvas.call(this,k,...a);};
    window.addEventListener('resize',()=>window.metrics.resizes++);
    window.restoreEvidence=()=>{window.fault='';};
  });
  const page=await context.newPage();page.on('pageerror',()=>pageErrors++);
  await page.goto(pathToFileURL(join(out,'harness.html')).href);
  if(c.stress?.includes('shadow')||c.stress==='shadow')await page.evaluate(async()=>{
    const host=document.createElement('div');document.body.append(host);const shadow=host.attachShadow({mode:'open'}),link=document.createElement('link');link.rel='stylesheet';link.href='style.css';const loaded=new Promise((r,j)=>{link.onload=r;link.onerror=j});shadow.append(link);shadow.append(document.querySelector('#slot'));await loaded;
  });
  await page.evaluate(({f,p})=>{
    window.fixture=f;window.projection=p;window.slot=document.querySelector('#slot')??document.querySelector('div:last-child')?.shadowRoot?.querySelector('#slot');
    const st=document.createElement('style');st.id='host-sheet';(window.slot.getRootNode().head??window.slot.getRootNode()).append(st);window.hostSheet=st;
    if(f.variant==='font')st.sheet.insertRule('.vax2{--sans:Unifont,system-ui,sans-serif}',0);
    if(['style-throws','style-null','bbox-throws','canvas-null'].includes(f.stress))window.fault=f.stress;
    window.handle=VisualAidExplainerV2.mount(window.slot,p);window.initialState=window.handle.snapshot();
  },{f:p.fixture,p:projection});
  await page.evaluate(installOracle);await settle(page);
  return {page,context};
}
async function settle(page){await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(contract.settleMs);}
async function sample(page){return page.evaluate(()=>{try{return window.oracle.read()}catch{return {readThrows:true}}});}
async function mutate(page,c) {
  return page.evaluate(stress=>{
    const root=window.slot.querySelector('.vax2'),kind=window.fixture.kind;
    const svgName=kind==='chart'?'.vax2 svg .vax2-bar-name':'.vax2 svg text[data-label-object]';
    const key=kind==='chart'?'.vax2 .vax2-bar-copy > bdi':'.vax2 .vax2-scene-key strong > bdi';
    const token=kind==='chart'?'.vax2 .vax2-bar-key .vax2-bar-badge':'.vax2 .vax2-scene-token';
    const svgKey=kind==='chart'?'.vax2 svg .vax2-bar-badge text':'.vax2 svg .vax2-scene-badge text';
    const target=`${svgName},${key}`;
    const rules={
      'svg-fill-opacity':`${svgName}{fill-opacity:.01!important;stroke-opacity:0!important}`,
      'svg-transparent':`${svgName}{fill:transparent!important;stroke:transparent!important}`,
      'key-transparent':`${key}{color:transparent!important}`,
      'key-webkit':`${key}{-webkit-text-fill-color:transparent!important}`,
      'key-badge-transparent':`${token}{color:transparent!important}`,
      'svg-badge-transparent':`${svgKey}{fill-opacity:0!important;stroke-opacity:0!important}`,
      'value-transparent':'.vax2 .vax2-bar-amount{color:transparent!important}',
      'low-contrast':`${key}{color:#fafafa!important}`,
      'ancestor-opacity':'.vax2{opacity:.03!important}',
      'ancestor-hidden':'.vax2{visibility:hidden!important}',
      gradient:'.vax2{background-image:linear-gradient(90deg,#fff,#aaa)!important}',
      filter:`${target}{filter:blur(2px)!important}`,
      blend:`${target}{mix-blend-mode:difference!important}`,
      mask:`${target}{mask-image:linear-gradient(black,transparent)!important}`,
      clip:`${target}{clip-path:inset(40%)!important}`,
      theme:'.vax2{--vax2-paper:#fff!important;--vax2-ink:#102030!important;--vax2-neutral:#334455!important}',
      stylesheet:'.vax2{--vax2-paper:#fff!important;--vax2-ink:#102030!important}',
      'transition-reset':'.vax2 *{transition:none!important}',
      shadow:'.vax2{--vax2-paper:#fff!important;--vax2-ink:#102030!important}',
      'insert-paint':`${key}{color:transparent!important}`,
      'adopted-paint':`${key}{color:transparent!important}`,
      'shadow-paint':`${key}{color:transparent!important}`,
      'insert-font':'.vax2{--sans:system-ui,sans-serif!important}',
      transition:`${key}{transition:color .4s linear!important;color:transparent!important}`
    };
    window.beforeAutomatic=window.oracle.automatic().fingerprint;
    window.metrics.resizes=0;window.mutatedAt=performance.now();
    if(['style-throws','style-null','bbox-throws','canvas-null'].includes(stress))window.fault=stress;
    else if(stress==='adopted-paint') {const sheet=new CSSStyleSheet();sheet.replaceSync(rules[stress]);const scope=window.slot.getRootNode();scope.adoptedStyleSheets=[...scope.adoptedStyleSheets,sheet];window.adopted=sheet;}
    else if(['insert-paint','insert-font','shadow-paint'].includes(stress))window.hostSheet.sheet.insertRule(rules[stress],window.hostSheet.sheet.cssRules.length);
    else {const style=document.createElement('style');style.textContent=rules[stress]??'';(window.slot.getRootNode().head??window.slot.getRootNode()).append(style);window.dynamicStyle=style;}
    window.hostPaintWitness=[];
    if(!['transition','insert-font','style-throws','style-null','bbox-throws','canvas-null'].includes(stress)) {
      const sheets=[window.hostSheet.sheet,window.dynamicStyle?.sheet,window.adopted].filter(Boolean);
      for(const sheet of sheets)for(const rule of sheet.cssRules)if(rule.selectorText)for(const n of window.slot.getRootNode().querySelectorAll(rule.selectorText)) {
        for(const prop of rule.style)if(!prop.startsWith('--')&&!prop.startsWith('transition'))window.hostPaintWitness.push({node:n,prop,value:window.testNativeStyle(n).getPropertyValue(prop)});
      }
    }
    let reading;try{reading=window.oracle.read()}catch{reading={readThrows:true}};
    return {reading};
  },c.stress);
}
async function automaticJourney(page,c) {
  // Mutation plus inspect is deliberately NOT used here. Undo the read by using a
  // fresh mount in the caller and apply mutation with read disabled temporarily.
  await page.evaluate(()=>{window.readOracle=window.oracle.read;window.oracle.read=()=>({});});
  await mutate(page,c);
  await page.evaluate(()=>{window.oracle.read=window.readOracle;});
  const start=Date.now();let ok=false;
  try {
    await page.waitForFunction(({stress,ms})=>{
      if(performance.now()-window.mutatedAt>ms)return false;
      const a=window.oracle.automatic(),changed=a.fingerprint!==window.beforeAutomatic;
      const font=stress==='insert-font';
      const fontOK=!font||!window.slot.querySelector('svg .vax2-bar-name')||window.oracle.glyphWitness().blank&&a.notice;
      // For shared failed surfaces a changed author notice is the observable
      // reconciliation. No inspection call may act as the trigger.
      const evidenceFault=['style-throws','style-null','bbox-throws','canvas-null'].includes(stress);
      return fontOK&&(evidenceFault?a.notice&&a.repair:(a.supported&&!font)||changed&&a.notice&&a.repair);
    },{stress:c.stress,ms:contract.automaticMs},{timeout:contract.automaticMs,polling:60});ok=true;
  } catch(e){if(e.name!=='TimeoutError')throw e;}
  return {automatic_converged:ok,elapsedMs:Date.now()-start,withoutResize:await page.evaluate(()=>window.metrics.resizes===0)};
}
async function clear(page) {
  await page.evaluate(()=>{window.restoreEvidence();window.hostPaintWitness=[];window.dynamicStyle?.remove();while(window.hostSheet.sheet.cssRules.length>0)window.hostSheet.sheet.deleteRule(0);if(window.adopted){const root=window.slot.getRootNode();root.adoptedStyleSheets=root.adoptedStyleSheets.filter(s=>s!==window.adopted);}});await settle(page);
}
async function focus(page) {
  const select=page.locator('select');await select.focus();await select.press('End');await settle(page);
  await page.evaluate(()=>{window.initialState=window.handle.snapshot();});
  const r=await sample(page);r.keyboardFocusPreserved=r.focus==='select';
  const rail=page.locator('.vax2-rail');await rail.focus();await rail.press('ArrowRight');
  const railFocus=await page.evaluate(()=>window.slot.getRootNode().activeElement===window.slot.querySelector('.vax2-rail'));
  return {reading:r,railFocus};
}
async function lifecycle(page,c) {
  await page.evaluate(action=>{
    if(action==='destroy')window.handle.destroy();
    else if(action==='remove')window.slot.replaceChildren();
    else {Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));}
  },c.lifecycle);
  await page.waitForTimeout(contract.automaticMs);
  const before=await page.evaluate(()=>({...window.metrics}));await page.waitForTimeout(contract.cleanupQuietMs);
  const after=await page.evaluate(()=>({...window.metrics}));
  const checks={no_repeated_style_work:after.styles===before.styles,no_repeated_measurement_work:after.boxes===before.boxes&&after.canvas===before.canvas};
  if(c.lifecycle==='hidden') {
    await page.evaluate(()=>{delete document.hidden;delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});await settle(page);
    const r=await sample(page);checks.visible_return_safe=!r.readThrows&&r.mapping&&(!r.claimed||r.supported);
  }
  return {checks,styleDelta:after.styles-before.styles,measurementDelta:after.boxes-before.boxes+after.canvas-before.canvas};
}
async function runCase(c) {
  const row={id:c.id,control:!!c.control,observations:[],checks:{},infrastructure:false};let context;
  const record=(phase,r)=>{row.observations.push({phase,...r});for(const [k,v]of Object.entries(expectations(c,phase,r)))row.checks[`${phase}.${k}`]=v;};
  try {
    const p=payload(c);row.checks.archive_equal=p.archiveEqual;row.checks.public_projection_private=p.publicSafe;row.checks.human_preserves_private=p.humanRetains;
    let opened=await open(c,p);context=opened.context;let page=opened.page;
    if(c.permission) {
      for(const [k,projection]of Object.entries({writer:p.writer,human:p.human,again:p.again})) {
        if(k!=='writer'){await context.close();opened=await open(c,p,projection);context=opened.context;page=opened.page;}
        const safe=await page.evaluate(writer=>({domBoundary:window.slot.textContent.includes(window.fixture.canary)!==writer,inspectBoundary:!JSON.stringify([window.handle.inspect(),window.handle.snapshot()]).includes(window.fixture.canary)}),k!=='human');
        row.checks[`${k}.dom_boundary`]=safe.domBoundary;row.checks[`${k}.inspect_boundary`]=safe.inspectBoundary;
        const saved=await page.evaluate(async writer=>{
          let stored=null;const store={read:()=>stored,compareAndSwap:(_key,token,value)=>{if((stored?.token??null)!==token)return {status:'conflict'};stored={token:'1',value:structuredClone(value)};return {status:'written',token:'1'};}};
          const before=window.handle.snapshot(),answer=await window.handle.save(store,'synthetic-state',null);
          if(writer)return !answer.ok&&stored===null&&JSON.stringify(before)===JSON.stringify(window.handle.snapshot());
          const read=await store.read();return answer.ok&&Object.keys(before).every(k=>JSON.stringify(read?.value?.[k])===JSON.stringify(before[k]))&&Object.keys(read?.value??{}).length===Object.keys(before).length&&!JSON.stringify(read).includes(window.fixture.canary);
        },k!=='human');row.checks[`${k}.save_boundary`]=saved;
      }
    } else if(c.lifecycle) {
      const l=await lifecycle(page,c);row.lifecycle=l;Object.assign(row.checks,l.checks);
    } else {
      record('initial',await sample(page));
      if(c.control) {
        if(c.stress){await mutate(page,c);await settle(page);record('safe-themed',await sample(page));}
        const f=await focus(page);record('focus',f.reading);row.checks.keyboard_focus=f.reading.keyboardFocusPreserved&&f.railFocus;
        const snapshot=await page.evaluate(()=>window.handle.snapshot());
        await page.evaluate(p=>{window.handle.destroy();window.projection=p;window.handle=VisualAidExplainerV2.mount(window.slot,p);window.initialState=window.handle.snapshot();},p.again);await settle(page);record('archive-reopened',await sample(page));
        row.checks.state_schema=Object.keys(snapshot).sort().join(',')==='opened,reflection,stage,stateKey,version';
      } else {
        if(c.stress==='insert-font') {const w=await page.evaluate(()=>window.oracle.glyphWitness());row.checks.initial_font_witness=w.qualified&&!w.blank;}
        const m=await mutate(page,c);record('immediate',m.reading);await settle(page);record('settled',await sample(page));
        if(c.stress==='insert-font'){const w=await page.evaluate(()=>window.oracle.glyphWitness());row.checks.changed_font_witness=w.qualified&&w.blank;}
        // The focus change is a genuine public keyboard operation, not a resize.
        if(c.stress!=='ancestor-hidden') {
          const f=await focus(page);record('focus-stressed',f.reading);row.checks.keyboard_focus=f.reading.keyboardFocusPreserved&&f.railFocus;
        } else row.focusJourney='intentionally-hidden-not-focusable';
        await clear(page);
        if(['style-throws','style-null','bbox-throws','canvas-null'].includes(c.stress)) {
          await page.evaluate(()=>{window.handle.destroy();window.handle=VisualAidExplainerV2.mount(window.slot,window.projection);window.initialState=window.handle.snapshot();});await settle(page);
        }
        record('recovered',await sample(page));
        await context.close();opened=await open(c,p,p.again);context=opened.context;page=opened.page;
        const a=await automaticJourney(page,c);row.automatic=a;row.checks.automatic_converged=a.automatic_converged;row.checks.no_unrelated_resize=a.withoutResize;
        record('automatic-final',await sample(page));
      }
    }
  } catch(e) {row.infrastructure=true;row.error=e.name==='Error'&&['compile-not-visual','archive-reopen'].includes(e.message)?e.message:e.name;}
  finally {await context?.close();}
  row.failed=Object.keys(row.checks).filter(k=>!row.checks[k]);row.pass=!row.infrastructure&&!row.failed.length;
  return row;
}
try {
  // Mechanical concurrency only; no model workers or external services.
  const queue=[...selected];await Promise.all(Array.from({length:3},async()=>{while(queue.length){const c=queue.shift(),r=await runCase(c);result.cases.push(r);console.log(JSON.stringify({id:r.id,pass:r.pass,failed:r.failed,infrastructure:r.infrastructure}));}}));
} finally {
  result.cases.sort((a,b)=>selected.findIndex(c=>c.id===a.id)-selected.findIndex(c=>c.id===b.id));
  result.network=network;result.pageErrors=pageErrors;result.infrastructure=result.cases.filter(c=>c.infrastructure).length;
  result.summary={total:result.cases.length,pass:result.cases.filter(c=>c.pass).length,fail:result.cases.filter(c=>!c.pass).length,controls:result.cases.filter(c=>c.control).length,controlsPass:result.cases.filter(c=>c.control&&c.pass).length,failedAssertions:result.cases.reduce((n,c)=>n+c.failed.length,0)};
  await browser.close();await writeFile(join(out,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({summary:result.summary,network,pageErrors,infrastructure:result.infrastructure}));
}
process.exitCode=result.summary.fail||result.network||result.pageErrors?1:0;
