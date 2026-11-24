import assert from 'node:assert/strict';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const proof=resolve(process.argv[2]??'.visualaid-build/proof/framework-scene-edges');
const hostDir=resolve(process.env.VAX2_PROOF_HOST??'.visualaid-build/host');
const entry=join(hostDir,'scene-public.mjs');
await writeFile(entry,'export { createExplainerHost, assets } from "@visualaid/core/explainer/v2";\n');
const {createExplainerHost,assets}=await import(pathToFileURL(entry).href);
const size=[700,300], parts=[
  {id:'left',name:'Intake',move:[1,137],labelAt:[0,128]},
  {id:'top',name:'Étage ↑',move:[260,6],labelAt:[260,1]},
  {id:'right',name:'Shared dispatch checkpoint',move:[653,137],labelAt:[661,128]},
  {id:'bottom',name:'محطة الفرز — ٣',move:[294,264],labelAt:[290,300]}
];
const claims=[];
const claim=(id,text)=>{claims.push({id,text,scope:'illustrative',sources:[],modelInput:'allow'});return id;};
const entities=parts.map(({id,name})=>({id,label:claim(`${id}-name`,name),description:claim(`${id}-desc`,`${name} is a station in the invented depot.`)}));
const relationships=[{id:'dispatch',kind:'flow',from:'left',to:'right',claim:claim('route','An arrow connects intake to the checkpoint without visiting the other stations.')}];
const brief={version:2,id:'parcel-route',title:'A fictional parcel depot',objective:'Trace a parcel from intake to dispatch.',
  task:{id:'parcel-route',need:'process',prompt:'Which stations does the dispatch route connect?',keep:{entities:parts.map(p=>p.id),relationships:['dispatch'],claims:[]}},
  policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},sources:[],claims,entities,relationships};
const draft={version:2,task:'parcel-route',mode:'visual',rationale:'Show how the intake and dispatch stations are connected.',
  views:[{id:'depot',type:'scene',size,caption:'route',symbols:{station:{shape:{type:'rect',width:42,height:20},anchors:{in:[0,.5],out:[1,.5]}}},
    objects:parts.map(({id,move,labelAt})=>({id,entity:id,symbol:'station',transform:{move},labelAt})),
    relations:[{relation:'dispatch',from:{object:'left',anchor:'out'},to:{object:'right',anchor:'in'}}]}],
  stages:[['overview','Overview',[],[]],['checkpoint','Locate dispatch',['right'],[]],['connect','Trace both ends',['left','right'],['dispatch']]]
    .map(([id,label,entities,relations])=>({id,label:claim(`${id}-label`,label),note:claim(`${id}-note`,`${label} in the depot.`),entities,relations}))};
const host=createExplainerHost(brief), compiled=host.compile(draft);
assert.equal(compiled.outcome,'visual',JSON.stringify(compiled.diagnostics));
const writer=host.authorPreview?.(compiled)??host.render(compiled); // public preview on both package revisions
const released=host.render(host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic browser fixture',sourceFit:'checked',pixels:'checked',instruction:'checked'}));
await mkdir(proof,{recursive:true});
for(const [key,name] of [['runtime','runtime.js'],['style','style.css'],['store','store.cjs']]) await copyFile(fileURLToPath(assets[key]),join(proof,name));
await copyFile(new URL('../framework-consumer/reader.js',import.meta.url),join(proof,'reader.js'));
for(const [name,projection] of Object.entries({writer,released})) {
  assert.deepEqual(projection.media,[]);
  const json=JSON.stringify({projection}).replaceAll('<','\\u003c');
  await writeFile(join(proof,`${name}.html`),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fictional depot scene</title><link rel="stylesheet" href="style.css"><style>body{margin:16px;font:16px system-ui}main{max-width:1160px;margin:auto}</style>
<main><button id="offer">Open aid</button> <button id="save">Save draft</button> <button id="close">Close aid</button><p id="status" role="status"></p><div id="slot"></div></main>
<script type="application/json" id="host-data">${json}</script><script src="store.cjs"></script><script src="runtime.js"></script><script src="reader.js"></script></html>`);
}

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE??`${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const browser=await chromium.launch(), readback={views:{},stored:{},pageErrors:[],failures:[]};
const check=(where,fn)=>{try{fn();}catch(e){readback.failures.push(`${where}: ${e.message}`);}};
const settle=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const open=async page=>{ await button(page,'Open aid').click();await page.locator('[data-view=depot]').waitFor();await settle(page); };
async function measure(page,key) {
  const fig=page.locator('[data-view=depot]');
  const m=readback.views[key]=await fig.evaluate(fig=>{
    const rail=fig.querySelector('.vax2-rail'), svg=rail.querySelector('svg'), cue=fig.querySelector('.vax2-rail-cue');
    const rect=n=>{const {left,top,right,bottom}=n.getBoundingClientRect();return {left,top,right,bottom};};
    const left=rect(rail).left+rail.clientLeft;
    return {docWidth:document.documentElement.scrollWidth,windowWidth:innerWidth,svg:rect(svg),viewBox:svg.getAttribute('viewBox'),overflow:getComputedStyle(svg).overflow,
      rail:{left,right:left+rail.clientWidth,x:rail.scrollLeft,max:rail.scrollWidth-rail.clientWidth},cue:cue&&!cue.hidden?cue.innerText:null,
      side:Object.fromEntries(['left','right'].map(dir=>[dir,[...fig.querySelectorAll(`[data-side=${dir}] [data-part]`)].map(n=>n.textContent)])),
      labels:[...svg.querySelectorAll('text')].filter(n=>n.checkVisibility({visibilityProperty:true})).map(n=>({id:n.dataset.entity,name:n.textContent,box:rect(n),anchor:[+n.getAttribute('x'),+n.getAttribute('y')],
        px:parseFloat(getComputedStyle(n).fontSize)*svg.getScreenCTM().a,focused:n.hasAttribute('data-focused')})),
      stations:[...svg.querySelectorAll('[data-object]')].map(n=>{const p=n.transform.baseVal.getItem(0).matrix;return [p.e,p.f];}),
      route:svg.querySelector('polyline').getAttribute('points')};
  });
  const axes=['left','top','right','bottom'];
  m.labels.forEach(({name,box,px},i)=>{
    check(`${key}/${name} inside SVG`,()=>{
      // Include room for the painted text halo, not just the layout rectangle.
      const clear=axes.map((edge,j)=>(box[edge]-m.svg[edge])*(j<2?1:-1));
      assert(clear.every(n=>n>=1.5*px/14),`${axes.map((edge,j)=>`${edge} ${clear[j].toFixed(2)}px`).join(', ')} (overflow ${m.overflow})`);
    });
    check(`${key}/${name} readable size without overlap`,()=>{
      assert(px>=11.9,`${px.toFixed(2)} CSS px`);
      for (const b of m.labels.slice(i+1).map(l=>l.box)) assert(box.right<=b.left||b.right<=box.left||box.bottom<=b.top||b.bottom<=box.top);
    });
  });
  check(`${key} labels, anchors, stations and route intact`,()=>{
    assert.deepEqual(m.labels.map(l=>[l.id,l.name,l.anchor]),parts.map(p=>[p.id,p.name,p.labelAt]));
    assert.deepEqual(m.stations,parts.map(p=>p.move));assert.equal(m.route,'43,147 653,147');
    assert.equal(m.docWidth,m.windowWidth);
  });
  await fig.screenshot({path:join(proof,`${key}.png`)});
  return m;
}
function checkpoint(key,m) {
  check(`${key} focused text fits within rail`,()=>{
    const l=m.labels.find(n=>n.id==='right');
    assert(l.focused&&l.box.left>=m.rail.left-.75&&l.box.right<=m.rail.right+.75);
  });
}
try {
  for(const width of [1440,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900},offline:true,reducedMotion:'reduce'});
    page.on('pageerror',e=>readback.pageErrors.push(String(e)));
    const goto=name=>page.goto(pathToFileURL(join(proof,`${name}.html`)).href);
    const select=page.getByLabel('Focus of the view');
    const rail=page.locator('[data-view=depot] .vax2-rail');
    const stage=async label=>{await select.selectOption({label});await settle(page);};
    await goto('writer');await open(page);
    const overview=await measure(page,`${width}-writer-overview`);
    await stage('Locate dispatch');
    const focused=await measure(page,`${width}-writer-checkpoint`);checkpoint(`${width} writer stage`,focused);
    check(`${width} camera stable across focus weights`,()=>assert.equal(focused.viewBox,overview.viewBox));
    if(width<400) {
      await stage('Trace both ends');
      for(const [edge,hidden] of [['left','right'],['right','left']]) {
        await rail.evaluate((n,edge)=>{n.scrollLeft=edge==='right'?n.scrollWidth:0;},edge);await settle(page);
        const m=await measure(page,`${width}-writer-pan-${edge}`);
        check(`${width} real rail at ${edge} has truthful instructions`,()=>{
          assert(m.rail.max>100);assert.match(m.cue,/swipe.*arrow keys/i);
          assert.deepEqual(m.side[edge],[]);assert(m.side[hidden].includes(parts[hidden==='right'?2:0].name));
        });
        const l=m.labels.find(l=>l.id===edge).box;
        check(`${width} panning reaches ${edge} label`,()=>assert(l.left>=m.rail.left-.75&&l.right<=m.rail.right+.75));
      }
    } else check('desktop does not need a rail cue',()=>{assert.equal(focused.rail.max,0);assert.equal(focused.cue,null);});
    await goto('released');await open(page);await stage('Locate dispatch');
    await button(page,'Save draft').click();await page.getByText(/Saved and read back/).waitFor();
    const stored=await page.evaluate(()=>window.frameworkFixture.stored());
    await button(page,'Close aid').click();await open(page);
    const reopened=await page.evaluate(()=>window.frameworkFixture.snapshot());
    readback.stored[width]={stored,reopened};
    check(`${width} actual saved focus selection`,()=>{assert.equal(stored.token,'1');assert.equal(stored.value.stage,'checkpoint');assert.deepEqual(reopened,stored.value);});
    checkpoint(`${width} reopened`,await measure(page,`${width}-released-reopened`));
    await page.close();
  }
  check('no page errors',()=>assert.deepEqual(readback.pageErrors,[]));
} finally {
  await browser.close();
  await writeFile(join(proof,'readback.json'),JSON.stringify(readback,null,2));
}
if(readback.failures.length){console.error(readback.failures.join('\n'));process.exitCode=1;}
else console.log(`Framework scene edges PASS: four viewport edges, Unicode, unchanged geometry, reachable mobile rail ends, focus and save/reopen at 1440/390/320. ${proof}`);
