import assert from 'node:assert/strict';
import test from 'node:test';
import { browserMountSource, compile, compileFallback, discover, registeredKinds, render } from '../../../src/catalog/index.mjs';
import { triangulate, solid } from '../../../src/catalog/lib/spatial/geometry.mjs';

const targets = { 'model-3d':'exploded-view', 'system-3d':'staged-scene', 'surface-3d':'contour', 'scatter-3d':'embedding-plot' };
const options = { capabilities:['compute.expr','render.webgl','render.interact'], reducedMotion:true };
const modules = registeredKinds.filter(k => Object.hasOwn(targets,k.id));
const kind = id => modules.find(k => k.id === id);
const ex = id => structuredClone(kind(id).examples[0]);
const built = new Map(discover(options).kinds.map(k => [k.id,k.built]));
const prepare = ({brief,proposal}, config = options) => compile(brief,proposal,config);
const text = result => JSON.stringify(result.alt);

for (const module of modules) {
  test(`${module.id} has two deterministic static and live examples`, () => {
    assert.equal(module.examples.length,2);
    assert.match(browserMountSource(module.id),/^\(function mount\(/);
    for (const example of module.examples) {
      const result = prepare(example);
      assert.equal(result.kind,module.id,JSON.stringify(result.diagnostics));
      assert.deepEqual(prepare(structuredClone(example)),result);
      assert.equal(render(result),render(prepare(example)));
      assert.match(render(result),/<svg class="sp-static"[^>]*>.*<path/s);
      assert.doesNotMatch(render(result),/<script|<canvas|\son\w+="/i);
      assert.ok(result.refs.length && result.alt.length);
    }
  });
  const target = targets[module.id];
  test(`${module.id} adapts both examples to ${target} without changing evidence`, { skip: !built.get(target) && `Pending: ${target} is not on this branch` }, () => {
    for (const {brief,proposal} of module.examples) {
      const exact = compile(brief,proposal,options);
      const fallback = compileFallback(brief,proposal,options);
      assert.equal(fallback.kind,target,JSON.stringify(fallback.diagnostics));
      assert.deepEqual(fallback.alt,exact.alt);
      assert.deepEqual(fallback.bindings,exact.bindings);
      assert.deepEqual(fallback.refs,exact.refs);
    }
  });
}

test('missing optional WebGL follows the named edge without dropping evidence', () => {
  for (const module of modules) {
    const example = module.examples[0];
    const primary = prepare(example);
    const fallback = prepare(example,{ capabilities:['compute.expr','render.interact'] });
    assert.equal(fallback.ok,true,JSON.stringify(fallback.diagnostics));
    if (!built.get(targets[module.id])) assert.equal(fallback.kind,'words');
    assert.match(fallback.diagnostics[0].message,new RegExp(`${module.id} → ${targets[module.id]}`));
    assert.deepEqual(fallback.alt,primary.alt);
    assert.deepEqual(fallback.refs,primary.refs);
  }
});

test('concave extrusion caps use every boundary edge and reject crossings', () => {
  const outline = [[0,0],[3,0],[3,1],[1,1],[1,2],[0,2]].reverse();
  const topo = triangulate(outline,'/outline');
  const extrusion = solid({ shape:'extrusion',at:[0,0,0],height:2,outline,...topo });
  assert.equal(extrusion.faces.length,8);
  assert.equal(extrusion.faces.at(-2).triangles.length,4);
  const doubleArea = ([a,b,c]) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  assert.equal(extrusion.faces.at(-2).triangles.reduce((sum,t) => sum+doubleArea(t),0),8);
  assert.equal(extrusion.faces.at(-1).triangles.reduce((sum,t) => sum+doubleArea(t),0),-8);
  const example = ex('model-3d');
  example.proposal.fields.parts[2].outline = [[0,0],[4,4],[0,3],[3,0]];
  assert.equal(prepare(example).diagnostics[0].path,'/fields/parts/2/outline');
});

test('part names require checked entities and proposal fields do not carry labels or executable data', () => {
  const original = ex('model-3d');
  const forged = structuredClone(original);
  forged.proposal.fields.parts[0].label = 'Invented';
  assert.equal(prepare(forged).ok,false);
  forged.proposal.fields.parts[0].label = '<svg onload="throw 1">';
  assert.equal(prepare(forged).ok,false);
  original.brief.sources[0].status = 'unverified';
  assert.equal(prepare(original).diagnostics[0].code,'source-unverified');
});

test('state refs resolve to named parts and drawn routes; alt includes inactive paths', () => {
  const example = ex('system-3d');
  const initial = prepare(example);
  assert.match(text(initial),/Inactive: Main switch → Lighting breaker/);
  assert.deepEqual(initial.spec.states[1].live,[0,2]);
  example.proposal.fields.states[1].live.push('not-a-route');
  assert.equal(prepare(example).diagnostics[0].path,'/fields/states/1/live/2');
});

test('surface samples exact endpoints and leaves holes around undefined samples', () => {
  const example = ex('surface-3d');
  const bowl = prepare(example);
  assert.equal(bowl.spec.grid.values[0][0],8);
  assert.equal(bowl.spec.grid.values[8][8],0);
  assert.match(render(bowl),/class="sp-contour"/);
  const formula = example.brief.claims.find(c => c.id === 'formula');
  formula.text = '1 / x';
  const withHole = prepare(example);
  assert.equal(withHole.ok,true);
  assert.equal(withHole.spec.grid.values[4][8],null);
  assert.match(text(withHole),/Undefined/);
  assert.ok(withHole.diagnostics.some(d => d.code === 'surface-gap'));
  formula.text = 'sqrt(-1)';
  assert.equal(prepare(example).diagnostics[0].path,'/fields/formula');
});

test('scatter joins depth by identity and rejects a substituted depth entity', () => {
  const example = ex('scatter-3d');
  const before = prepare(example);
  example.brief.datasets[1].rows.reverse();
  assert.deepEqual(prepare(example).spec,before.spec);
  example.brief.datasets[1].rows[0].entity = 'point-1-0';
  assert.equal(prepare(example).diagnostics[0].path,'/fields/groups/0/depth');
  assert.match(text(before),/Shoot mass \(g\)/);
});
