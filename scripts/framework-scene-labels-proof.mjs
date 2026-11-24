import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const proof=resolve(process.argv[2]??'.visualaid-build/proof/framework-scene-labels');
const hostDir=resolve(process.env.VAX2_PROOF_HOST??'.visualaid-build/host');
const consumer=join(hostDir,'scene-labels-consumer');
await mkdir(consumer,{recursive:true});
// Start a new package scope so Node cannot resolve the repo's self-reference.
await writeFile(join(consumer,'package.json'),'{"private":true}\n');
const entry=join(consumer,'public.mjs');
await writeFile(entry,'export { createExplainerHost, assets } from "@visualaid/core/explainer/v2";\n');
const {createExplainerHost,assets}=await import(pathToFileURL(entry).href);
assert.equal(fileURLToPath(assets.runtime),join(hostDir,'node_modules/@visualaid/core/src/explainer/v2/runtime.js'));
await mkdir(proof,{recursive:true});
for(const [key,name] of [['runtime','runtime.js'],['style','style.css'],['store','store.cjs']]) await copyFile(fileURLToPath(assets[key]),join(proof,name));
await copyFile(new URL('../framework-consumer/reader.js',import.meta.url),join(proof,'reader.js'));

// Coder's frozen 28686bc repro, including its anchors, stations, names and arrow.
const original=[
  {id:'one',name:'Long receiving station',move:[20,110],labelAt:[0,100]},
  {id:'two',name:'Dispatch checkpoint',move:[105,110],labelAt:[85,100]},
  {id:'three',name:'A very long eastern dispatch station label',move:[645,110],labelAt:[650,100]}
];
function fixture(parts, size=[700,300], destinations=['one','three']) {
  const claims=[];
  function claim(id,text) { claims.push({id,text,scope:'illustrative',sources:[],modelInput:'allow'});return id; }
  const entities=parts.map(({id,name})=>({id,label:claim(`${id}-name`,name),description:claim(`${id}-desc`,`${name} is an invented station.`)}));
  const [from,to]=destinations;
  const brief={version:2,id:'route',title:'Fictional depot',objective:'Locate stations.',task:{id:'route',need:'process',prompt:'Locate stations.',
    keep:{entities:parts.map(p=>p.id),relationships:['route-link'],claims:[]}},policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},
    sources:[],claims,entities,relationships:[{id:'route-link',kind:'flow',from,to,claim:claim('route-claim','The intake connects to the east station.')}]};
  const draft={version:2,task:'route',mode:'visual',rationale:'Show locations of fictional stations.',views:[{id:'depot',type:'scene',size,caption:claim('caption','A fictional route.'),
    symbols:{station:{shape:{type:'rect',width:40,height:20},anchors:{in:[0,.5],out:[1,.5]}}},
    objects:parts.map(({id,move,labelAt})=>({id,entity:id,symbol:'station',transform:{move},labelAt})),
    relations:[{relation:'route-link',from:{object:from,anchor:'out'},to:{object:to,anchor:'in'}}]}],
    stages:[['overview','Overview',[]],['east','East',[to]],['receiving','Receiving',[from]]].map(([id,label,entities])=>({id,label:claim(`${id}-label`,label),note:claim(`${id}-note`,`${label} in the depot.`),entities,relations:[]}))};
  return {brief,draft};
}
const regressionOnly=process.env.VAX2_LABEL_REGRESSION_ONLY==='1';
const review=revision=>({revision,reviewer:'Synthetic browser fixture',sourceFit:'checked',pixels:'checked',instruction:'checked'});
async function pageFile(name,projection) {
  assert.deepEqual(projection.media,[]);
  const json=JSON.stringify({projection}).replaceAll('<','\\u003c');
  await writeFile(join(proof,`${name}.html`),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="style.css"><style>body{margin:16px;font:16px system-ui}main{max-width:1160px;margin:auto}</style>
<main><button id="offer">Open aid</button> <button id="save">Save draft</button> <button id="close">Close aid</button><p id="status" role="status"></p><div id="slot"></div></main>
<script type="application/json" id="host-data">${json}</script><script src="store.cjs"></script><script src="runtime.js"></script><script src="reader.js"></script></html>`);
}
const {brief,draft}=fixture(original), host=createExplainerHost(brief), compiled=host.compile(draft);
const legacyURL=new URL('../tests/scene-labels-legacy-4edbe31.json',import.meta.url);
const arrowDraft=structuredClone(draft);
arrowDraft.views[0].objects[0].labelAt=[615,118];
arrowDraft.views[0].objects[1].labelAt=[545,118];
if (process.env.VAX2_CAPTURE_LABEL_ARCHIVE==='1') {
  const conflict=host.compile(arrowDraft);assert.equal(conflict.outcome,'visual');
  await writeFile(legacyURL,JSON.stringify(host.archive(host.approve(conflict,review(conflict.artifact.revision))))+'\n');
}
assert.equal(compiled.outcome,'visual',JSON.stringify(compiled.diagnostics));
await pageFile('collision',host.authorPreview(compiled));
await pageFile('released',host.render(host.approve(compiled,review(compiled.artifact.revision))));
const archive=JSON.parse(await readFile(legacyURL,'utf8'));
const reopened=createExplainerHost(brief), old=reopened.reopen(archive);
assert(old.ok,JSON.stringify(old));
assert.deepEqual(reopened.archive(old.release),archive);
await pageFile('legacy',reopened.render(old.release));
await pageFile('legacy-writer',reopened.authorPreview(old.release));
const repair=reopened.revise(old.release,archive.revision,draft);assert.equal(repair.outcome,'visual');
assert.equal(repair.artifact.parent,archive.revision);
await pageFile('repaired',reopened.authorPreview(repair));
async function synthetic(name,parts,change=()=>{}) {
  const {brief,draft}=fixture(parts);change(draft);const host=createExplainerHost(brief), c=host.compile(draft);
  assert.equal(c.outcome,'visual',JSON.stringify(c.diagnostics));
  await pageFile(name,host.authorPreview(c));
}
const tight=[{...original[0],name:'iiiiiiiiiiii',labelAt:[20,80]},{...original[1],name:'111',labelAt:[95,80]},original[2]];
await synthetic('tight',tight);
await synthetic('key-chain',[
  {...original[0],labelAt:[90,100]}, {...original[1],labelAt:[175,100]},
  {...original[2],name:'Reserve the eastern dock',labelAt:[0,77]}
]);
await synthetic('same-anchor',original,d=>{d.views[0].objects[1].labelAt=[15,100];});
await synthetic('foreign-anchor',original,d=>{d.views[0].objects[0].labelAt=[0,70];d.views[0].objects[1].labelAt=[180,170];d.views[0].objects[2].labelAt=[108,115];});
await synthetic('foreign-key',[original[0],{...original[1],move:[8,82]},original[2]]);
await synthetic('review-crossing',original,d=>{
  d.views[0].objects[0].labelAt=[0,127];d.views[0].objects[1].labelAt=[180,170];d.views[0].objects[2].labelAt=[600,127];
});
// Test the existing public grammar limit with 80 authored objects, not 80 entities.
const denseFixture=fixture(original,[1600,1400]);
for (let i=4;i<=80;i++) {
  const x=[10,110,630,730][i%4], y=190+60*Math.floor((i-4)/4);
  denseFixture.draft.views[0].objects.push({id:`station-${i}`,entity:'one',symbol:'station',transform:{move:[x,y+10]},labelAt:[x,y]});
}
const denseHost=createExplainerHost(denseFixture.brief), dense=denseHost.compile(denseFixture.draft);
assert.equal(dense.outcome,'visual',JSON.stringify(dense.diagnostics));
await pageFile('dense',denseHost.authorPreview(dense));
const tooMany=structuredClone(denseFixture.draft);
const denseView=tooMany.views[0];
for(let i=81;i<=101;i++) denseView.objects.push({...denseView.objects.at(-1),id:`station-${i}`});
assert.equal(denseHost.compile(tooMany).outcome,'invalid');
assert.equal(denseHost.compile(tooMany).diagnostics[0].code,'resource-limit');
// Renderer-only future-size stress: the public proposal schema cannot author 100+ objects.
// Feed the public mount contract a synthetic larger version of the public projection.
const stress=structuredClone(denseHost.authorPreview(dense)), stressView=stress.spec.views[0];
stressView.size=[2000,13000];
for(let i=81;i<=1001;i++) {
  const x=i===1000 ? 1000 : i===1001 ? 1100 : 10+310*(i%5), y=i>=1000 ? 155 : 1460+60*Math.floor((i-81)/5);
  stressView.objects.push({...stressView.objects[0],id:`station-${i}`,matrix:[1,0,0,1,x,y+10],labelAt:[x,y]});
}
await pageFile('stress',stress);

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE??`${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const browser=await chromium.launch({args:['--host-resolver-rules=MAP * ~NOTFOUND']});
const report={compiled:compiled.outcome,views:{},failures:[],pageErrors:[]};
const check=(where,fn)=>{try{fn();}catch(e){report.failures.push(`${where}: ${e.message}`);}};
const settle=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
const button=(page,name)=>page.getByRole('button',{name,exact:true});
async function open(page) { await button(page,'Open aid').click(); await settle(page); }
async function newPage(width,name,setup={}) {
  const page=await browser.newPage({viewport:{width,height:900},offline:true,reducedMotion:'reduce'});
  await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
  page.on('pageerror',e=>report.pageErrors.push(String(e)));
  await page.goto(pathToFileURL(join(proof,`${name}.html`)).href);
  await page.evaluate(({font,dir,hidden,unsupported})=>{
    document.body.style.setProperty('--sans',font??'system-ui');document.documentElement.dir=dir??'ltr';
    document.querySelector('#slot').hidden=!!hidden;
    if (unsupported) SVGGraphicsElement.prototype.getBBox=()=>({x:0,y:0,width:0,height:0});
  },setup);
  return page;
}
async function measure(page,key) {
  return report.views[key]=await page.locator('[data-view=depot]').evaluate(fig=>{
    const rail=fig.querySelector('.vax2-rail'), svg=rail.querySelector('svg');
    const rect=n=>{const b=n.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom];};
    const shown=n=>n?.checkVisibility({visibilityProperty:true,opacityProperty:true});
    const names=[...svg.querySelectorAll('text.vax2-label')].filter(shown).map(n=>({id:n.dataset.entity,text:n.textContent,box:rect(n),at:[+n.getAttribute('x'),+n.getAttribute('y')],focused:n.hasAttribute('data-focused')}));
    const badges=[...svg.querySelectorAll('.vax2-scene-badge')].filter(shown).map(n=>{
      const glyph=n.querySelector('text');
      return {id:n.dataset.entity,object:n.dataset.labelObject,text:n.textContent,box:rect(n.querySelector('rect')),glyph:rect(glyph),
        at:[+glyph.getAttribute('x'),+glyph.getAttribute('y')],px:parseFloat(getComputedStyle(glyph).fontSize)*svg.getScreenCTM().a,focused:n.hasAttribute('data-focused')};
    });
    const keys=[...fig.querySelectorAll('.vax2-scene-key li')].filter(shown).map(n=>({id:n.dataset.entity,object:n.dataset.labelObject,key:n.querySelector('[data-key]').textContent,
      name:n.querySelector('strong').textContent,description:n.querySelector('[data-description]').textContent,focused:n.hasAttribute('data-focused')}));
    const parts=[...svg.querySelectorAll('[data-object]')].map(n=>{const t=n.transform.baseVal.getItem(0).matrix;return [n.dataset.object,n.dataset.entity,t.e,t.f];});
    return {names,badges,keys,parts,route:svg.querySelector('.vax2-route').getAttribute('points'),arrow:svg.querySelector('.vax2-arrow').getAttribute('points'),
      viewBox:svg.getAttribute('viewBox'),scale:svg.getScreenCTM()?.a,scroll:rail.scrollLeft,maxScroll:rail.scrollWidth-rail.clientWidth,railDir:rail.dir,
      width:document.documentElement.scrollWidth,viewport:innerWidth,active:document.activeElement?.className,activeTag:document.activeElement?.tagName,detailsOpen:fig.querySelector('details').open,
      fallback:shown(fig.querySelector('.vax2-scene-alternative'))?fig.querySelector('.vax2-scene-alternative').innerText:'',
      advisory:shown(fig.querySelector('.vax2-scene-review'))?fig.querySelector('.vax2-scene-review').innerText:'',inspection:window.frameworkFixture.inspect()?.labels?.[0]};
  });
}
const overlap=([l,t,r,b],[L,T,R,B])=>Math.max(0,Math.min(r,R)-Math.max(l,L))*Math.max(0,Math.min(b,B)-Math.max(t,T));
function clear(key,m) {
  const d=(m.scale??1)*2;
  const shown=[...m.names.map(({id,box:[l,t,r,b]})=>[id,[l-d,t-d,r+d,b+d]]),...m.badges.map(({id,box})=>[id,box])];
  const hits=shown.flatMap(([a,A],i)=>shown.slice(i+1).map(([b,B])=>[a,b,+overlap(A,B).toFixed(2)]).filter(x=>x[2]>0));
  m.overlaps=hits;
  check(key,()=>assert.deepEqual(hits,[],'displayed name/key overlap (pair and CSS px²): '+JSON.stringify(hits)));
}
function collision(key,m) {
  clear(key,m);
  check(key,()=>{
    assert.deepEqual(m.badges.map(b=>[b.id,b.object,b.text]),[['one','one','K1'],['two','two','K2']]);
    assert.deepEqual(m.badges.map(b=>b.at),original.slice(0,2).map(p=>p.labelAt));
    assert.deepEqual(m.keys.map(k=>[k.id,k.object,k.key,k.name,k.description]),original.slice(0,2).map((p,i)=>[p.id,p.id,`K${i+1}`,p.name,`${p.name} is an invented station.`]));
    assert.deepEqual(m.names.map(n=>[n.id,n.text,n.at]),original.slice(2).map(p=>[p.id,p.name,p.labelAt]));
    assert.deepEqual(m.parts,original.map(p=>[p.id,p.id,...p.move]));
    assert.equal(m.route,'60,120 645,120');assert.equal(m.arrow,'645,120 634,124 634,116');
    assert.equal(m.railDir,'ltr');assert.equal(m.width,m.viewport);assert.equal(m.detailsOpen,false);
  });
}
try {
  for(const width of [1440,390,320]) for(const font of ['system-ui','serif','monospace']) for(const dir of ['ltr','rtl']) {
    const key=`${width}-${font}-${dir}`, page=await newPage(width,'collision',{font,dir});
    await open(page);
    const m=await measure(page,key);collision(key,m);
    if(font==='system-ui'||width===390) await page.locator('figure').screenshot({path:join(proof,`${key}.png`)});
    console.log(`${key}: overlap=${JSON.stringify(m.overlaps)} displayed keys=${m.keys.map(k=>`${k.key}=${k.name}`).join('; ')||'none'}`);
    await page.close();
  }
  if (!regressionOnly) await additionalProof();
  check('no browser errors',()=>assert.deepEqual(report.pageErrors,[]));
} finally {
  await browser.close();
  await writeFile(join(proof,'readback.json'),JSON.stringify(report,null,2));
}
async function additionalProof() {
  for(const width of [390,1440]) {
    const p=await newPage(width,'tight',{font:'serif',dir:'rtl'});await open(p);
    const key=`dynamic-${width}`;
    const clean=await measure(p,`${key}-serif`);clear(key,clean);
    check(key,()=>{assert.equal(clean.inspection?.mode,'direct');assert.deepEqual(clean.inspection.findings,[]);assert.deepEqual(clean.names.map(n=>n.text),tight.map(o=>o.name));assert.equal(clean.keys.length,0);});
    await p.locator('figure').screenshot({path:join(proof,`${key}-clean.png`)});
    const select=p.getByLabel('Focus of the view');await select.focus();
    await p.evaluate(()=>{
      const proto=SVGGraphicsElement.prototype, bbox=proto.getBBox;
      window.measurementCalls=0;proto.getBBox=function(){window.measurementCalls++;return bbox.call(this);};
    });
    const font=async f=>{await p.evaluate(f=>document.body.style.setProperty('--sans',f),f);await settle(p);};
    await font('monospace');
    const wide=await measure(p,`${key}-mono`);clear(key,wide);
    check(key,()=>{assert.equal(wide.inspection?.mode,'keyed');assert.deepEqual(wide.keys.map(k=>[k.id,k.key,k.name]),[['one','K1','iiiiiiiiiiii'],['two','K2','111']]);});
    await select.press('ArrowDown');await select.press('ArrowDown');await settle(p);
    const focus=await measure(p,`${key}-focus`);clear(key,focus);
    check(key,()=>{assert.equal(focus.viewBox,wide.viewBox);assert.equal(focus.keys.find(k=>k.id==='one')?.focused,true);
      assert.equal(focus.badges.find(b=>b.id==='one')?.focused,true);assert.equal(focus.activeTag,'SELECT');});
    await p.locator('figure').screenshot({path:join(proof,`${key}-focused.png`)});
    await font('serif');
    const again=await measure(p,`${key}-serif-again`);clear(key,again);
    check(key,()=>{assert.equal(again.inspection?.mode,'direct');assert.equal(again.viewBox,clean.viewBox);assert.deepEqual(again.parts,clean.parts);
      assert.equal(again.names.find(n=>n.id==='one')?.focused,true);assert.equal(again.activeTag,'SELECT');});
    await p.waitForTimeout(200);const first=await p.evaluate(()=>window.measurementCalls);
    await p.waitForTimeout(350);const last=await p.evaluate(()=>window.measurementCalls);
    report.views[`${key}-observer`]={first,last};check(key,()=>{assert(first>0&&first<200);assert.equal(last,first);});
    await p.close();
  }
  const weights=await newPage(390,'tight',{font:'ProofWidths, serif'});
  await weights.addStyleTag({content:`@font-face {font-family:ProofWidths;src:local("Liberation Serif");font-weight:650}
    @font-face {font-family:ProofWidths;src:local("DejaVu Sans Mono");font-weight:800}`});
  await weights.evaluate(async()=>{await Promise.all([document.fonts.load('650 14px ProofWidths'),document.fonts.load('800 14px ProofWidths')]);});
  await open(weights);
  const different=await weights.locator('.vax2-scene-probes').evaluate(g=>[...g.children].slice(0,2).map(n=>n.getBBox().width));
  const plain=await measure(weights,'different-weights-overview');
  await weights.getByLabel('Focus of the view').selectOption('receiving');await settle(weights);
  const bold=await measure(weights,'different-weights-focused');clear('weights',plain);clear('weights',bold);
  report.views['different-weights-widths']=different;
  check('different focus widths',()=>{assert(different[1]-different[0]>30);assert.equal(plain.inspection.mode,'keyed');assert.equal(plain.viewBox,bold.viewBox);assert.deepEqual(plain.inspection.keyed,bold.inspection.keyed);});
  await weights.close();

  const hidden=await newPage(320,'collision',{hidden:true});await open(hidden);
  const notVisible=await measure(hidden,'hidden');
  check('hidden',()=>{assert.equal(notVisible.inspection?.measured,false);assert.equal(notVisible.inspection?.mode,'unmeasured');});
  await hidden.locator('#slot').evaluate(n=>n.hidden=false);await settle(hidden);
  collision('revealed',await measure(hidden,'revealed'));
  await hidden.evaluate(()=>document.querySelector('#slot').style.visibility='hidden');await settle(hidden);
  const visibility=await measure(hidden,'visibility-hidden');check('visibility hidden',()=>assert.equal(visibility.inspection?.measured,false));
  await hidden.evaluate(()=>document.querySelector('#slot').style.visibility='visible');await settle(hidden);
  collision('revealed-again',await measure(hidden,'revealed-again'));await hidden.close();
  const unsupported=await newPage(320,'collision',{unsupported:true});await open(unsupported);
  const badMetrics=await measure(unsupported,'unsupported');
  check('unsupported',()=>{assert.equal(badMetrics.inspection?.measured,false);assert.equal(badMetrics.inspection?.mode,'text');assert.match(badMetrics.fallback,/Dispatch checkpoint/);assert.equal(badMetrics.names.length,0);});await unsupported.close();

  for(const [name,kind] of [['legacy-writer','key/arrowhead'],['same-anchor','key/key'],['foreign-anchor','anchor/foreign part'],['foreign-key','key/possible foreign part']]) {
    const p=await newPage(390,name);await open(p);
    const m=await measure(p,name);
    check(name,()=>{assert.equal(m.inspection?.mode,'text');assert.equal(m.inspection?.findings[0].kind,kind);assert.match(m.advisory,/labelAt/);
      assert.equal(m.names.length+m.badges.length+m.keys.length,0);
      for(const part of original) assert(m.fallback.includes(`${part.name} is an invented station.`));
      assert.match(m.fallback,/Long receiving station to A very long eastern dispatch station label/);
    });
    await p.locator('figure').screenshot({path:join(proof,`${name}.png`)});await p.close();
  }
  const p=await newPage(320,'review-crossing');await open(p);
  const crossed=await measure(p,'review-crossing');clear('review-crossing',crossed);
  check('review crossing',()=>{assert.equal(crossed.inspection?.mode,'direct');assert.equal(crossed.names.length,3);
    assert.deepEqual(new Set(crossed.inspection.findings.map(f=>f.kind)),new Set(['name/possible foreign part','name/route','name/arrowhead']));assert.match(crossed.advisory,/Intentional overlaps may be fine/);
  });await p.locator('figure').screenshot({path:join(proof,'review-crossing.png')});await p.close();
  const chain=await newPage(390,'key-chain');await open(chain);
  const chainResult=await measure(chain,'key-chain');clear('key-chain',chainResult);
  check('key chain',()=>assert.deepEqual(chainResult.keys.map(k=>k.key),['K1','K2','K3']));await chain.close();

  const repaired=await newPage(390,'repaired');await open(repaired);
  collision('repaired',await measure(repaired,'repaired'));await repaired.close();
  report.revisions={archive:archive.revision,reopened:old.release.revision,oldStateKey:old.release.stateKey,repair:repair.artifact.revision,parent:repair.artifact.parent};
  for(const name of ['released','legacy']) {
    const p=await newPage(320,name,{dir:'rtl'});await open(p);
    const select=p.getByLabel('Focus of the view'), rail=p.getByRole('region',{name:'Spatial or process view'});
    await select.focus();await select.press('ArrowDown');await select.press('ArrowDown');await settle(p);
    assert.equal(await select.inputValue(),'receiving');
    if(name==='released') {
      await rail.focus();await rail.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.vax2-rail').scrollLeft>0);
      const pan=await measure(p,'released-keyboard-pan');
      check('keyboard pan',()=>{assert(pan.scroll>0);assert.equal(pan.active,'vax2-rail');assert.equal(pan.keys[0].focused,true);});
    }
    await button(p,'Save draft').click();await p.getByText(/Saved and read back/).waitFor();
    const stored=await p.evaluate(()=>window.frameworkFixture.stored());
    await button(p,'Close aid').click();await open(p);
    const reopened=await p.evaluate(()=>window.frameworkFixture.snapshot());
    report.stored??={};report.stored[name]={stored,reopened};
    check(name,()=>{assert.equal(stored.token,'1');assert.equal(stored.value.stage,'receiving');assert.deepEqual(stored.value,reopened);});
    const m=await measure(p,`${name}-reopened`);
    if(name==='released'){ collision(name,m);check(name,()=>assert(m.keys[0].focused&&m.badges[0].focused)); }
    else check(name,()=>{assert.equal(m.inspection?.mode,'text');assert.equal(m.advisory,'');assert.match(m.fallback,/Long receiving station/);});
    await p.locator('figure').screenshot({path:join(proof,`${name}-reopened.png`)});await p.close();
  }
  const large=await newPage(390,'dense');await open(large);
  const d=await measure(large,'dense-80');clear('dense-80',d);
  check('dense 80',()=>{
    assert.equal(d.parts.length,80);assert.equal(d.names.length+d.keys.length,80);assert.equal(d.inspection?.mode,'keyed');assert(d.badges.length>70);
    for(const [i,b] of d.badges.entries()) {
      assert.deepEqual([b.object,b.id,b.text],[d.keys[i].object,d.keys[i].id,d.keys[i].key]);
      assert.equal(denseView.objects[+b.text.slice(1)-1].id,b.object);
    }
  });await large.close();
  const huge=await newPage(390,'stress');await open(huge);
  const s=await measure(huge,'renderer-stress-1001');clear('renderer-stress-1001',s);
  check('renderer stress 1001',()=>{
    assert.equal(s.parts.length,1001);assert.equal(s.names.length+s.keys.length,1001);
    assert.deepEqual(s.badges.slice(-2).map(b=>[b.object,b.text]),[['station-1000','K1000'],['station-1001','K1001']]);
    for(const b of s.badges){assert(b.px>=11.99);assert(b.glyph.every((v,i)=>i<2?v>b.box[i]:v<b.box[i]));}
  });
  if(s.badges.some(b=>b.text==='K1000')) {
    const badge=huge.locator('figure svg .vax2-scene-badge[data-label-object="station-1000"]');
    await badge.evaluate(n=>n.scrollIntoView({block:'center',inline:'center'})); await settle(huge);
    await badge.screenshot({path:join(proof,'stress-K1000.png')});
  }
  await huge.close();
  for(const [k,v] of Object.entries(report.views).slice(18)) {
    if(v.inspection) {
      const keys=v.keys.length<=6 ? v.keys.map(k=>k.key).join(',')||'none' : `${v.keys.length} (${v.keys[0].key}…${v.keys.at(-1).key})`;
      console.log(`${k}: ${v.inspection.mode}; names=${v.names.length}, keys=${keys}; findings=${[...new Set(v.inspection.findings.map(f=>f.kind))].join(',')||'none'}`);
    }
  }
}
if(report.failures.length){ console.error(report.failures.join('\n'));console.error(`${report.failures.length} failures; ${proof}/readback.json`);process.exitCode=1; }
else console.log(`Framework scene labels PASS. ${proof}`);
