import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { compile, compileFallback, render } from '@visualaid/core/catalog';
import { examples } from '../../../src/catalog/kinds/process/staged-scene.mjs';

const capabilities=['render.interact'];
function revealed() {
  const example=structuredClone(examples[1]);
  example.proposal.fields.parts.find(p=>p.entity==='sensor').firstStage=2;
  return example;
}
test('staged scene binds first appearances and preserves the reading on fallback', () => {
  const {brief,proposal}=revealed();
  const result=compile(brief,proposal,{capabilities});
  assert.ok(result.ok,JSON.stringify(result.diagnostics));
  assert.deepEqual(result.spec.stages[1].arrivals,['Level sensor']);
  assert.match(render(result),/data-scene-part="sensor" data-scene-reveal="2" hidden/);
  assert.match(JSON.stringify(result.alt),/Now visible: Level sensor/);
  const fallback=compileFallback(brief,proposal,{capabilities});
  assert.equal(fallback.kind,'flow');
  assert.match(JSON.stringify(fallback.alt),/Now visible: Level sensor/);
  proposal.fields.focus[1]=proposal.fields.focus[0];
  assert.ok(compile(brief,proposal,{capabilities}).ok,'an arrival can be the only change');
  proposal.fields.focus[0]=['sensor'];
  assert.equal(compile(brief,proposal,{capabilities}).diagnostics[0].path,'/fields/focus/0/0');
  proposal.fields.parts.find(p=>p.entity==='sensor').firstStage=5;
  assert.equal(compile(brief,proposal,{capabilities}).diagnostics[0].path,'/fields/parts/2/firstStage');
});

test('stage controls reveal the part and its routes without changing the frame', {skip:!process.env.PLAYWRIGHT_MODULE}, async () => {
  const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:390,height:1100},offline:true});
    await page.goto(new URL('../../../examples/catalog-atlas/relations.html',import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]');
    const figure=page.locator('#kind-staged-scene [data-level="advanced"] figure');
    const part=figure.locator('[data-scene-part="sensor"]'), edges=figure.locator('.p-connector[data-scene-reveal="2"]');
    const frame=figure.locator('.p-figure'), rect=async ()=>(await frame.boundingBox()).height;
    assert.equal(await part.isVisible(),false);
    assert.equal(await edges.count(),2);
    assert.equal(await edges.filter({visible:true}).count(),0);
    const h=await rect();
    await figure.locator('button[aria-label="Next →"]').press('Enter');
    assert.equal(await part.isVisible(),true);
    assert.equal(await edges.filter({visible:true}).count(),2);
    assert.match(await figure.locator('[data-scene-note]').innerText(),/Now visible: Level sensor/);
    assert.equal(await rect(),h);
    await figure.locator('button[aria-label="← Previous"]').press('Enter');
    assert.equal(await part.isVisible(),false);
    await figure.locator('[data-scene-control]').selectOption('3');
    assert.equal(await part.isVisible(),true,'introduced part stays visible');
  } finally { await browser.close(); }
});
