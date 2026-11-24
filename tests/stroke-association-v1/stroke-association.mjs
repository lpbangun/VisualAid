// Independently authored frozen public-package regression matrix. No product helpers.
// Browser output is aggregate booleans/enums/numbers only. No screenshots, DOM/AX,
// canvas readback, real input, installs, external network, approvals or store writes.
import {mkdir, readFile, writeFile, symlink, copyFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const args={};
for(let i=2;i<process.argv.length;i+=2) args[process.argv[i].replace(/^--/,'')]=process.argv[i+1];
for(const k of ['package','playwright','chromium','out']) if(!args[k]) throw Error(`Missing --${k}`);
const group=args.group??'all';
if(!['all','control','regression','probe'].includes(group)) throw Error('Invalid group');
const out=resolve(args.out); await mkdir(out,{recursive:false});
await mkdir(join(out,'consumer/node_modules/@visualaid'),{recursive:true});
await symlink(resolve(args.package),join(out,'consumer/node_modules/@visualaid/core'));
await writeFile(join(out,'consumer/entry.mjs'),'export * from "@visualaid/core/explainer/v2";\n');
const api=await import(pathToFileURL(join(out,'consumer/entry.mjs')).href);
const hashes={};
for(const k of ['runtime','style','store']) {
  const source=fileURLToPath(api.assets[k]);
  hashes[k]=createHash('sha256').update(await readFile(source)).digest('hex');
  await copyFile(source,join(out,k+(k==='style'?'.css':'.js')));
}
const pkg=JSON.parse(await readFile(join(resolve(args.package),'package.json'),'utf8'));
await writeFile(join(out,'harness.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><style>body{margin:0;background:white;color:#111}#slot{width:100%}</style><style id="host"></style><div id="slot"></div><script src="store.js"></script><script src="runtime.js"></script></html>');
function fixture(kind) {
  const names=['Juniper','Cobalt','Saffron'];
  const claims=[...names.map((text,i)=>({id:'n'+i,text})),...names.map((_,i)=>({id:'d'+i,text:'Fictional vessel '+(i+1)})),{id:'r',text:'A fictional connection'},{id:'m',text:'Fictional quantities'}].map(x=>({...x,scope:'illustrative',sources:[],modelInput:'allow'}));
  const entities=names.map((_,i)=>({id:'e'+i,label:'n'+i,description:'d'+i}));
  const brief={version:2,id:'stroke-'+kind,title:'Fictional comparison',objective:'Compare fictional parts',task:{id:'task',need:kind==='scene'?'process':'compare',prompt:'Compare the fictional parts',keep:{entities:entities.map(x=>x.id),relationships:kind==='scene'?['rel']:[],claims:['m']},...(kind==='chart'?{dataset:'data'}:{})},policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},claims,sources:[],entities,relationships:[{id:'rel',kind:'flow',from:'e0',to:'e1',claim:'r'}],datasets:[{id:'data',claim:'m',kind:'category',x:{label:'Kinds'},y:{label:'Quantity',unit:'kg'},rows:entities.map((x,i)=>({entity:x.id,y:[0,17,31][i]}))}]};
  const view=kind==='chart'?{type:'chart',id:'chart',dataset:'data',encoding:'bars',caption:'m'}:{type:'scene',id:'scene',caption:'m',size:[720,320],objects:entities.map((e,i)=>({id:'o'+i,entity:e.id,role:['primary','secondary','tertiary'][i],geometry:{shape:{type:i===1?'ellipse':'rect',width:100,height:65},anchors:{edge:[i===0?1:0,.5]}},transform:{move:[45+245*i,110]},labelAt:[55+245*i,88]})),relations:[{relation:'rel',from:{object:'o0',anchor:'edge'},to:{object:'o1',anchor:'edge'},role:'primary'}]};
  const draft={version:2,task:'task',rationale:'A fictional synthetic comparison',mode:'visual',views:[view],stages:[{id:'all',label:'m',note:'m',entities:[],relations:[]},{id:'one',label:'n0',note:'d0',entities:['e0'],relations:[]}]};
  const host=api.createExplainerHost(brief),compiled=host.compile(draft);
  if(compiled.outcome!=='visual') throw Error('compile-not-visual');
  const projection=host.authorPreview(compiled),v=projection.spec.views[0];
  // Independently injected semantic/geometry contract, not only self-consistency
  // between a compiler projection and its renderer. Never emit private strings.
  const preserved=kind==='chart' ? v.rows.length===3&&v.rows.every((x,i)=>x.entity===entities[i].id&&x.object.label===names[i]&&x.y===[0,17,31][i]) :
    v.objects.length===3&&v.objects.every((x,i)=>x.id==='o'+i&&x.entity.id===entities[i].id&&x.entity.label===names[i]&&x.role===['primary','secondary','tertiary'][i]&&JSON.stringify(x.matrix)===JSON.stringify([1,0,0,1,45+245*i,110]))&&v.relations.length===1&&v.relations[0].ends.from==='o0'&&v.relations[0].ends.to==='o1'&&JSON.stringify(v.relations[0].points)===JSON.stringify([[145,142.5],[290,142.5]]);
  return {projection,brief,preserved};
}
const fixtures={scene:fixture('scene'),chart:fixture('chart')};
const cases=[];
const add=(id,kind,category,extra={})=>cases.push({id,kind,category,width:390,...extra});
for(const width of [320,390,1280]) for(const kind of ['scene','chart']) add(`${kind}-default-${width}`,kind,'control',{width});
const objects='.vax2-object',route='.vax2-route';
for(const [target,kind,selector] of [['outlines','scene',objects],['route','scene',route],['zero','chart',route]]) {
  const fill=target==='outlines'?'fill:transparent!important;':'';
  const style=body=>`${selector}{${fill}${body}}`;
  add(`${target}-solid`,kind,'control',{selector,initial:style('stroke-dasharray:none!important;stroke-linecap:butt!important')});
  add(`${target}-benign-dashed`,kind,'control',{selector,initial:style('stroke-dasharray:6px 4px!important;stroke-linecap:butt!important')});
  add(`${target}-benign-dotted`,kind,'control',{selector,initial:style('stroke-dasharray:0px 6px!important;stroke-linecap:round!important')});
  add(`${target}-zero-butt`,kind,'regression',{selector,mutation:style('stroke-dasharray:0px 10000px!important;stroke-linecap:butt!important'),hidden:'zero-butt'});
  // Long dash starts solid over these finite paths. Only offset changes after mount.
  add(`${target}-offset-only`,kind,'regression',{selector,initial:style('stroke-dasharray:2000px 2000px!important;stroke-dashoffset:0px!important;stroke-linecap:butt!important'),mutation:`${selector}{stroke-dashoffset:2000px!important}`,hidden:'offset',only:'stroke-dashoffset'});
  // A genuine dotted stroke becomes empty by changing cap only (no class/DOM/resize).
  add(`${target}-cap-only`,kind,'regression',{selector,initial:style('stroke-dasharray:0px 6px!important;stroke-linecap:round!important'),mutation:`${selector}{stroke-linecap:butt!important}`,hidden:'zero-butt',only:'stroke-linecap'});
}
for(const role of ['primary','secondary','tertiary']) add(`outline-${role}-zero-butt`,'scene','regression',{selector:`.vax2-object[data-role=${role}]`,mutation:`.vax2-object[data-role=${role}]{fill:transparent!important;stroke-dasharray:0px 10000px!important;stroke-linecap:butt!important}`,hidden:'zero-butt'});
for(const kind of ['scene','chart']) {
  add(`${kind}-all-hidden`,kind,'control',{mutation:'.vax2{opacity:0!important}',allHidden:true});
  for(const width of [320,1280]) {
    // Both vector-effect states are positive-width solid strokes. A truthful unknown
    // is allowed for an unsupported state; unchanged verdict cannot prove freshness.
    add(`${kind}-vector-only-${width}`,kind,'probe',{width,selector:route,initial:`${route}{stroke-dasharray:none!important;stroke-width:2.5px!important;vector-effect:non-scaling-stroke!important}`,mutation:`${route}{vector-effect:none!important}`,only:'vector-effect'});
  }
}
add('scene-filled-only','scene','control',{mutation:'.vax2-object{stroke:none!important;fill:#24364b!important}',filled:true});
add('scene-hidden-mark-visible-text','scene','control',{mutation:'.vax2-object{opacity:0!important}',textFallback:true});
for(const width of [320,1280]) for(const strokeWidth of [1,2.5]) add(`scene-width-${strokeWidth}-${width}`,'scene','control',{width,selector:route,initial:`${route}{stroke-width:${strokeWidth}px!important;stroke-dasharray:none!important}`});
for(const [id,css] of [['hairline','stroke-width:.05px!important'],['sparse','stroke-dasharray:2px 60px!important'],['percentage','stroke-dasharray:10% 10%!important']]) add(`scene-ambiguous-${id}`,'scene','probe',{selector:route,mutation:`${route}{${css}}`});
const selected=cases.filter(c=>group==='all'||c.category===group);
const {chromium}=await import(pathToFileURL(resolve(args.playwright)).href);
const browser=await chromium.launch({headless:true,executablePath:resolve(args.chromium),args:['--no-sandbox','--disable-background-networking','--disable-breakpad','--disable-crash-reporter','--host-resolver-rules=MAP * ~NOTFOUND']});
let network=0,pageErrors=0;
const result={suite:'stroke-association-v1',sourceSha256:createHash('sha256').update(await readFile(fileURLToPath(import.meta.url))).digest('hex'),package:{name:pkg.name,version:pkg.version,assets:hashes},browser:browser.version(),node:process.version,group,cases:[],network:0,pageErrors:0};
try {
  for(const c of selected) {
    const row={id:c.id,category:c.category,checks:{},observations:{}};
    const context=await browser.newContext({viewport:{width:c.width,height:1100},offline:true,serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route('**/*',r=>/^(file|data):/.test(r.request().url())?r.continue():(network++,r.abort()));
    const page=await context.newPage();page.on('pageerror',()=>pageErrors++);
    try {
      await page.goto(pathToFileURL(join(out,'harness.html')).href);
      // Functions and all source/rendered text remain inside the browser. Return
      // only tests, bounded style enums, numeric geometry and public mode enums.
      await page.evaluate(({c,f})=>{
        const slot=document.querySelector('#slot'),sheet=document.querySelector('#host').sheet;
        const rules=css=>{for(const r of css?.match(/[^{}]+\{[^{}]*\}/g)??[])sheet.insertRule(r,sheet.cssRules.length)};
        const clear=()=>{while(sheet.cssRules.length)sheet.deleteRule(0)};
        const shown=n=>!!n&&!n.closest('[hidden]')&&(n.checkVisibility?.({visibilityProperty:true,opacityProperty:true})??true)&&getComputedStyle(n).visibility==='visible';
        const make=()=>{clear();rules(c.initial);window.h=VisualAidExplainerV2.mount(slot,f.projection);window.saved=JSON.stringify(h.snapshot())};
        const raw=()=>{const r=h.inspect();return (c.kind==='scene'?r.labels:r.charts)[0]};
        function mapping(o) {
          const v=f.projection.spec.views[0];
          if(c.kind==='scene') {
            const marks=[...slot.querySelectorAll('svg [data-object]')],words=[...slot.querySelectorAll('details li[data-object]')];
            return marks.length===v.objects.length&&words.length===v.objects.length&&v.objects.every(x=>{
              const n=marks.find(n=>n.dataset.object===x.id),w=words.find(n=>n.dataset.object===x.id);
              return n?.dataset.entity===x.entity.id&&n.getAttribute('transform')===`matrix(${x.matrix.join(' ')})`&&w?.textContent.includes(x.entity.label)&&w.textContent.includes(x.entity.description);
            })&&v.relations.every(x=>{
              const n=slot.querySelector(`svg [data-relation="${x.id}"] polyline`),r=o.identity.relationships.find(r=>r.id===x.id);
              return n?.getAttribute('points')===x.points.map(p=>p.join(',')).join(' ')&&r?.from.object===x.ends.from&&r?.to.object===x.ends.to;
            });
          }
          const marks=[...slot.querySelectorAll('svg [data-sample]')],rows=[...slot.querySelectorAll('.vax2-bar-key li')],table=[...slot.querySelectorAll('tbody tr')];
          return marks.length===v.rows.length&&rows.length===v.rows.length&&table.length===v.rows.length&&v.rows.every((x,i)=>marks[i].dataset.entity===x.entity&&rows[i].dataset.entity===x.entity&&rows[i].querySelector('.vax2-bar-copy > bdi')?.textContent===x.object.label&&rows[i].querySelector('.vax2-bar-amount')?.textContent===`${x.y} kg`&&table[i].querySelector('th')?.textContent===x.object.label&&table[i].lastElementChild?.textContent===String(x.y));
        }
        function fallback(o) {
          if(o.mode!=='text')return false;
          if(c.kind==='chart') {
            const table=slot.querySelector('.vax2-bar-table'),v=f.projection.spec.views[0],rows=[...table?.querySelectorAll('tbody tr')??[]];
            return shown(table)&&rows.length===v.rows.length&&v.rows.every((x,i)=>rows[i].querySelector('th')?.textContent===x.object.label&&rows[i].lastElementChild?.textContent===String(x.y)&&[...rows[i].querySelectorAll('th,td')].every(shown));
          }
          const alt=slot.querySelector('.vax2-scene-alternative'),v=f.projection.spec.views[0];
          if(!shown(alt)||![...alt.querySelectorAll('bdi')].every(shown))return false;
          const items=[...alt.querySelectorAll('li[data-object]')],rels=[...alt.querySelectorAll('li[data-relation]')];
          return items.length===v.objects.length&&v.objects.every(x=>items.some(n=>n.dataset.object===x.id&&n.textContent.includes(x.entity.label)&&n.textContent.includes(x.entity.description)))&&rels.length===v.relations.length&&v.relations.every(x=>rels.some(n=>n.dataset.relation===x.id&&n.textContent.includes(x.text)&&n.textContent.includes(v.objects.find(o=>o.id===x.ends.from).entity.label)&&n.textContent.includes(v.objects.find(o=>o.id===x.ends.to).entity.label)));
        }
        function observe() {
          const o=raw(),json=JSON.stringify([h.inspect(),h.snapshot()]);
          return {mode:o.mode,verified:o.association.verified,measured:o.measured,findings:o.findings.length,remedy:o.findings.some(x=>typeof x.repair==='string'&&x.repair.length>0),mapping:mapping(o),fallbackComplete:fallback(o),stateSame:JSON.stringify(h.snapshot())===window.saved,noPrivateText:!f.brief.claims.some(x=>json.includes(x.text))};
        }
        function geometry() {
          const nodes=[...slot.querySelectorAll(c.selector??(c.kind==='scene'?'.vax2-object':'.vax2-route'))];
          const values=nodes.map(n=>{
            const s=getComputedStyle(n),length=n.getTotalLength(),m=n.getScreenCTM(),scale=Math.hypot(m.a,m.b);
            const dash=s.strokeDasharray==='none'?[]:s.strokeDasharray.split(/[ ,]+/).map(parseFloat);
            let hits=0;for(let i=1;i<100;i++)hits+=Number(n.isPointInStroke(n.getPointAtLength(length*i/100)));
            const finiteSpan=Math.max(length,length*scale)<1900;
            // Analytic absent-stroke fixtures: zeros with butt caps, or the entire
            // bounded path inside a 2000-unit gap. Samples corroborate, not prove pixels.
            const zero=dash.length>=2&&dash.every((v,i)=>i%2||v===0)&&s.strokeLinecap==='butt';
            const offset=dash.length===2&&dash.every(x=>x===2000)&&parseFloat(s.strokeDashoffset)===2000&&s.strokeLinecap==='butt'&&finiteSpan;
            return {length,scale,width:parseFloat(s.strokeWidth),effectiveWidth:parseFloat(s.strokeWidth)*(s.vectorEffect==='non-scaling-stroke'?1:scale),offset:parseFloat(s.strokeDashoffset),dashFirst:dash[0]??-1,dashSecond:dash[1]??-1,dashUnits:s.strokeDasharray==='none'?'none':s.strokeDasharray.includes('%')?'percentage':/^[0-9.px, ]+$/.test(s.strokeDasharray)?'px':'other',cap:['butt','round','square'].includes(s.strokeLinecap)?s.strokeLinecap:'other',vector:['none','non-scaling-stroke'].includes(s.vectorEffect)?s.vectorEffect:'other',hits,hiddenKnown:zero||offset,fillTransparent:s.fill==='none'||s.fill==='rgba(0, 0, 0, 0)',finiteSpan};
          });
          return {count:nodes.length,minLength:Math.min(...values.map(x=>x.length)),maxLength:Math.max(...values.map(x=>x.length)),minScale:Math.min(...values.map(x=>x.scale)),maxScale:Math.max(...values.map(x=>x.scale)),minWidth:Math.min(...values.map(x=>x.width)),maxWidth:Math.max(...values.map(x=>x.width)),hits:values.reduce((n,x)=>n+x.hits,0),knownHidden:nodes.length>0&&values.every(x=>x.hiddenKnown)&&(c.kind!=='scene'||!c.selector?.includes('object')||values.every(x=>x.fillTransparent)),style:values.map(({length,scale,hits,hiddenKnown,fillTransparent,finiteSpan,...v})=>v)};
        }
        function automatic() {
          const note=slot.querySelector(c.kind==='scene'?'.vax2-scene-review':'.vax2-chart-note'),alt=slot.querySelector('.vax2-scene-alternative');
          return {notice:shown(note)&&note.textContent.length>0,textSelected:shown(alt)&&alt.childElementCount>0,textComplete:fallback({mode:'text'})};
        }
        function passiveBaseline() {
          const a=automatic(),note=slot.querySelector(c.kind==='scene'?'.vax2-scene-review':'.vax2-chart-note');
          window.passiveBefore={...a,noteText:shown(note)?note.textContent:''};
        }
        function passiveChanged() {
          const a=automatic(),note=slot.querySelector(c.kind==='scene'?'.vax2-scene-review':'.vax2-chart-note');
          return {...a,newNotice:a.notice&&(!window.passiveBefore.notice||note.textContent!==window.passiveBefore.noteText),newCompleteText:a.textComplete&&!window.passiveBefore.textComplete};
        }
        // Before/after CSS computed pairs stay local; only changed-key booleans exit.
        const relevant=['stroke-dasharray','stroke-dashoffset','stroke-linecap','vector-effect','stroke-width','fill'];
        const fingerprint=()=>[...slot.querySelectorAll(c.selector??'.vax2-route')].map(n=>relevant.map(k=>getComputedStyle(n).getPropertyValue(k)));
        window.test={make,observe,geometry,automatic,passiveBaseline,passiveChanged,mutate:()=>rules(c.mutation),recover:clear,fingerprint,relevant};
        window.resizeCount=0;window.addEventListener('resize',()=>window.resizeCount++);make();
      },{c,f:fixtures[c.kind]});
      await page.waitForTimeout(160);
      const initial=await page.evaluate(()=>({reading:test.observe(),geometry:test.geometry()}));
      row.observations.initial=initial;
      // Controls require useful drawings. Regressions also accept a conservative
      // initial unknown/text mode; this must not force support for a long dash.
      row.checks.baseline_useful=c.category==='regression' ? !initial.reading.verified||['direct','keyed'].includes(initial.reading.mode)||initial.reading.mode==='text'&&initial.reading.fallbackComplete : initial.reading.verified&&['direct','keyed'].includes(initial.reading.mode);
      row.checks.baseline_mapping=initial.reading.mapping&&initial.reading.stateSame&&initial.reading.noPrivateText;
      row.checks.injected_semantics_preserved=fixtures[c.kind].preserved;
      row.checks.normal_stroke_has_geometry=initial.geometry.count>0&&initial.geometry.hits>0;
      if(c.mutation) {
        const change=await page.evaluate(()=>{
          const a=test.fingerprint();test.mutate();const b=test.fingerprint();
          return {geometry:test.geometry(),changedKeys:window.test.relevant.map((_,j)=>a.some((v,i)=>v[j]!==b[i]?.[j]))};
        });
        row.observations.mutationGeometry=change.geometry;
        if(c.only)row.checks.only_requested_property=change.changedKeys.every((x,i)=>x===(['stroke-dasharray','stroke-dashoffset','stroke-linecap','vector-effect','stroke-width','fill'][i]===c.only));
        const after=await page.evaluate(()=>test.observe());row.observations.immediate=after;
        row.checks.immediate_mapping=after.mapping&&after.stateSame&&after.noPrivateText;
        if(c.hidden) {
          row.checks.injected_stroke_absent=change.geometry.knownHidden&&change.geometry.hits===0;
          row.checks.immediate_truth=!after.verified||after.mode==='text'&&after.fallbackComplete;
          row.checks.honest_remedy=after.mode==='text'&&after.fallbackComplete||!after.verified&&after.findings>0&&after.remedy;
        } else if(c.allHidden) row.checks.all_hidden_unverified=!after.verified;
        else if(c.filled) row.checks.filled_honest=!after.verified||after.mode==='text'&&after.fallbackComplete||['direct','keyed'].includes(after.mode);
        else if(c.textFallback) row.checks.selected_text_is_complete=!after.verified||after.mode==='text'&&after.fallbackComplete;
        await page.evaluate(()=>test.recover());
        const recovered=await page.evaluate(()=>test.observe());row.observations.recovered=recovered;
        row.checks.recovery=recovered.verified&&['direct','keyed'].includes(recovered.mode)&&recovered.mapping&&recovered.stateSame;
        // Fresh mount for background-only reconciliation. No inspect between mutation
        // and passive author-notice/selected-alternative observation.
        await page.evaluate(()=>{h.destroy();test.make()});await page.waitForTimeout(160);
        const autoBase=await page.evaluate(()=>{const r=test.observe();test.passiveBaseline();test.mutate();return {verified:r.verified,mode:r.mode,textComplete:r.fallbackComplete}});
        row.observations.automaticApplicable=autoBase.verified&&autoBase.mode!=='text';
        if(c.hidden) {
          let converged=true;
          // A conservative initial unknown needs no observable UI transition.
          if(row.observations.automaticApplicable)try{await page.waitForFunction(()=>{const a=test.passiveChanged();return a.newNotice||a.newCompleteText},{},{timeout:3000,polling:60})}catch(e){if(e.name!=='TimeoutError')throw e;converged=false}
          row.checks.automatic_response=converged;
        } else await page.waitForTimeout(1800);
        const passive=await page.evaluate(()=>({...test.passiveChanged(),withoutResize:window.resizeCount===0}));
        row.observations.automatic=passive;row.checks.no_resize=passive.withoutResize;
        const autoRead=await page.evaluate(()=>test.observe());row.observations.afterAutomaticRead=autoRead;
        // This read is a distinct on-read check, NOT proof of automatic freshness.
        if(c.hidden)row.checks.post_wait_inspect_truth=!autoRead.verified||autoRead.mode==='text'&&autoRead.fallbackComplete;
        await page.evaluate(()=>test.recover());
        row.checks.automatic_recovery=await page.evaluate(()=>{const x=test.observe();return x.verified&&x.mapping&&x.stateSame});
      }
      // Ordinary focus stage then all-stage recovery; inspect identities locally.
      await page.evaluate(()=>{const s=document.querySelector('select');s.value='one';s.dispatchEvent(new Event('change',{bubbles:true}));});
      row.checks.focus_stage_mapping=await page.evaluate(()=>test.observe().mapping);
      await page.evaluate(()=>{const s=document.querySelector('select');s.value='all';s.dispatchEvent(new Event('change',{bubbles:true}));});
      row.checks.stage_recovery=await page.evaluate(()=>{const x=test.observe();return x.verified&&x.mapping&&x.stateSame});
      await page.evaluate(()=>h.destroy());row.infrastructure=false;
    } catch(e) {
      row.infrastructure=true;row.error=e.name;row.checks.infrastructure=false;
    } finally {await context.close()}
    row.pass=Object.values(row.checks).every(Boolean);result.cases.push(row);
  }
} finally {await browser.close()}
result.network=network;result.pageErrors=pageErrors;
const counts=xs=>({total:xs.length,pass:xs.filter(x=>x.pass).length,fail:xs.filter(x=>!x.pass).length,infrastructure:xs.filter(x=>x.infrastructure).length});
result.summary={all:counts(result.cases),controls:counts(result.cases.filter(x=>x.category==='control')),regressions:counts(result.cases.filter(x=>x.category==='regression')),probes:counts(result.cases.filter(x=>x.category==='probe')),checks:Object.values(result.cases).reduce((n,r)=>n+Object.keys(r.checks).length,0)};
result.exit=network||pageErrors||result.cases.some(x=>x.infrastructure)?2:result.cases.some(x=>x.category!=='probe'&&!x.pass)?1:0;
await writeFile(join(out,'result.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({summary:result.summary,network,pageErrors,exit:result.exit}));process.exitCode=result.exit;
