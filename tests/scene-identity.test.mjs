import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const entry = process.env.VAX2_PUBLIC_ENTRY;
export const api = await import(entry ? pathToFileURL(entry).href : '@visualaid/core/explainer/v2');
export const review = revision => ({revision,reviewer:'Synthetic scene review',sourceFit:'checked',pixels:'checked',instruction:'checked'});
export function fixture({duplicate=false, missing=false, swap=false, dir='ltr', names, many=0, withheld=false, single=false}={}) {
  const claims=[], claim=(id,text,modelInput='allow')=>(claims.push({id,text,scope:'illustrative',sources:[],modelInput}),id);
  const arabic=dir==='rtl';
  const labels=names ?? [arabic?'محطة':'Depot',duplicate?(arabic?'محطة':'Depot'):(arabic?'مرفأ':'Harbor')];
  const entities=['a','b'].map((id,i)=>({id,label:claim(`${id}-name`,labels[i],withheld&&i===1?'deny':'allow'),description:claim(`${id}-desc`,i?'The water station.':'The land station.')}));
  const relationships=[{id:'outbound',kind:'flow',from:'a',to:'b',claim:claim('out-claim','The outbound route leads to water.')},
    {id:'return',kind:'flow',from:'b',to:'a',claim:claim('back-claim','The return route leads inland.')}];
  if (single || many) relationships.pop();
  const brief={version:2,id:'depot',title:'Fictional depot',objective:'Trace the two fictional routes.',policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},sources:[],claims,entities,relationships,
    task:{id:'depot',need:'process',prompt:'Which drawn parts connect?',keep:{entities:['a','b'],relationships:relationships.map(r=>r.id),claims:[]}}};
  const objects=[];
  const add=(id,entity,x,y,label=true)=>objects.push({id,...(entity?{entity}:{}),symbol:'station',transform:{move:[x,y]},...(label?{labelAt:[x,y-12]}:{})});
  add('a-one','a',20,100,!single||!missing);
  if (!single && !many) add('a-two','a',400,190,!missing);
  add('b-one','b',660,100);
  if (!many) add('decoration',null,310,285,false);
  for(let i=2;i<many;i++) add(`part-${i+1}`,'a',20+100*(i%13),340+90*Math.floor(i/13));
  const a2=single||many?'a-one':'a-two', from=swap?'a-one':a2, to=swap?a2:'a-one';
  const outVia=from==='a-one'?[[140,110],[330,110]]:[[530,200],[600,110]];
  const backVia=to==='a-one'?[[635,250],[55,250]]:[[635,250],[500,250]];
  const relations=[{relation:'outbound',from:{object:from,anchor:'out'},to:{object:'b-one',anchor:'in'},via:outVia},
    {relation:'return',from:{object:'b-one',anchor:'out'},to:{object:to,anchor:'in'},via:backVia}].slice(0,relationships.length);
  const stages=[{id:'overview',label:claim('overview-label','Overview'),note:claim('overview-note','Review the depot.'),entities:[],relations:[]},
    {id:'trace',label:claim('trace-label','Trace'),note:claim('trace-note','Follow the outbound route.'),entities:['a'],relations:['outbound']}];
  const draft={version:2,task:'depot',mode:'visual',rationale:'Trace the route through fictional stations.',stages,views:[{id:'map',type:'scene',size:many?[1440,1200]:[760,330],caption:claim('caption','Synthetic route map.'),objects,relations,
    symbols:{station:{shape:{type:'rect',width:38,height:20},anchors:{in:[0,.5],out:[1,.5]}}}}]};
  return {brief,draft};
}

// The Chromium runner reuses the fixtures, not the Node tests.
if (process.env.VAX2_SCENE_BROWSER !== '1') {
  for (const swap of [false,true]) test(`two directions, authored instance choices ${swap?'swapped':'original'}`,()=>{
    const {brief,draft}=fixture({swap,missing:true}), h=api.createExplainerHost(brief), c=h.compile(draft);
    assert.equal(c.outcome,'visual');
    const ends=draft.views[0].relations.map(r=>({from:r.from.object,to:r.to.object}));
    const release=h.approve(c,review(c.artifact.revision)), archive=h.archive(release);
    for(const {spec} of [h.authorPreview(c),h.render(c),h.render(release)]) {
      const v=spec.views[0];
      console.log('projection endpoints',JSON.stringify(v.relations.map(r=>r.ends)));
      assert.deepEqual(v.relations.map(r=>r.ends),ends,'the public projection must retain authored object choice');
      assert.deepEqual(v.relations.map(r=>[r.id,r.from,r.to,r.claim,r.text,r.points]),[
        ['outbound','a','b','out-claim','The outbound route leads to water.',[swap?[58,110]:[438,200],...draft.views[0].relations[0].via,[660,110]]],
        ['return','b','a','back-claim','The return route leads inland.',[[698,110],...draft.views[0].relations[1].via,swap?[400,200]:[20,110]]]]);
      assert.deepEqual(v.objects.map(o=>o.id),['a-one','a-two','b-one','decoration']);
    }
    assert(c.diagnostics.some(d=>d.code==='scene-unlabelled-object' && d.path==='/views/0/objects/1/labelAt' && d.repair.includes('labelAt')));
    assert(c.diagnostics.some(d=>d.code==='scene-unlabelled-endpoint' && d.path===(swap?'/views/0/relations/1/to/object':'/views/0/relations/0/from/object')));
    const fresh=api.createExplainerHost(brief), reopened=fresh.reopen(JSON.parse(JSON.stringify(archive)));
    assert(reopened.ok);
    assert.deepEqual(reopened.diagnostics,c.diagnostics);
    assert.deepEqual(fresh.archive(reopened.release),archive);
    assert.deepEqual(fresh.render(reopened.release),h.render(release));
  });
  test('scene bounds through public compile, approve and reopen; shared inert-data checks remain',()=>{
    const {brief,draft}=fixture({many:100}), h=api.createExplainerHost(brief), c=h.compile(draft);
    console.log('100 objects',c.outcome,JSON.stringify(c.diagnostics));
    assert.equal(c.outcome,'visual');
    assert.equal(h.authorPreview(c).spec.views[0].objects.length,100);
    const a=h.archive(h.approve(c,review(c.artifact.revision))), reopened=h.reopen(a);
    assert(reopened.ok);
    assert.deepEqual(h.archive(reopened.release),a);
    assert.equal(h.render(reopened.release).spec.views[0].objects.at(-1).id,'part-100');
    const over=structuredClone(draft);
    over.views[0].objects.push({...over.views[0].objects.at(-1),id:'part-101'});
    const invalid=h.compile(over);
    console.log('101 objects',invalid.outcome,JSON.stringify(invalid.diagnostics));
    assert.equal(invalid.outcome,'invalid');
    assert.deepEqual(invalid.diagnostics.map(d=>[d.code,d.path]),[['resource-limit','/views/0/objects']]);
    assert.match(invalid.diagnostics[0].repair,/split/i);
    const other=structuredClone(draft); other.stages=Array(101).fill(draft.stages[0]);
    assert.equal(h.compile(other).diagnostics[0].code,'invalid-json');
    const bad=structuredClone(draft); Object.defineProperty(bad.views[0].objects[0],'labelAt',{get(){assert.fail('must not execute accessors');}});
    assert.equal(h.compile(bad).diagnostics[0].code,'invalid-json');
    const budget=structuredClone(draft);budget.views.push(...Array.from({length:4},(_,i)=>({...structuredClone(draft.views[0]),id:`map-${i}`})));
    assert.equal(h.compile(budget).diagnostics[0].code,'invalid-json');
  });
  test('duplicate diagnostics do not disclose withheld label equality or text',()=>{
    for(const withheld of [false,true]) {
      const {brief,draft}=fixture({duplicate:true,single:true,withheld}), h=api.createExplainerHost(brief), c=h.compile(draft);
      assert.equal(c.outcome,'visual');
      const writer=h.authorPreview(c), human=h.render(c);
      assert.equal(human.spec.views[0].objects[1].entity.label,'Depot');
      assert.equal(writer.spec.views[0].objects[1].entity.label,withheld?'[Withheld: b-name]':'Depot');
      assert.equal(c.diagnostics.some(d=>d.code==='scene-duplicate-name'),!withheld);
      const a=h.archive(h.approve(c,review(c.artifact.revision))), reopened=h.reopen(a);
      assert(reopened.ok);
      assert.deepEqual(reopened.diagnostics,c.diagnostics);
    }
  });
  test('the selected object survives a withheld, source-backed route claim',()=>{
    const {brief,draft}=fixture();
    const source={id:'synthetic-record',label:'Synthetic audit record',locator:'Fixture row 1',revision:'fixture-1',status:'checked'};
    brief.sources.push(source);
    const claim=brief.claims.find(c=>c.id==='out-claim');
    Object.assign(claim,{scope:'source-backed',sources:[source.id],modelInput:'deny'});
    const h=api.createExplainerHost(brief), c=h.compile(draft);
    assert.equal(c.outcome,'visual');
    const saved=h.archive(h.approve(c,review(c.artifact.revision))), fresh=api.createExplainerHost(brief), reopened=fresh.reopen(saved);
    assert(reopened.ok);
    const writer=fresh.authorPreview(reopened.release), human=fresh.render(reopened.release);
    assert.deepEqual(human.spec.refs,[source]);
    assert.deepEqual(writer.spec.refs,[]);
    assert(!JSON.stringify(writer).includes(claim.text));
    assert.deepEqual(human.spec.views[0].relations[0].ends,{from:'a-two',to:'b-one'});
    assert.deepEqual(writer.spec.views[0].relations[0],{...human.spec.views[0].relations[0],text:'[Withheld: out-claim]'});
    source.status='unverified';
    assert.equal(api.createExplainerHost(brief).compile(draft).diagnostics[0].code,'source-unverified');
  });
  if (process.env.VAX2_SCENE_ARCHIVE_CAPTURE) test('capture legacy archive from starting package',async()=>{
    const {brief,draft}=fixture({missing:true,duplicate:true}),h=api.createExplainerHost(brief),c=h.compile(draft);
    await writeFile(process.env.VAX2_SCENE_ARCHIVE_CAPTURE,JSON.stringify(h.archive(h.approve(c,review(c.artifact.revision))),null,2)+'\n');
  });
  test('reopen already approved ambiguous archive without changing revision or state identifiers',async()=>{
    const a=JSON.parse(await readFile(new URL('scene-identity-legacy-d018312.json',import.meta.url),'utf8'));
    const {brief}=fixture({missing:true,duplicate:true}),h=api.createExplainerHost(brief),r=h.reopen(a);
    assert(r.ok);assert.deepEqual(h.archive(r.release),a);
    console.log('legacy readback',JSON.stringify({revision:r.release.revision,stateKey:r.release.stateKey,diagnostics:r.diagnostics}));
    assert(r.diagnostics.some(d=>d.code==='scene-unlabelled-object'));
    assert(r.diagnostics.some(d=>d.code==='scene-duplicate-name'));
  });
}
