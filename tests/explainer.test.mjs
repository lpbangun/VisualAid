import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createExplainerHost, runtimeSpec, calculate, evaluateCurve, initialState, restoreState, transition, practice } from '@visualaid/core/explainer';
import { costGap } from '../explainer-consumer/cost-gap.mjs';
const fixture = (name = 'mirror') => JSON.parse(readFileSync(new URL(`../explainer-consumer/packs/${name}.json`, import.meta.url)));
const compose = ({ pack, proposal }, options) => createExplainerHost(pack, options).compose(proposal);
const mirror = () => runtimeSpec(compose(fixture()));
const pred = {type: 'predict', text: 'I expect a larger image distance.'};
const set = (id, value) => ({ type: 'set', id, value });

test('public composition, separately bound facts, and immutable prepared data', () => {
  const { pack, proposal } = fixture('compost');
  const host = createExplainerHost(pack);
  pack.facts[0].value.layers.reverse(); proposal.rows.flat().find(b => b.type === 'strata').fact = 'unknown';
  const result = host.compose(fixture('compost').proposal);
  assert.equal(result.outcome, 'visual');
  assert.deepEqual(result.receipt.bindings.find(b => b.id === 'bin').refs, ['epa']);
  const layers = spec => spec.rows.flat().find(b => b.type === 'strata').value.layers;
  layers(result.artifact).reverse();
  assert.equal(layers(runtimeSpec(result))[0].id, 'mix');
  assert.throws(() => runtimeSpec(structuredClone(result)), /prepared/);
  assert.match(host.compose(proposal).receipt.reason, /Unknown fact/);
});

test('invalid version, markup, author-supplied values and reserved bindings are refused', () => {
  const { pack, proposal } = fixture();
  const host = createExplainerHost(pack);
  assert.match(host.compose({ ...proposal, version: 2 }).receipt.reason, /version/);
  assert.throws(() => createExplainerHost({ ...pack, version: 2 }), /version/);
  assert.throws(() => createExplainerHost({ ...pack, lesson: { ...pack.lesson, title: '<img src=x>' } }), /plain text/);
  const extra = (...blocks) => ({ version: 1, rows: [...proposal.rows, blocks] });
  assert.match(host.compose(extra({type: 'script', code: 'alert(1)'})).receipt.reason, /Unsupported component/);
  assert.match(host.compose(extra({type: 'text', fact: 'mirror-note'})).receipt.reason, /reserved reveal/);
  assert.match(host.compose(extra({type: 'curve', fact: 'mirror-curve', coefficients: [99]})).receipt.reason, /Expected fields/);
  assert.match(host.compose(extra({type: 'control', param: 'focus'})).receipt.reason, /only one control/);
  assert.match(host.compose(Object.defineProperty({}, 'version', { get() { throw Error('should not run'); }, enumerable: true })).receipt.reason, /data properties/);
});

test('verbatim note duplicates are refused without treating paraphrases as a semantic classifier', () => {
  const f = fixture();
  const note = f.pack.facts.find(x => x.id === f.pack.exercise.note);
  const hint = f.pack.facts.find(x => x.id === f.pack.hint);
  const wording = hint.value;
  hint.value = note.value.replace(' ', '  ');
  assert.match(compose(f).receipt.reason, /duplicates the reserved model note/);
  hint.value = 'Think about what happens to the denominator when the distances are nearly the same.';
  assert.equal(compose(f).outcome, 'visual');
  hint.value = wording;
  f.pack.facts.push({ ...note, id: 'duplicated' });
  f.proposal.rows.push([{ type: 'text', fact: 'duplicated' }]);
  assert.match(compose(f).receipt.reason, /reserved reveal binding/);
});

test('a schematic amount resolves a named host metric with its own scope and source gate', () => {
  const f = fixture('compost');
  f.proposal.rows = f.proposal.rows.filter(row => row[0].type !== 'readout');
  const result = compose(f);
  assert.match(result.receipt.reason, /source-backed bindings with host-checked references and illustrative bindings/);
  assert.deepEqual(result.receipt.bindings.find(b => b.id === 'batch'), { id:'batch', kind:'readout', scope:'illustrative', refs:[] });
  const layers = runtimeSpec(result).rows.flat().find(b => b.type === 'strata').value.layers;
  const { max, ...chosen } = layers[0].fill;
  assert.deepEqual(chosen, f.pack.facts[1].value.metrics[2]);
  assert.equal(max, 20);
  assert.equal(layers[1].fill, undefined);
  f.pack.sources.push({ id:'pending', status:'unverified', label:'Awaiting review', locator:'Draft' });
  Object.assign(f.pack.facts[1], { scope:'source-backed', refs:['pending'] });
  assert.match(compose(f).receipt.reason, /Fact batch requires a checked source/);
  f.pack.facts[0].value.layers[0].fill.metric = 'Missing metric';
  assert.throws(() => compose(f), /name a metric/);
});

test('no-fit, preferred words, unchecked binding and withheld support are distinct outcomes', () => {
  const f = fixture('photosynthesis');
  f.pack.policy.preferText = true;
  assert.equal(compose(f).outcome, 'text');
  assert.match(compose(f).receipt.reason, /source-backed bindings with host-checked references/);
  f.pack.sources[0].status = 'unverified';
  assert.equal(compose(f).outcome, 'no-fit');
  assert.match(compose(f).receipt.reason, /requires a checked source/);
  f.pack.sources[0].status = 'host-checked';
  f.pack.sources.push({id: 'pending', status: 'unverified', label: 'Unverified support', locator: 'Awaiting review'});
  f.pack.facts.find(b => b.id === f.pack.hint).refs = ['pending'];
  const result = compose(f);
  assert.equal(result.receipt.timing.support, 'withheld-unverified-source');
  assert.equal(runtimeSpec(result).hint, null);
  assert.ok(!JSON.stringify(result).includes('Read the words on the arrows'));
  f.pack.task.need = 'none';
  assert.equal(compose(f).outcome, 'no-fit');
  const m = fixture(); m.pack.policy.allowInteraction = false;
  assert.match(compose(m).receipt.reason, /requires interaction/);
});

test('consent fails closed; assisted and self-reported experience are not independent', () => {
  const f = fixture();
  f.pack.observation = { task: 'mirror', condition: 'unassisted', outcome: 'matched' };
  f.pack.selfReport = 'Private report';
  let result = compose(f);
  assert.match(result.receipt.timing.basis, /unknown/);
  assert.equal(result.receipt.timing.support, 'offer-before-task');
  assert.ok(!JSON.stringify(result).includes('Private report'));
  f.pack.policy.observationConsent = 'false';
  assert.throws(() => compose(f), /literal booleans/);
  f.pack.policy.observationConsent = true;
  result = compose(f);
  assert.equal(result.receipt.timing.support, 'optional-on-demand');
  assert.match(result.receipt.timing.basis, /setup and recency were not supplied/);
  assert.match(result.receipt.reason, /illustrative bindings/);
  assert.doesNotMatch(result.receipt.reason, /checked/);
  f.pack.observation.condition = 'assisted';
  assert.equal(compose(f).receipt.timing.support, 'offer-before-task');
  assert.equal(compose(f).receipt.timing.mastery, 'not-assessed');
});

test('scene geometry is structural, rejects missing flow endpoints and mismatched route selector', () => {
  const f = fixture('photosynthesis');
  f.pack.facts[0].value.routes[0].edges[0].to = 'not-a-node';
  assert.throws(() => compose(f), /Unknown node/);
  const g = fixture('photosynthesis');
  g.pack.parameters[0].options[2].value = 'missing';
  assert.throws(() => compose(g), /exact route id/);
  const h = fixture('photosynthesis');
  h.pack.facts[0].value.join = 'precursor';
  assert.throws(() => compose(h), /lead into the join/);
});

test('reject plots with bad units, unlabelled series, misaligned grid, or invalid numbers/models', () => {
  for (const [mutate, expected] of [
    [f => f.x.unit = 'h', /units.*match/], [f => f.y.unit = '', /explicit display unit/],
    [f => f.x.domain.reverse(), /increasing axis/], [f => f.series[0].label = '', /plain text/],
    [f => f.series[0].coefficients[0] = Infinity, /bounded JSON/],
    [f => f.series[0].coefficients[1] = {param:'unknown'}, /Unknown parameter/],
    [f => f.series[0].pole = {op:'subtract',args:[10,1]}, /non-atomic pole/],
    [f => f.series[0].coefficients[1] = {op:'eval',args:[1,2]}, /arithmetic operator/],
  ]) {
    const f = fixture(); mutate(f.pack.facts[0].value);
    assert.throws(() => compose(f), expected);
  }
  const f = fixture(); f.pack.parameters[0].step = .3;
  assert.throws(() => compose(f), /step grid/);
});

test('model arithmetic at zero, both sides, pole, removable hole and decimal boundary', () => {
  const spec = mirror(); const { series } = spec.rows[1][0].value; const f = {focus: 10};
  assert.deepEqual([30, 20, 10, 6, 2].map(x => evaluateCurve(series[0], x, f)), [
    {kind:'finite',value:15,exact:true}, {kind:'finite',value:20,exact:true}, {kind:'pole',left:'-∞',right:'+∞'}, {kind:'finite',value:-15,exact:true}, {kind:'finite',value:-2.5,exact:true},
  ]);
  assert.equal(evaluateCurve(series[0], 10.000001, f).kind, 'finite');
  assert.equal(evaluateCurve(series[0], 9.999999, f).kind, 'finite');
  assert.deepEqual(evaluateCurve({...series[0], coefficients: [2, -1], pole: 2}, 2, {}), { kind: 'hole', limit: -1, exact: true });
  assert.deepEqual(evaluateCurve({...series[0], coefficients: [-.02, .1], pole: .2}, .2, {}), { kind: 'hole', limit: .1, exact: true });
  assert.deepEqual(evaluateCurve({...series[0], coefficients:[0, 0], pole:undefined}, 0, {}), { kind:'finite',value:0,exact:true });
  assert.deepEqual(evaluateCurve({...series[0], coefficients:[5], pole:.3}, .3, {}), { kind:'pole',left:'-∞',right:'+∞' });
  assert.equal(calculate({op:'multiply',args:[3,{param:'scoops'}]}, {scoops:4}), 12);
  const fresh = fixture('print-shop'); const q = fresh.pack.parameters[1]; q.step = .1;
  const s = runtimeSpec(compose(fresh, {extensions:[costGap]})); const initial = initialState(s);
  assert.equal(transition(s, initial, set('setup', .3)).parameters.setup, .3);
  assert.equal(transition(s, initial, set('setup', .3000001)), initial);
});

test('gates, first attempt, help condition, reset, and invalid restore', () => {
  const m = mirror(); const blank = initialState(m);
  assert.equal(transition(m, blank, set('object', 20)), blank);
  assert.equal(transition(m, blank, {type: 'predict', text: '  '}), blank);
  assert.equal(transition(m, blank, {type: 'model-note'}), blank);
  const s = transition(m, blank, pred);
  assert.equal(transition(m, s, {type:'skip'}), s);
  assert.equal(transition(m, s, set('object', 0)), s);
  assert.equal(transition(m, s, set('object', 42.5)), s);
  const h = transition(m, s, {type:'hint'});
  assert.equal(practice(m, h).condition, 'unassisted');
  assert.equal(practice(m, h).explanationSupport, true);
  assert.equal(practice(m, transition(m, transition(m, blank, {type:'hint'}), pred)).condition, 'assisted');
  assert.equal(practice(m, transition(m, blank, {type:'skip'})).condition, 'skipped');
  const changed = transition(m, h, set('object', 10));
  const explained = transition(m, changed, {type:'explain', text:'Parallel at focus.'});
  const reset = transition(m, explained, {type:'reset'});
  assert.deepEqual(reset, {...explained, parameters:blank.parameters});
  assert.deepEqual(restoreState(m, reset), reset);
  for (const invalid of [{...reset, version:2}, {...reset, prediction:null}, {...reset, parameters:{...reset.parameters, focus:0}}, {...reset, changed:false}, {...reset, hintUsed:'false'}]) assert.deepEqual(restoreState(m, invalid), blank);
});

test('mirror reasoning requires changing the object distance at the stated focal length', () => {
  const m = mirror();
  const start = transition(m, initialState(m), pred);
  assert.equal(transition(m, start, set('object', 30)), start);
  let wrong = transition(m, start, set('focus', 11));
  assert.equal(wrong.changed, true);
  assert.equal(wrong.taskChanged, false);
  wrong = transition(m, wrong, set('object', 20));
  assert.equal(wrong.taskChanged, false);
  assert.equal(transition(m, wrong, {type:'explain',text:'not yet'}), wrong);
  assert.equal(transition(m, wrong, {type:'model-note'}), wrong);
  const reset = transition(m, wrong, {type:'reset'});
  assert.equal(reset.taskChanged, false);
  const correct = transition(m, reset, set('object', 20));
  assert.equal(correct.taskChanged, true);
  assert.equal(practice(m, correct).mastery, 'not-assessed');
  const other = fixture();
  other.proposal.rows[0].shift();
  assert.match(compose(other).receipt.reason, /named exploration control/);
  const legacy = fixture(); delete legacy.pack.exercise.change;
  const l = runtimeSpec(compose(legacy)); assert.notEqual(l.key, m.key);
  assert.equal(Object.hasOwn(initialState(l), 'taskChanged'), false);
});

test('layout-only revision keeps state; changed checked bytes fence off stale restore', () => {
  const f = fixture(); const s = runtimeSpec(compose(f));
  f.proposal.rows.reverse();
  assert.equal(runtimeSpec(compose(f)).key, s.key);
  const changed = transition(s, transition(s, initialState(s), pred), set('focus', 14));
  assert.deepEqual(restoreState(runtimeSpec(compose(f)), changed), changed);
  f.proposal.rows = f.proposal.rows.filter(row => row[0].type !== 'text');
  assert.notEqual(runtimeSpec(compose(f)).key, s.key, 'a changed selection is not just an ordering revision');
  f.pack.parameters[1].initial = 11;
  const revision = runtimeSpec(compose(f));
  assert.notEqual(revision.key, s.key);
  assert.deepEqual(restoreState(revision, changed), initialState(revision));
});

test('custom catalog needs explicit registration, validated props and a real fact binding', () => {
  const f = fixture('print-shop');
  assert.match(compose(f).receipt.reason, /Unsupported component/);
  assert.equal(compose(f, { extensions:[costGap] }).outcome, 'visual');
  f.proposal.rows[2][0].props.delta = 99;
  assert.equal(compose(f, { extensions:[costGap] }).outcome, 'invalid');
  assert.match(compose(f, { extensions:[{...costGap, bind: () => ({})}] }).receipt.reason, /must bind/);
});
