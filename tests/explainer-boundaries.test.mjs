import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as v1 from '../src/explainer/index.mjs';
import * as v2 from '../src/explainer/v2/index.mjs';
import { costGap } from '../explainer-consumer/cost-gap.mjs';
import { exchanger, editorial, trend, words } from '../framework-consumer/scenarios.mjs';
import { feedbackStrip } from '../framework-consumer/feedback-strip.mjs';
import { bytes, marker, privateSource, privateMedia, review, syntheticRaster } from './boundary-fixture.mjs';

const packFile = name => JSON.parse(readFileSync(new URL(`../explainer-consumer/packs/${name}.json`,import.meta.url)));
const mirror = packFile('mirror');
mirror.pack.parameters.find(p=>p.id==='object').initial=20;
const legacy = (bind,props={}) => v1.createExplainerHost(mirror.pack,{extensions:[{type:'x-probe',revision:'probe',bind}]}).compose({...mirror.proposal,rows:[...mirror.proposal.rows,[{type:'x-probe',props}]]});
const curve = api => api.fact('mirror-curve','curve');
for (const [name, bind, props] of [
  ['invented 999', (_,a)=>{curve(a); return {imageDistance:999};}],
  ['writer echo', (p,a)=>{curve(a); return {statement:p.text};}, {text:'PRIVATE-WRITER-ECHO'}],
  ['cross-block borrowing', (_,a)=>{curve(a); return {statement:mirror.pack.facts.find(f=>f.id==='next-move').value};}],
  ['same-valued scalar substitution', (p,a)=>({y:{...curve(a).y,unit:p.unit}}), {unit:'cm'}],
  ['mislabelled scalar', (_,a)=>({imageDistance:curve(a).y.domain[1]})],
  ['mislabelled subtree', (_,a)=>({x:curve(a).y})],
  ['correct arithmetic supplied as a literal', (_,a)=>{curve(a);return {imageDistance:20};}],
  ['untrusted output key', (_,a)=>{curve(a);return {'PRIVATE-WRITER-KEY':999};}],
]) test(`v1 rejects ${name} with output path only`,()=>{
  const r=legacy(bind,props); console.log(name,r.outcome,r.receipt.reason);
  assert.equal(r.outcome,'invalid'); assert.equal(r.artifact,null);
  assert.match(r.receipt.reason,/^\/rows\/\d+\/0\/value\//); assert.doesNotMatch(r.receipt.reason,/999|PRIVATE|imageDistance/);
});

test('v1 checks actual subtrees, explicit field selectors and kernel derivation without claiming semantics',()=>{
  const r=legacy((_,a)=>({x:curve(a).x, yUnit:a.source('mirror-curve','curve',['y','unit']), initialImage:a.curveAtInitial('mirror-curve','image')}));
  assert.equal(r.outcome,'visual',r.receipt.reason);
  const value=v1.runtimeSpec(r).rows.at(-1)[0].value;
  assert.deepEqual(value.initialImage,{kind:'finite',value:20,exact:true}); assert.equal(value.yUnit,'cm');
  const receipt=r.receipt.extensions[0]; console.log('derived',JSON.stringify({value,receipt}));
  assert.equal(receipt.scope,'source paths and core evaluations; not field semantics or factual truth');
  assert.equal(receipt.runtime,'trusted-host-extension; not verified');
  assert.deepEqual(receipt.outputs.map(x=>[x.check,x.path,x.source]),[
    ['subtree-identity','/x',['x']],['source-selector','/yUnit',['y','unit']],['curve-at-initial','/initialImage',['series',0]],
  ]);
  const bound = legacy((_,a)=>{const c=curve(a);return {cursor:c.cursor,series:c.series,x:c.x};});
  assert.equal(bound.outcome,'visual',bound.receipt.reason);
  assert(bound.receipt.extensions[0].outputs.some(o=>o.path==='/cursor'&&o.check==='curve-cursor-reference'));
  let borrowed;
  assert.equal(legacy((_,a)=>borrowed=a.source('mirror-curve','curve',['title'])).outcome,'visual');
  assert.equal(legacy((_,a)=>{curve(a);return borrowed;}).outcome,'invalid');
  assert.equal(legacy((_,a)=>a.source('mirror-note','text',[])).outcome,'invalid','selector must not bypass the reserved reveal');
});

test('shipped cost-gap keeps its artifact key and compiled rows bit-for-bit',()=>{
  const {pack,proposal}=packFile('print-shop'); const r=v1.createExplainerHost(pack,{extensions:[costGap]}).compose(proposal);
  const spec=v1.runtimeSpec(r), digest=createHash('sha256').update(JSON.stringify(spec.rows)).digest('hex');
  console.log('cost-gap',spec.key,digest);
  assert.equal(r.outcome,'visual');
  assert.deepEqual([spec.key,digest],['visualaid-explainer-v1-ec5d9382bde2cd1279d640a2e637134fff0235e92b7845b7de982042c8809af7','57e23518495ed79fbc2bf951dde83c3d3394a1998404b9d496f3774519017e09']);
});

const leaves=(o,at='')=>o && typeof o==='object' ? Object.entries(o).flatMap(([k,x])=>leaves(x,`${at}/${k}`)) : [[at,o]];
const at=(o,path)=>path.split('/').slice(1).reduce((x,k)=>x?.[k.replaceAll('~1','/').replaceAll('~0','~')],o);
const scan = o => assert.doesNotMatch(JSON.stringify(o),/PRIVATE-(TEXT|SOURCE|MANIFEST)-/);
const pictures = () => syntheticRaster('deny');
for (const [make,opts] of [[exchanger,{}],[editorial,{extensions:[feedbackStrip]}],[trend,{}],[words,{}],[pictures,{}]]) {
  test(`v2 deny and unknown across every reachable claim: ${make.name}`,()=>{
    const {brief,draft,assets=[]}=make();
    const ids=new Map(brief.claims.map(c=>[marker(c.id),c.id]));
    for (const c of brief.claims) c.text=marker(c.id);
    const host0=v2.createExplainerHost(brief,{...opts,assets});
    const r0=host0.compile(draft); assert(r0.artifact,JSON.stringify(r0.diagnostics));
    const reachable=leaves(host0.render(r0).spec).filter(([,x])=>ids.has(x));
    assert(reachable.length>0);
    console.log(make.name,JSON.stringify(reachable.map(([p])=>p)));
    for (const permission of ['deny','unknown']) for (const id of new Set(reachable.map(([,x])=>ids.get(x)))) {
      const b=structuredClone(brief);
      // Unique markers on the other claims are only for discovery; clear them for this single-claim trial.
      for (const c of b.claims) if (c.id===id) c.modelInput=permission; else c.text=`Public fixture ${c.id}`;
      const host=v2.createExplainerHost(b,{...opts,assets});
      const r=host.compile(draft); assert(r.artifact,JSON.stringify(r.diagnostics));
      const human=host.render(r);
      const writer=host.authorPreview?.(r) ?? human; // baseline-reproduction only, never an integration pattern
      assert.match(JSON.stringify(human.spec),new RegExp(marker(id)));
      for(const output of [host.authorBrief(),r,writer]) assert(!JSON.stringify(output).includes(marker(id)),`${permission} ${id} leaked`);
      assert.equal(human.audience,'host-only'); assert.equal(writer.audience,'writer');
      for (const [p,x] of reachable.filter(([,x])=>ids.get(x)===id)) {
        assert(writer.redacted.some(red=>red.path===p && red.reason===`model-input-${permission}`),p);
        assert.match(at(writer.spec,p),/Withheld/);
      }
    }
  });
}

test('v2 withholds an entire dataset, not just y values or axis text',()=>{
  for (const perm of ['deny','unknown']) {
    const {brief,draft}=trend(); const data=brief.datasets[0];
    brief.claims.find(c=>c.id===data.claim).modelInput=perm;
    data.x={label:'PRIVATE-TEXT-X-END',unit:'ms'};data.y={label:'PRIVATE-TEXT-Y-END',unit:'kg'};
    data.rows[1]={x:1.59123,y:993.83721};
    const host=v2.createExplainerHost(brief), r=host.compile(draft), human=host.render(r), writer=host.authorPreview?.(r)??human;
    const v=writer.spec.views[0];
    assert.equal(human.spec.views[0].rows[1].y,993.83721);
    assert.equal(v.withheld,`model-input-${perm}`); assert.equal(v.rows,undefined);assert.equal(v.x,undefined);assert.equal(v.y,undefined);
    for (const o of [writer,r,host.authorBrief()]) assert.doesNotMatch(JSON.stringify(o),/1\.59123|993\.83721|PRIVATE-TEXT/);
  }
});

test('v2 safe revision results and previews survive archive/readback/reopen; only allow projects raster bytes',async()=>{
  for (const ingestion of ['deny','unknown','allow']) {
    const {brief,draft,assets}=syntheticRaster(ingestion);
    for (const c of brief.claims) {c.modelInput=ingestion==='deny'?'deny':'unknown'; c.text=marker(c.id);}
    const host=v2.createExplainerHost(brief,{assets});
    let r=host.compile(draft); const original=r.artifact.stateKey;
    for (const rationale of ['First edit','Second edit']) {
      const edited=host.revise(r,r.artifact.revision,{...draft,rationale});
      assert.equal(edited.artifact.parent,r.artifact.revision); assert.equal(edited.artifact.stateKey,original);
      scan(edited); r=edited;
    }
    const bad=host.revise(r,r.artifact.revision,{...draft,views:[{...draft.views[0],caption:'no-such-claim'}]});
    assert.equal(bad.retained,r.artifact.revision); scan(bad);
    const release=host.approve(r,review(r)), archive=host.archive(release);
    let saved;
    const store={read:()=>saved??null, compareAndSwap(_key,token,value){assert.equal(token,null);saved={token:'fixture-1',value};return {status:'written',token:saved.token};}};
    const written=await v2.writeStored(store,'release',null,archive);
    const fresh=v2.createExplainerHost(brief,{assets}), reopened=fresh.reopen(written.record.value);
    assert(reopened.ok); assert.deepEqual(fresh.archive(reopened.release),archive);
    const human=fresh.render(reopened.release), writer=fresh.authorPreview(reopened.release);
    for (const o of [r,writer,host.authorBrief()]) scan(o);
    assert.deepEqual(writer.spec.refs,[]);assert.deepEqual(r.artifact.refs,[]);assert.deepEqual(r.artifact.bindings,[]);
    assert.equal(human.spec.refs[0].label,privateSource); assert.equal(human.spec.views[0].provenance.attribution,privateMedia);
    assert.equal(writer.spec.phase,'preview'); assert.equal(writer.spec.followUp,false);
    assert.deepEqual(writer.spec.views[0].size,human.spec.views[0].size);
    assert.deepEqual(writer.spec.views[0].pins.map(p=>p.xy),human.spec.views[0].pins.map(p=>p.xy));
    assert.deepEqual(Buffer.from(human.media[0].base64,'base64'),bytes);
    assert.equal(JSON.stringify(writer).includes(bytes.toString('base64')),ingestion==='allow');
    assert.equal(host.authorImage('earthrise')!==null,ingestion==='allow');
    if(ingestion!=='allow') assert.equal(writer.media[0].withheld,`model-ingestion-${ingestion}`);
    console.log('reopened',JSON.stringify({ingestion,revision:archive.revision,stateKey:archive.stateKey,token:written.record.token,hostRaster:true,writerRaster:!!writer.media[0].base64}));
  }
});
