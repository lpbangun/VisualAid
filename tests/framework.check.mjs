import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createExplainerHost, prepareIllustration, acquireIllustration, reviewIllustration, readStored, writeStored, proposalSchema } from '@visualaid/core/explainer/v2';
import { exchanger, editorial, trend, words, earthrise } from '../framework/scenarios.mjs';
import { feedbackStrip } from '../framework/feedback-strip.mjs';

const file = n => readFileSync(new URL(`../fixtures/${n}`,import.meta.url));
const manifest = JSON.parse(file('earthrise.json'));
const basis = {sha256:manifest.sha256,width:2400,height:2400};
const photo = () => ({id:'earthrise',kind:'photo',manifest:structuredClone(manifest),bytes:file('earthrise.jpg'),rights:{display:{status:'allow',evidence:'Pinned manifest'},adaptation:{status:'allow',evidence:'Host approved removable overlay'},modelIngestion:{status:'unknown'}}});
const diagnostic = (r,code,path) => { assert.equal(r.artifact,null);assert.equal(r.diagnostics[0].code,code);if(path!==undefined)assert.equal(r.diagnostics[0].path,path); assert(r.diagnostics[0].repair); };
const approval = r => ({revision:r.artifact.revision,reviewer:'Local fixture author',sourceFit:'checked',pixels:r.artifact.mode==='words'?'not-applicable':'checked',instruction:'checked'});
const approvalRelease = (host,r) => host.approve(r,approval(r));

test('public discovery, strict draft, immutable result and input boundary', () => {
  const {brief,draft}=exchanger(), host=createExplainerHost(brief);
  assert.equal(host.discover().version,2);assert.equal(proposalSchema.properties.version.const,2);assert.equal(host.authorBrief().task.id,draft.task);
  const out=host.compile(draft);assert.equal(out.outcome,'visual');
  assert.equal(host.render(out).spec.phase,'preview');assert.equal(host.render(out).spec.followUp,false);
  const r=approvalRelease(host,out);assert.equal(host.render(r).spec.followUp,true);
  brief.claims[0].text='changed'; draft.views[0].objects[0].id='changed'; out.artifact.revision='changed';
  assert.equal(host.render(out).spec.views[0].objects[0].entity.label,'Housing');
  assert.throws(()=>host.render(structuredClone(out)),/prepared/);
  assert.throws(()=>host.approve(out,{...approval(r),sourceFit:'unchecked'}),/required host review/);
  diagnostic(host.compile({version:88}),'unsupported-version','/version');
  let invoked=false; const getter={get version(){invoked=true;return 2;}};
  diagnostic(host.compile(getter),'invalid-json','');assert.equal(invoked,false);
  const bad=exchanger().draft;bad.views[0].objects[1].markup='<svg></svg>';
  diagnostic(host.compile(bad),'invalid-field','/views/0/objects/1/markup');
  const effect=exchanger().draft;effect.events=[{effect:'send'}];diagnostic(host.compile(effect),'invalid-field','/events');
  const noEvent=exchanger();noEvent.brief.policy.followUp=false;
  diagnostic(createExplainerHost(noEvent.brief).compile(noEvent.draft),'event-denied','/followUp');
});

test('complex scene verifies endpoints, nesting, bounds, type and declared obligations', () => {
  const {brief,draft}=exchanger(), host=createExplainerHost(brief); const r=host.compile(draft);
  const v=host.render(r).spec.views[0]; assert.equal(v.relations.length,10);assert.equal(v.objects.length,13);
  const port=v.relations.find(r=>r.id==='warm-leave').points.at(-1);
  assert(Math.abs(port[0]-686.6)<1e-8 && Math.abs(port[1]-56.2)<1e-8);
  for (const [code,path,change] of [
    ['relationship-mismatch','/views/0/relations/0/from/object',d=>{d.views[0].relations[0].from.object='in-b';}],
    ['unknown-anchor','/views/0/relations/0/from/anchor',d=>{d.views[0].relations[0].from.anchor='void';}],
    ['obligation-missing','/task/keep/relationships/9',d=>{d.views[0].relations.pop();}],
    ['geometry-conflict','/views/0/objects/0/parent',d=>{d.views[0].objects[0].parent='mount';}],
    ['geometry-conflict','/views/0/relations/4',d=>{d.views[0].objects.find(o=>o.id==='warm').transform.move[0]=200;}],
    ['geometry-conflict','/views/0/objects/2/transform',d=>{d.views[0].objects[2].transform.move[0]=1000;}],
    ['no-op-stage','/stages/1',d=>{d.stages[1].entities=[];d.stages[1].relations=[];}],
    ['unknown-reference','/stages/1/entities/0',d=>{d.stages[1].entities=['never-drawn'];}],
  ]) {const d=structuredClone(draft);change(d);diagnostic(host.compile(d),code,path);}
  const unlinked=structuredClone(brief);delete unlinked.task.correspondence;
  diagnostic(createExplainerHost(unlinked).compile(draft),'missing-correspondence','/task/correspondence');
  assert.throws(()=>createExplainerHost(brief,{themes:{bad:{paper:'#ffffff',ink:'#aaaaaa',neutral:'#aaaaaa',primary:'#aaaaaa',secondary:'#aaaaaa',tertiary:'#aaaaaa'}}}),e=>e.issue.code==='contrast');
  assert.throws(()=>createExplainerHost(brief,{themes:{bad:{paper:'#fffbe1',ink:'#222222',neutral:'#222222',primary:'#222222',secondary:'#222222',tertiary:'#222222'}}}),e=>e.issue.code==='surface-role');
});

test('graph preserves values and units; no mislabeled measure or implied spacing', () => {
  const {brief,draft}=trend();const out=createExplainerHost(brief).compile(draft);assert.equal(out.outcome,'visual');
  const edited=structuredClone(brief);edited.datasets[0].rows[2].y=-12.5;
  const h=createExplainerHost(edited); assert.equal(h.render(h.compile(draft)).spec.views[0].rows[2].y,-12.5);
  draft.views[0].encoding='bars';diagnostic(h.compile(draft),'encoding-mismatch','/views/0/encoding');
  delete edited.datasets[0].x.unit;
  assert.throws(()=>createExplainerHost(edited),e=>e.issue.path==='/datasets/0/x/unit');
  edited.datasets[0].x.unit='min';edited.datasets[0].rows[1].x=0;
  assert.throws(()=>createExplainerHost(edited),e=>e.issue.path==='/datasets/0/rows/1/x');
});

test('extensions cannot substitute factual strings, endpoints or values after expansion', () => {
  const {brief,draft}=editorial();const host=createExplainerHost(brief,{extensions:[feedbackStrip]});
  const good=host.compile(draft);assert.equal(good.outcome,'visual');assert.equal(good.artifact.extensionBindings[0].revision,'strip-2');
  diagnostic(createExplainerHost(brief).compile(draft),'unknown-reference','/views/0/type');
  const rev=structuredClone(draft);rev.views[0].revision='unsupported';diagnostic(host.compile(rev),'extension-version','/views/0/revision');
  const attack=structuredClone(draft);attack.views[0].props.entities.reverse();diagnostic(host.compile(attack),'relationship-mismatch','/views/0/$expanded/relations/0/from/object');
  const malformed=structuredClone(draft);malformed.views[0].props.value=99;diagnostic(host.compile(malformed),'extension-input','/views/0/props');
  for (const [code,p,alter] of [
    ['extension-output','/views/0/$expanded/objects/0/label',v=>{v.objects[0].label='invented claim';}],
    ['unknown-reference','/views/0/$expanded/caption',v=>{v.caption='unadmitted';}],
    ['extension-output','/views/0/$expanded/objects/0/quantity',v=>{v.objects[0].quantity=9;}],
  ]) {
    const extended={...feedbackStrip,expand(props,ctx){const v=feedbackStrip.expand(props,ctx);alter(v);return v;}};
    diagnostic(createExplainerHost(brief,{extensions:[extended]}).compile(draft),code,p);
  }
});

test('task fit and prior observation recommendations preserve optionality and private content', () => {
  const {brief,draft}=words();
  brief.claims.push({id:'withheld',text:'Do not project this fixture marker',scope:'illustrative',sources:[],modelInput:'deny'});
  brief.supports={hint:'rule',detail:'withheld'};
  brief.observation={task:'units',conditions:{help:'none',setup:'comparable'},outcome:'matched'};
  brief.selfReport='Private fixture report';
  let host=createExplainerHost(brief);
  assert.match(host.authorBrief().recommendation.basis,/unknown, not evidence of low skill/);
  assert.doesNotMatch(JSON.stringify(host.authorBrief()),/Private fixture|fixture marker/);
  assert.equal(host.compile(draft).receipt.timing.mastery,'not-assessed');
  brief.policy.observationConsent=true;host=createExplainerHost(brief);
  const r=host.compile(draft);assert.equal(r.outcome,'words');assert.equal(r.receipt.timing.support,'optional-on-demand');
  assert.deepEqual(r.receipt.supports,['hint','detail']); // allowed on the host, not sent to writer
  assert.deepEqual(host.authorBrief().supports,{hint:'rule'});
  assert.equal(host.compile({...draft,mode:'no-fit'}).receipt.timing.when,'do-not-insert');
  const unsupported=structuredClone(brief);unsupported.task.need='other';delete unsupported.task.words;
  assert.equal(createExplainerHost(unsupported).compile(draft).outcome,'no-fit');
});

test('photo allow/deny/unknown split, immutable raster and explicit fit approval', () => {
  const a=photo(), {brief,draft}=earthrise(basis), host=createExplainerHost(brief,{assets:[a]});
  const r=host.compile(draft);assert.equal(r.outcome,'visual');assert.equal(host.authorImage('earthrise'),null);
  assert.deepEqual(host.authorBrief().assets[0].permissions,{display:'allow',adaptation:'allow',modelIngestion:'unknown'});
  assert.equal(host.render(r).spec.phase,'preview');
  assert.throws(()=>host.archive(r),/host-approved/);
  const original=Buffer.from(a.bytes);a.bytes[100]^=1;a.manifest.attribution='mutated';
  const meta=host.render(r);assert.deepEqual(Buffer.from(meta.media[0].base64,'base64'),original);
  assert.notEqual(meta.spec.views[0].provenance.attribution,'mutated');
  diagnostic(createExplainerHost(brief,{assets:[a]}).compile(draft),'asset-unavailable','/views/0/asset');
  const source=photo();source.rights.adaptation={status:'deny'};
  diagnostic(createExplainerHost(brief,{assets:[source]}).compile(draft),'rights-deny','/views/0/pins');
  const plain=earthrise(basis,'plain');assert.equal(createExplainerHost(plain.brief,{assets:[source]}).compile(plain.draft).outcome,'visual');
  source.rights.display={status:'unknown'};
  diagnostic(createExplainerHost(brief,{assets:[source]}).compile(draft),'rights-unknown','/views/0/asset');
  source.rights.modelIngestion={status:'allow',evidence:'Fixture-only separate decision'};
  const ingestion=createExplainerHost(brief,{assets:[source]});assert.equal(ingestion.authorImage('earthrise').basis.sha256,basis.sha256);
  diagnostic(ingestion.compile(draft),'rights-unknown','/views/0/asset');
  source.rights.modelIngestion={status:'deny'};
  assert.equal(createExplainerHost(brief,{assets:[source]}).authorImage('earthrise'),null);
  const bad=structuredClone(draft);bad.views[0].basis.width=400;diagnostic(host.compile(bad),'asset-basis-mismatch','/views/0/basis/width');
  const misfit=structuredClone(draft);delete misfit.views[0].pins;diagnostic(host.compile(misfit),'task-form-mismatch','/views');
  const crop=earthrise(basis,'turned');crop.draft.views[0].pins[0].at=[0,0];
  diagnostic(createExplainerHost(crop.brief,{assets:[photo()]}).compile(crop.draft),'geometry-conflict','/views/0/pins/0/at');
});

test('revision/attestation, source/rights mutation, and historical artifact protection', () => {
  const {brief,draft}=earthrise(basis), asset=photo(), host=createExplainerHost(brief,{assets:[asset]});
  const r=host.compile(draft), original=approvalRelease(host,r), archive=host.archive(original);
  const revised=host.revise(original,original.revision,{...draft,theme:'mineral'});
  assert.notEqual(revised.artifact.revision,original.revision);assert.equal(revised.artifact.stateKey,original.stateKey);
  const stale=host.revise(revised,original.revision,draft);diagnostic(stale,'stale-revision','/baseRevision');assert.equal(stale.retained,revised.artifact.revision);
  assert.throws(()=>host.approve(revised,approval(r)),/stale/);
  const broken={...draft,version:8};assert.equal(host.revise(original,original.revision,broken).retained,original.revision);
  const changed=structuredClone(draft);changed.views[0].pins[0].at[0]=.61;
  assert.notEqual(host.revise(original,original.revision,changed).artifact.stateKey,original.stateKey);
  assert.equal(createExplainerHost(brief,{assets:[asset]}).reopen(archive).release.revision,original.revision);
  const fake=structuredClone(archive);fake.artifact.refs[0].revision='made-up';assert.equal(host.reopen(fake).diagnostics[0].code,'revision-mismatch');
  brief.sources[0].revision='new-review';
  assert.equal(createExplainerHost(brief,{assets:[asset]}).reopen(archive).diagnostics[0].code,'host-evidence-changed');
  brief.sources[0].status='withdrawn';
  const withdrawn=createExplainerHost(brief,{assets:[asset]});diagnostic(withdrawn.compile(draft),'source-unverified','/views/0/pins/0/entity');
  assert.equal(withdrawn.authorBrief().claims.length,0);
  asset.rights.display={status:'deny'};
  assert.equal(createExplainerHost(earthrise(basis).brief,{assets:[asset]}).reopen(archive).diagnostics[0].code,'host-evidence-changed');
  assert.equal(host.archive(original).artifact.assets[0].basis.sha256,basis.sha256);
});

test('adapter gates and review use the real adapter protocol without provider or network', async () => {
  const input={id:'imaginary',prompt:'Imagine a fictional observatory.'};let calls=0;
  const req=prepareIllustration(input), adapter={id:'fixture',route:'simulated',async request(r){calls++;assert.deepEqual(r,req);return {mime:'image/png',bytes:file('observatory.png'),provenance:{requestId:'one',model:'premade'},usage:{imageCount:1}};}};
  const config={route:'simulated',capability:{status:'verified',adapterId:'fixture'},adapter};
  for (const [h,status] of [[undefined,'disabled'],[{...config,capability:{status:'unverified'}},'unverified'],[{...config,adapter:null},'unavailable'],[config,'consent-missing']]) {
    const r=await acquireIllustration(input,h);assert.equal(r.status,status);assert.equal(r.called,false);
  }
  assert.equal(calls,0);
  const rr=await acquireIllustration(input,{...config,authorization:{route:'simulated',adapterId:'fixture',sceneId:req.sceneId}});
  assert.equal(rr.status,'review-required');assert.equal(rr.usage.imageCount,1);assert.equal(calls,1);
  assert.throws(()=>reviewIllustration(rr,()=>({sha256:'wrong',reviewer:'Host',alt:'Test'})),/exact returned bytes/);
  assert.equal(reviewIllustration(rr,(bytes,{basis})=>{assert.deepEqual(Buffer.from(bytes),file('observatory.png'));return {sha256:basis.sha256,reviewer:'Host',alt:'Fictional scene'};}).review,'host-reviewed');
});

test('persistence distinguishes CAS conflict, invalid record, outage and unconfirmed write', async () => {
  let old=null;
  const store={read:()=>old,compareAndSwap(_scope,base,value){if((old?.token ?? null)!==base)return {status:'conflict'};old={token:String(+(old?.token ?? 0)+1),value};return {status:'written',token:old.token};}};
  assert.deepEqual(await readStored(store,'slot'),{ok:true,record:null});
  assert.deepEqual(await writeStored(store,'slot',null,{draft:'one'}),{ok:true,record:{token:'1',value:{draft:'one'}}});
  assert.equal((await writeStored(store,'slot',null,{draft:'other'})).code,'stale-write');
  assert.equal((await writeStored({...store,compareAndSwap(){throw Error('private');}},'slot','1',{draft:'other'})).code,'write-failed');
  assert.equal((await writeStored({...store,compareAndSwap(){return {status:'written',token:'2'};}},'slot','1',{draft:'other'})).code,'unconfirmed-write');
  assert.equal((await writeStored(store,'slot','1',{draft:undefined})).code,'write-failed');
  assert.equal((await readStored({read:()=>({token:'1',value:null})},'slot')).code,'invalid-record');
  assert.equal((await readStored(store,'slot')).record.value.draft,'one');
});
