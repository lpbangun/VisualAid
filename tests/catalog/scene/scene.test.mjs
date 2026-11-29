import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, compileFallback, registeredKinds, render } from '@visualaid/core/catalog';
import { checkWires, drawWire } from '../../../src/catalog/lib/scene/circuit.mjs';

const kinds = ['schematic-scene', 'cross-section', 'exploded-view', 'plan-map', 'network-schematic'];
const moduleFor = id => registeredKinds.find(m => m.id === id);
const sample = (id, index = 0) => structuredClone(moduleFor(id).examples[index]);
const compiled = ({ brief, proposal }) => compile(brief, proposal);
const rejected = (sample, code, path) => {
  const result = compiled(sample);
  assert.equal(result.ok, false);
  assert.ok(result.diagnostics.some(d => d.code === code && d.path === path), JSON.stringify(result.diagnostics));
};

for (const kind of kinds) test(`${kind} renders two source-bound static examples`, () => {
  const module = moduleFor(kind);
  assert.deepEqual(module.examples.map(e => e.level), ['introductory', 'advanced']);
  for (let i = 0; i < module.examples.length; i++) {
    const example = sample(kind, i);
    const result = compiled(example);
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
    assert.equal(result.kind, kind);
    assert.deepEqual(compiled(example), result);
    assert.deepEqual(result.bindings.entities, [...example.brief.task.keep.entities].sort());
    assert.deepEqual(result.bindings.relationships, [...example.brief.task.keep.relationships].sort());
    assert.ok(result.alt.length > 0);
    assert.match(render(result), kind==='exploded-view'?/<svg class="scene-svg"[^>]+aria-hidden="true"/:/<svg class="pa-plot"[^>]+role="img"[^>]+data-va-plot/);
    example.proposal.fields.a2ui = { surfaceUpdate: [] };
    rejected(example, 'invalid-proposal', '/fields/a2ui');
  }
});

for (const id of ['cross-section', 'exploded-view']) test(`${id} falls back to a schematic of the same evidence`, () => {
  for (const { brief, proposal } of moduleFor(id).examples) {
    const result = compile(brief, proposal), fallback = compileFallback(brief, proposal);
    assert.equal(fallback.kind, 'schematic-scene');
    for (const k of ['alt', 'bindings', 'refs']) assert.deepEqual(fallback[k], result[k]);
    assert.match(render(fallback), /data-va-kind="schematic-scene"/);
  }
});

for (const id of ['schematic-scene', 'plan-map', 'network-schematic']) {
  test(`${id} maps to relation-list relationship IDs`, () => {
    for (const { proposal } of moduleFor(id).examples) {
      const fields = proposal.fields;
      assert.deepEqual(moduleFor(id).fallback(fields), {
        relationships: fields.relations ?? fields.wires.map(w => w.relation), entities: (fields.parts ?? fields.marks).map(p => p.entity),
      });
    }
  });
  test(`${id} → relation-list: named fallback conformance`, () => {
    for (const { brief, proposal } of moduleFor(id).examples) {
      const result = compile(brief, proposal), fallback = compileFallback(brief, proposal);
      assert.equal(fallback.ok, true, JSON.stringify(fallback.diagnostics));
      assert.equal(fallback.kind, 'relation-list');
      for (const k of ['alt', 'bindings', 'refs']) assert.deepEqual(fallback[k], result[k]);
    }
  });
}

test('cutaway routes share a focus, require bound ends, and key the objective', () => {
  const scene = sample('schematic-scene',1), result = compiled(scene);
  assert.ok(result.ok);
  assert.equal(result.spec.paths.length,3);
  for (const {points} of result.spec.paths) assert.deepEqual(points.at(-1),{x:21,y:11});
  const markup = render(result);
  assert.match(markup,/data-scene-symbol="convex-lens"/);
  assert.match(markup,/data-va-inspect-key="1"[^]*?<bdi>Convex objective<\/bdi>/);
  scene.proposal.fields.traces[0].points.reverse();
  rejected(scene,'geometry-conflict','/fields/traces/0/points');
  scene.proposal.fields.traces[0].points=[{x:0,y:0},{x:2,y:0}];
  rejected(scene,'geometry-conflict','/fields/traces/0/points');
});

test('map calibration is bound to checked positive units', () => {
  const plan=sample('plan-map',1), result=compiled(plan);
  assert.equal(result.spec.distance,'40 m');
  assert.match(render(result),/>40 m<\/text>/);
  assert.doesNotMatch(render(result),/class="scene-badge"/);
  plan.brief.claims.find(c=>c.id==='scale').text='40';
  rejected(plan,'invalid-field','/fields/scale');
});

test('a measured cut face preserves exact thickness and checks source order', () => {
  const example = sample('cross-section', 1), result = compiled(example);
  assert.deepEqual(result.spec.layers.map(p => p.share), [40, 60, 150, 180, 60].map(v => v / 490));
  assert.deepEqual(result.alt.find(b => b.type === 'table').rows.map(r => r[2]), ['40 mm', '60 mm', '150 mm', '180 mm', '60 mm']);
  example.proposal.fields.parts.reverse();
  rejected(example, 'geometry-conflict', '/fields/relations/0');
  example.proposal.fields.parts.reverse();
  example.brief.datasets[0].rows[0].y = 0;
  rejected(example, 'dataset-mismatch', '/fields/thickness');
});

test('scene containment and map containment cannot contradict checked relations', () => {
  const scene = sample('schematic-scene', 1);
  scene.proposal.fields.parts[1].box.y = 1;
  rejected(scene, 'geometry-conflict', '/fields/relations/0');
  const map = sample('plan-map');
  map.proposal.fields.marks[2].at = { x: 0, y: 1 };
  rejected(map, 'geometry-conflict', '/fields/relations/1');
});

test('circuit draws all required symbols, state comes from a checked claim, and ports must exist', () => {
  const open = render(compiled(sample('network-schematic')));
  assert.match(open, /data-symbol="switch"[^]*?M -8 0 L 6 -10/);
  const advanced = sample('network-schematic', 1);
  const closed = render(compiled(advanced));
  for (const symbol of ['cell', 'resistor', 'lamp', 'switch', 'fuse', 'breaker', 'earth']) assert.ok(closed.includes(`data-symbol="${symbol}"`));
  assert.match(closed, /data-symbol="switch"[^]*?M -8 0 H 8/);
  advanced.brief.claims.find(c => c.id === 'breaker-state').text = 'Open';
  assert.match(render(compiled(advanced)), /data-symbol="breaker"[^]*?M -8 0 L 6 -10/);
  advanced.brief.claims.find(c => c.id === 'breaker-state').text = 'Unspecified';
  rejected(advanced, 'symbol-mismatch', '/fields/parts/3/state');
  advanced.brief.claims.find(c => c.id === 'breaker-state').text = 'Closed';
  advanced.proposal.fields.wires.at(-1).toPort = 'b';
  rejected(advanced, 'symbol-mismatch', '/fields/wires/9/toPort');
});

test('wires cross with a gap, join at a shared endpoint, and reject false joins', () => {
  const route = (...points) => ({ points: points.map(([x, y]) => ({ x, y })) });
  const horizontal = route([0, 2], [4, 2]), vertical = route([2, 0], [2, 4]);
  const [h, v] = checkWires([horizontal, vertical], [], []);
  assert.deepEqual(h.gaps, [{ x: 2, y: 2 }]);
  assert.match(drawWire(h), /M 22 66 H 61 M 71 66 H 110/);
  assert.equal(v.gaps.length, 0);
  const terminals = [{ point: { x: 2, y: 2 } }];
  assert.equal(checkWires([route([0, 2], [2, 2]), route([2, 0], [2, 2])], terminals, []).length, 2);
  assert.throws(() => checkWires([horizontal, route([2, 0], [2, 2])], [], []), /without a shared terminal/);
  assert.throws(() => checkWires([horizontal, route([1, 2], [3, 2])], [], []), /overlap/);
  assert.throws(() => checkWires([route([1, 1], [2, 2])], [], []), /horizontal or vertical/);
});
