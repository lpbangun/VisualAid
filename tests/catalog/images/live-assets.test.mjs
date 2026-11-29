import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, catalog, render } from '../../../src/catalog/index.mjs';
import { verifyAnnotations } from '../../../src/catalog/images/verify-overlay.mjs';
import { sourceLicence, sourceLicences } from '../../../src/catalog/images/licences.mjs';
import { realImageExamples } from '../../../examples/catalog-images/specimens.mjs';

const point = (x,y) => ({type:'point',at:[x,y]});
const mark = (id, number) => ({type:'callout',entity:{id,label:id,description:'Label description.'},number,geometry:point(.3,.4)});
const location = point(.7,.8);
const answer = (id, pass, location = null) => ({id,pass,reason:'A plain explanation.',location});
test('an overlay mark moves once, failed marks drop, and other marks are rechecked on the new composite', async () => {
  let calls = 0;
  const sample = [mark('first', 1), mark('second', 2), mark('third', 3)];
  const result = await verifyAnnotations(sample, {}, async ({marks, correctionAllowed}) => {
    calls++;
    if (correctionAllowed) return JSON.stringify([answer('first',true),answer('second',false,location),answer('third',false)]);
    assert.deepEqual(marks.map(m=>m.entity.id), ['first','second']);
    assert.deepEqual(marks[1].geometry,location);
    return JSON.stringify([answer('first',false),answer('second',true)]);
  });
  assert.equal(calls,2);
  assert.deepEqual(result.annotations,[{...sample[1],geometry:location}]);
  assert.deepEqual(sample[1].geometry, point(.3,.4));
  assert.equal(result.rounds.length,2);
  const invalid = await verifyAnnotations(sample, {}, async ()=>'[]');
  assert.deepEqual(invalid.annotations,[]);
  assert.match(invalid.rounds[0].error,/malformed/);
});

test('catalog allows the standard attribution and share-alike editions, not NC or ND', () => {
  for (const version of ['2.0','2.5','3.0','4.0']) for (const type of ['BY','BY-SA']) {
    const id = `CC-${type}-${version}`;
    assert.equal(sourceLicence(id,sourceLicences[id].url), sourceLicences[id]);
  }
  assert.equal(sourceLicence('CC-BY-SA-3.0',sourceLicences['CC-BY-3.0'].url),null);
  assert.equal(sourceLicence('CC-BY-NC-4.0','https://creativecommons.org/licenses/by-nc/4.0/'),null);
});

test('twenty built image specimens replay actual committed checks and compile offline', async () => {
  const examples = await realImageExamples(), ids = new Set();
  assert.equal(examples.size,10);
  for (const [id, specimens] of examples) {
    assert.deepEqual(specimens.map(s=>s.level),['introductory','advanced']);
    for (const e of specimens) {
      const r = compile(e.brief,e.proposal,{assets:e.assets,capabilities:catalog.capabilities.map(c=>c.id)});
      assert.ok(r.ok,`${id}: ${JSON.stringify(r.diagnostics)}`);
      assert.equal(r.kind,id);
      assert.ok(r.media.length);
      for (const {id, basis} of r.media) { ids.add(id); assert.ok(Math.max(basis.width,basis.height)>=1500); }
      assert.ok(r.alt.length);
      assert.ok(render(r).includes('data:image/'));
    }
  }
  assert.ok(ids.size>=16);
});
