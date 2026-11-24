import { readFile, writeFile, mkdir, copyFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { assets, createExplainerHost, readStored, writeStored, prepareIllustration, acquireIllustration, reviewIllustration } from '@visualaid/core/explainer/v2';
import { exchanger, editorial, earthrise, words, trend } from './scenarios.mjs';
import { feedbackStrip } from './feedback-strip.mjs';

const dir = new URL('../site/framework/', import.meta.url), fixtures = new URL('../fixtures/',import.meta.url);
await mkdir(dir,{recursive:true});
const get = name => readFile(new URL(name,fixtures));
const manifest = JSON.parse(await get('earthrise.json')), photoBytes=await get('earthrise.jpg');
const photoBasis = {sha256:manifest.sha256,width:2400,height:2400};
const photo = {id:'earthrise',kind:'photo',manifest,bytes:photoBytes,rights:{display:{status:'allow',evidence:'Pinned Commons revision and NASA public-domain notice in admitted manifest.'},adaptation:{status:'allow',evidence:'Host permits independent instructional overlay and viewport transform under the pinned U.S. public-domain basis, with attribution and original retained.'},modelIngestion:{status:'unknown'}}};
const illInput = {id:'observatory',prompt:'A fictional hilltop observatory, drawn to imagine how a path narrows in the distance.'};
const req=prepareIllustration(illInput), imageBytes=await get('observatory.png');
const imageHost={route:'simulated',capability:{status:'verified',adapterId:'local-art'},authorization:{route:'simulated',adapterId:'local-art',sceneId:req.sceneId},adapter:{id:'local-art',route:'simulated',async request(){return {bytes:imageBytes,mime:'image/png',provenance:{requestId:'fixture-one',model:'premade-local-art'},usage:{imageCount:1}};}}};
const pending=await acquireIllustration(illInput,imageHost);
const admission=reviewIllustration(pending,(bytes,{basis})=>{assert.deepEqual(Buffer.from(bytes),imageBytes);return {sha256:basis.sha256,reviewer:'Local fixture host',alt:'An illustrated observatory stands at the end of a path tapering into the distance.'};});
const illustration = {id:'observatory',kind:'illustration',admission,rights:{display:{status:'allow',evidence:'Host-authored pre-existing illustrative fixture.'},adaptation:{status:'unknown'},modelIngestion:{status:'deny'}}};
const illustrationScenario=()=>({brief:{version:2,id:'hill',title:'Imagine the approach',objective:'Use perspective to imagine a route through a fictional space.',task:{id:'hill',need:'illustrate',asset:'observatory',prompt:'Where does the path appear widest?',keep:{entities:[],relationships:[],claims:['view']}},policy:{visuals:true,interaction:false,preferWords:false,observationConsent:false,followUp:false},sources:[],claims:[{id:'view',text:'The pictured path tapers toward an invented hilltop observatory. This is not evidence of an actual place.',scope:'illustrative',sources:[],modelInput:'allow'}],entities:[],relationships:[]},draft:{version:2,task:'hill',mode:'visual',rationale:'An invented scene helps the learner imagine depth; no factual observation is intended.',views:[{type:'image',id:'fiction',caption:'view',asset:'observatory',basis:Object.fromEntries(['sha256','width','height'].map(k=>[k,admission.basis[k]]))}]}});
const theme={
  counterflow:{paper:'#fdfcfa',ink:'#222335',neutral:'#505769',primary:'#a23e2a',secondary:'#204d75',tertiary:'#624487'},
  quartz:{paper:'#fffefa',ink:'#1f2532',neutral:'#455068',primary:'#803930',secondary:'#262c6c',tertiary:'#386052'}
};
const cases=[['exchanger',exchanger()],['workflow',editorial()],['trend',trend()],['photo-plain',earthrise(photoBasis,'plain')],
  ['photo-annotated',earthrise(photoBasis)],['photo-turned',earthrise(photoBasis,'turned')],['words',words()],['no-fit',words()],['photo-withheld',earthrise(photoBasis)],['illustration',illustrationScenario()]];
const extras={themes:theme,extensions:[feedbackStrip]};
const callerPath=process.argv[2];
if (callerPath) {
  const {brief,draft} = JSON.parse(await readFile(callerPath,'utf8'));
  // No paths or remote resources are accepted in a draft. This fixture host injects only its existing admitted media.
  cases.push(['caller-input',{brief,draft}]);
}
const statuses=[];
for (const [name,url] of Object.entries(assets)) if(name!=='schema') await copyFile(fileURLToPath(url),new URL({runtime:'runtime.js',style:'figure.css',store:'store.js'}[name],dir));
for (const name of ['reader.js','reader.css']) await copyFile(new URL(name,import.meta.url),new URL(name,dir));
const archiveURL=new URL('exchanger.saved-artifact.json',dir);
const fileStore={ // single-process fixture, not cross-process locking
  async read(){try{return JSON.parse(await readFile(archiveURL,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}},
  async compareAndSwap(_key,expected,value){
    const prev=await this.read();if ((prev?.token ?? null)!==expected)return {status:'conflict'};
    const token=String(Number(prev?.token ?? 0)+1), tmp=new URL('exchanger.saved-artifact.next',dir);
    await writeFile(tmp,JSON.stringify({token,value},null,2));await rename(tmp,archiveURL);return {status:'written',token};
  }
};
const safe = obj => JSON.stringify(obj).replaceAll('<','\\u003c');
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const [name,{brief,draft}] of cases) {
  const hostAssets=name.startsWith('photo')?[name==='photo-withheld'?{...photo,rights:{...photo.rights,adaptation:{status:'unknown'}}}:photo]:name==='illustration'?[illustration]:name==='caller-input'?[photo,illustration]:[];
  if (name==='no-fit') {draft.mode='no-fit';draft.rationale='The unit rule adds no spatial or data relationship. Keep the original lesson.';}
  if (name==='workflow') {brief.policy.observationConsent=true;brief.observation={task:brief.task.id,conditions:{help:'none',setup:'comparable'},outcome:'matched'};}
  if (name==='exchanger') draft.theme='counterflow';
  const host=createExplainerHost(brief,{...extras,assets:hostAssets});
  let candidate=host.compile(draft), projection=null, revised=null, repair=null;
  let notes={};
  const label=name==='no-fit'?'No aid needed':name==='photo-withheld'?'Overlay withheld':brief.title;
  if (candidate.artifact) {
    let reviewVersion=result=>({revision:result.artifact.revision,reviewer:'Fixture host; not independent science or instructional sign-off',sourceFit:'checked',instruction:'checked',pixels:draft.mode==='words'?'not-applicable':'checked'});
    if (name==='exchanger') {
      const preview=candidate, bad=structuredClone(draft);
      bad.views[0].relations[0].from.anchor='no-such-port';
      repair=host.revise(preview,preview.artifact.revision,bad);assert.equal(repair.diagnostics[0].code,'unknown-anchor');
      const edit={...draft,theme:'quartz',rationale:'Use the cutaway to trace paths and the separately scaled chart to compare each stream with itself.'};
      revised=host.revise(preview,preview.artifact.revision,edit);assert.equal(revised.artifact.stateKey,preview.artifact.stateKey);
      const initial=host.approve(preview,reviewVersion(preview));
      const update=host.approve(revised,reviewVersion(revised));
      const archived=host.archive(update);
      const stored=await readStored(fileStore,'exchanger');assert(stored.ok);
      const written=await writeStored(fileStore,'exchanger',stored.record?.token ?? null,archived);assert(written.ok);
      const reopened=host.reopen(written.record.value);assert(reopened.ok);
      projection=host.render(initial);candidate=revised;
      notes={revisedProjection:host.render(reopened.release),repair};
    } else projection=name==='caller-input' ? host.render(candidate) : host.render(host.approve(candidate,reviewVersion(candidate)));
  } else if (!['no-fit','photo-withheld','caller-input'].includes(name)) { throw new Error(`${name}: ${JSON.stringify(candidate.diagnostics)}`); }
  const {revisedProjection,repair:repairResult}=notes;
  // Writer bundle and human HTML are intentionally separate; the archive stays in its host store.
  const portable={audience:'writer',name,authorInput:host.authorBrief(),draft,discovery:name==='exchanger'?host.discover():undefined,
    outcome:candidate.outcome,receipt:candidate.receipt,artifact:candidate.artifact,diagnostics:candidate.diagnostics,repair:repairResult,
    preview:candidate.artifact?host.authorPreview(candidate):null};
  await writeFile(new URL(`${name}.api.json`,dir),JSON.stringify(portable,null,2));
  await writeFile(new URL(`${name}.html`,dir),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(label)} · VisualAid local host</title><link rel="stylesheet" href="reader.css"><link rel="stylesheet" href="figure.css"><body><main><header><a href="index.html">Studio notes</a><span>Local package consumer</span></header>${projection?`<div class="host-panel"><p>Reader preview · hand-authored lesson</p><div class="host-actions"><button id="offer">Open aid</button><button id="save">Save draft</button><button id="close">Close aid</button>${revisedProjection?'<button id="revision">Open revised edition</button>':''}</div><output id="status" role="status"></output></div>`:`<article><h1>${escape(label)}</h1><p>${escape(candidate.diagnostics[0]?.message ?? 'This task adds no reason to insert a visual. Keep the original lesson.')}</p><p>No image or substitute was shown.</p></article>`}<div id="slot"></div></main><script id="host-data" type="application/json">${safe({projection,revisedProjection})}</script><script defer src="store.js"></script><script defer src="runtime.js"></script><script defer src="reader.js"></script></body></html>`);
  statuses.push([name,label,candidate.outcome]);
}
await writeFile(new URL('index.html',dir),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Studio notes · VisualAid 2</title><link rel="stylesheet" href="reader.css"><main><header><strong>Studio notes</strong><span>VisualAid 2 · local consumer</span></header><article><h1>Learning tasks, in different forms</h1><p>Inspect hand-authored proposals through the real packaged framework. The lesson host controls insertion, review and storage.</p><ul>${statuses.map(([n,title,result])=>`<li><a href="${n}.html">${escape(title)}</a> · ${result}</li>`).join('')}</ul></article></main></html>`);
console.log(`Framework packaged consumer PASS: ${statuses.map(([n,,s])=>`${n}=${s}`).join(', ')}; archive written/read/reopened and anchor repair verified.`);
