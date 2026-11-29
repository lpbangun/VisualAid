import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, compile, compileFallback, registeredKinds, render } from '@visualaid/core/catalog';

const capabilities = ['render.interact'];
const modules = new Map(registeredKinds.map(m => [m.id, m]));
const example = (kind, index = 0) => structuredClone(modules.get(kind).examples[index]);
const visual = ({ brief, proposal }) => compile(brief, proposal, { capabilities });
const ok = result => assert.ok(result.ok, JSON.stringify(result.diagnostics));
function rejects(example, path, code) {
  const result = visual(example);
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.at(-1).path, path);
  if (code) assert.equal(result.diagnostics.at(-1).code, code);
}

test('all ten process modules render both lesson levels; first fallbacks keep the complete evidence and alternative', () => {
  const entries = catalog.kinds.filter(k => k.family === 'process');
  assert.equal(entries.length, 10);
  for (const { id, fallback } of entries) {
    for (const e of modules.get(id).examples) {
      const primary = visual(e), alternate = compileFallback(e.brief, e.proposal, { capabilities });
      ok(primary); ok(alternate);
      assert.equal(primary.kind, id);
      assert.equal(alternate.kind, fallback);
      for (const key of ['alt', 'bindings', 'refs']) assert.deepEqual(alternate[key], primary[key]);
      const html = render(primary);
      assert.match(html, /data-va-inspection/);
      assert.match(html, /data-va-plot=/);
      assert.match(html, /data-va-datum=/);
    }
  }
});

test('pipeline rejects coincident stations and links disconnected from the declared graph', () => {
  const e = example('pipeline');
  Object.assign(e.proposal.fields.nodes[1], { column: 0, lane: 0 });
  rejects(e, '/fields/nodes/1');
  const f = example('pipeline');
  f.proposal.fields.routes.pop();
  rejects(f, '/fields/nodes');
});

test('cycle checks directed closing edge and identifies restart in text', () => {
  const e = example('cycle');
  assert.match(visual(e).alt[0].items.at(-1), /Back to Surface water/);
  e.proposal.fields.restart = e.proposal.fields.links[0];
  rejects(e, '/fields/restart', 'cycle-open');
});

test('cycles with three to eight phases use a closed ring', () => {
  const html = render(visual(example('cycle', 1)));
  assert.equal((html.match(/class="ring-arc"/g) ?? []).length, 6);
  assert.equal((html.match(/class="ring-label"/g) ?? []).length, 6);
  assert.doesNotMatch(html, /Stage 01|Phase 01|dg-sheet/);
});

test('routing binds one quantitative score to each destination', () => {
  const e = example('routing',1), r = visual(e);
  assert.deepEqual(r.spec.choices.map(c=>c.score),[.06,.32,.12,.03,.4,.07]);
  assert.equal((render(r).match(/class="weighted-route"/g) ?? []).length,2);
  e.brief.datasets[0].rows[0].y=1.01;
  rejects(e,'/fields/scores');
});

test('timeline keeps proportional timestamps and rejects unbound or nonordinal samples', () => {
  const e = example('timeline', 1), result = visual(e);
  ok(result);
  assert.deepEqual(result.spec.events.map(r => r.time), [0, 2.5, 4.25, 4.5, 4.75, 8]);
  assert.deepEqual(result.alt[1].rows[2], ['Showers begin', '4.25 h', '3']);
  e.brief.datasets[0].rows[2].y = 99;
  rejects(e, '/fields/dataset', 'timeline-axis');
});

test('window advances through a fixed row, with exact membership and anchored notes in the alternative', () => {
  const e = example('sequence-strip', 1), result = visual(e);
  ok(result);
  assert.deepEqual(result.spec.frames.map(f => [f.first, f.last]), [[1,4],[3,6],[5,8],[7,10]]);
  assert.match(result.alt[1].items[1], /Window 3–6: C · D · E · F/);
  e.proposal.fields.starts[3] = 7;
  rejects(e, '/fields/starts/3', 'window-position');
  e.proposal.fields.starts[3] = 1;
  rejects(e, '/fields/starts/3', 'window-position');
});

test('staged scene falls back without interaction and rejects repeated or missing focus', () => {
  const e = example('staged-scene');
  const primary = visual(e);
  ok(primary);
  for (const options of [{}, { capabilities }]) {
    const brief = structuredClone(e.brief);
    brief.policy.interaction = false;
    const result = compile(brief, e.proposal, options);
    ok(result);
    assert.equal(result.kind, 'flow');
    assert.deepEqual(result.alt, primary.alt);
    assert.ok(result.diagnostics.some(d => d.code === 'kind-fallback'));
  }
  e.proposal.fields.focus[1] = ['lower'];
  rejects(e, '/fields/focus/1', 'no-op-stage');
  e.proposal.fields.focus[1] = ['phantom'];
  rejects(e, '/fields/focus/1/0');
});

test('state table fallback cannot cite counts unrelated to its transition list', () => {
  const e = example('state-machine', 1), primary = visual(e);
  ok(primary);
  assert.deepEqual(primary.alt.at(-1).rows, [['Idle','1'],['Ramping','2'],['Soaking','2'],['Cooling','1'],['Fault hold','1']]);
  e.brief.datasets[0].rows[0].y = 0;
  rejects(e, '/fields/dataset', 'transition-count-mismatch');
});

test('actor exchanges retain alternating directions and reject message endpoints not in the cast', () => {
  const e = example('exchange'), primary = visual(e);
  ok(primary);
  assert.deepEqual(primary.spec.exchanges.map(r => [r.from, r.to]), [['guest','server'],['server','guest'],['guest','server']]);
  e.proposal.fields.messages[0] = e.proposal.fields.order.links[0];
  rejects(e, '/fields/messages/0', 'process-endpoint');
});

test('router distinguishes evidence for selected destinations; source text is escaped', () => {
  const e = example('routing', 1), primary = visual(e);
  ok(primary);
  assert.deepEqual(primary.spec.choices.filter(c => c.selected).map(c => c.label), ['Expert B', 'Expert E']);
  assert.match(primary.alt[1].items[4], /Selected: Expert E.*0\.40/);
  e.brief.claims.find(c => c.id === 'e-label').text = 'E & "quoted"';
  assert.match(render(visual(e)), /E &amp; &quot;quoted&quot;/);
  e.proposal.fields.options[0].selected = true;
  rejects(e, '/fields/options/0/relation', 'routing-evidence');
});
