import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { defaultStyle, getStyle, styles, manifest, replayDigest, styledIllustrationRequest, acquireStyledIllustration } from '@visualaid/core/explorer';
import { importReplay, inspectReplay } from '@visualaid/core/explorer/replay';
import { demoFixtures, imageInput } from '../examples/explorer/fixtures.mjs';

const basedOn = (await demoFixtures()).examples.workshop;
const replay = {id:'only-a-test',origin:{kind:'fixture'},style:defaultStyle,passage:'Fixture for contract testing.',writerPrompt:'Only a test prompt.',...basedOn.input};
function bundleFor(input) {
  const {digest,revision,outcome} = inspectReplay(input);
  return {version:1,replay:input,review:{replaySha256:digest,revision,reviewer:'Test harness marker only',display:'cleared',writerPrompt:'cleared',sourceFit:'checked',pixels:outcome==='visual'?'checked':'not-applicable',instruction:'checked'}};
}

test('catalog drill-down links resolve and same facts survive two named styles for three use cases', async () => {
  assert.equal(getStyle(),styles[defaultStyle]);
  assert.throws(()=>getStyle('__proto__'),/Unknown/);
  const {examples,recommendation} = await demoFixtures();
  assert.equal(recommendation,'optional-on-demand');
  const ids = new Set(manifest.components.map(e=>e.id));
  assert.equal(ids.size,manifest.components.length);
  for (const entry of manifest.components) {
    assert.ok(manifest.levels.includes(entry.level) && entry.inputs && entry.accessibility && entry.limits);
    assert.ok(entry.related.every(id=>ids.has(id)) && examples[entry.example]);
    const {input} = examples[entry.example];
    const path = entry.pointer?.slice(1).split('/');
    if (path) assert.notEqual(path.reduce((value,key)=>value[key],path[0]==='brief'?input:input.draft),undefined);
  }
  for (const id of ['workshop','printing','water']) {
    const a = examples[id].variants['field-notes'], b = examples[id].variants['technical-plate'];
    const {theme,revision,...same} = a.projection.spec;
    assert.equal(same.phase,'released');
    assert.notEqual(revision,b.projection.spec.revision);
    assert.notDeepEqual(theme,b.projection.spec.theme);
    const {theme:_t,revision:_r,...otherSame} = b.projection.spec;
    assert.deepEqual(same,otherSame);
  }
});

test('replay requires exact admitted writer output and separate matching review', () => {
  const original = bundleFor(replay);
  const imported = importReplay(original);
  assert.deepEqual(imported.declaration,replay.draft);
  assert.deepEqual(imported.origin,{kind:'fixture'});
  assert.equal(imported.writerPrompt,replay.writerPrompt);
  assert.equal(imported.projection.spec.revision,original.review.revision);
  for (const change of [b=>b.replay.passage+=' tampered',b=>b.replay.writerPrompt+=' tampered',b=>b.replay.draft.rationale+=' tampered',b=>b.review.revision='a'.repeat(64),b=>b.review.display='unknown',b=>b.review.writerPrompt='unknown']) {
    const mutated = structuredClone(original); change(mutated);
    assert.throws(()=>importReplay(mutated),/require a cleared host review/);
  }
  assert.throws(()=>importReplay({version:1,replay}),/separate host review/);
  assert.throws(()=>inspectReplay({...replay,brief:{...replay.brief,selfReport:'Not admitted'}}),/Exclude learner context/);
  assert.throws(()=>inspectReplay({...replay,style:'technical-plate'}),/exact named style/);
  assert.throws(()=>inspectReplay({...replay,draft:{...replay.draft,views:[{type:'html'}]}}),/did not compile/);
  assert.equal(replayDigest({b:1,a:2}),replayDigest({a:2,b:1}));
});

test('CLI inspects, refuses unreviewed input, and builds an exact bundle via the external schema', async () => {
  // Wire-only test descriptor; not attached to or presented as a genuine agent run.
  const testReceipt = 'No agent involved: ephemeral CLI test only.';
  const raw = {...replay,origin:{kind:'external-writer',evidenceId:'WIRE-TEST-ONLY',sha256:replayDigest(testReceipt)},
    writerPrompt:'Literal text </script> in the test prompt; not executable.'};
  await mkdir('.visualaid-build',{recursive:true});
  const dir = await mkdtemp('.visualaid-build/replay-test-');
  const input = join(dir,'raw.json'), reviewed = join(dir,'reviewed.json'), out = join(dir,'out');
  await writeFile(input,JSON.stringify(raw));
  await writeFile(reviewed,JSON.stringify(bundleFor(raw)));
  const call = (...args) => JSON.parse(execFileSync(process.execPath,['examples/explorer/build.mjs',...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
  assert.equal(call('inspect',input).approval,'not-issued');
  assert.throws(()=>call('import',out,input),error=>error.status===1);
  assert.equal(call('import',out,reviewed).externalReplays,1);
  const html = await readFile(join(out,'notebook.html'),'utf8');
  assert.ok(html.includes('Literal text \\u003c/script>') && !html.includes('Literal text </script>'));
  assert.throws(()=>call('import',out,reviewed),error=>error.status===1);
});

test('styled image gate checks route, review and origin with no fallback calls', async () => {
  const bytes = await readFile(new URL('../fixtures/observatory.png',import.meta.url));
  const request = styledIllustrationRequest(imageInput), changed = styledIllustrationRequest({...imageInput,style:'technical-plate'});
  assert.notEqual(request.sceneId,changed.sceneId);
  assert.match(request.prompt,/gouache/); assert.match(changed.prompt,/orthogonal/);
  assert.throws(()=>styledIllustrationRequest({...imageInput,selfReport:'Not allowed'}),/only id/);
  let calls = 0;
  const id = 'fixture';
  const host = {route:'simulated',capability:{status:'verified',adapterId:id},authorization:{route:'simulated',adapterId:id,sceneId:request.sceneId},
    adapter:{id,route:'simulated',async request(value) { calls++; assert.deepEqual(value,request); return {mime:'image/png',bytes,provenance:{requestId:'local',model:'fixed-fixture'}}; }}};
  const check = (_,{basis,style,origin})=>{
    assert.equal(origin.simulation,true);
    assert.equal(origin.adapterId,id);
    return {basis:'fixture-identity-only',style,sha256:basis.sha256,reviewer:'Test',alt:'A fictional observatory approached by a tapering path.'};
  };
  assert.equal((await acquireStyledIllustration(imageInput)).status,'disabled');
  assert.equal((await acquireStyledIllustration(imageInput,host)).status,'reviewer-required');
  assert.equal((await acquireStyledIllustration(imageInput,{...host,adapter:null},check)).status,'unavailable');
  assert.equal((await acquireStyledIllustration(imageInput,{...host,capability:{...host.capability,status:'unverified'}},check)).status,'unverified');
  assert.equal((await acquireStyledIllustration(imageInput,{...host,authorization:undefined},check)).status,'consent-missing');
  assert.equal(calls,0);
  for (const wrong of [{alt:' '},{style:'technical-plate'},{sha256:'0'.repeat(64)},{basis:'host-visual-review',subjectFit:'unchecked'}]) {
    const result = await acquireStyledIllustration(imageInput,host,(...args)=>({...check(...args),...wrong}));
    assert.equal(result.status,'review-rejected'); assert.equal(result.admission,undefined);
  }
  const result = await acquireStyledIllustration(imageInput,host,check);
  assert.equal(result.status,'admitted');
  assert.equal(result.reviewBasis,'fixture-identity-only');
  assert.equal(result.admission.provenance.simulation,true);
  assert.match(result.admission.alt,/observatory/);
  assert.equal(calls,5);
});
