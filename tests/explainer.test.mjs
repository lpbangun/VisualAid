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
  pack.facts[0].value.layers.reverse(); proposal.rows[0][0].fact = 'unknown';
  const result = host.compose(fixture('compost').proposal);
  assert.equal(result.outcome, 'visual');
  assert.deepEqual(result.receipt.bindings.find(b => b.id === 'bin').refs, ['epa']);
  result.artifact.rows[0][0].value.layers.reverse();
  assert.equal(runtimeSpec(result).rows[0][0].value.layers[0].id, 'mix');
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

test('no-fit, preferred words, unchecked binding and withheld support are distinct outcomes', () => {
  const f = fixture('photosynthesis');
  f.pack.policy.preferText = true;
  assert.equal(compose(f).outcome, 'text');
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
  assert.equal(compose(f).receipt.timing.support, 'optional-on-demand');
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
    {kind:'finite',value:15}, {kind:'finite',value:20}, {kind:'pole',left:'-∞',right:'+∞'}, {kind:'finite',value:-15}, {kind:'finite',value:-2.5},
  ]);
  assert.equal(evaluateCurve(series[0], 10.000001, f).kind, 'finite');
  assert.equal(evaluateCurve(series[0], 9.999999, f).kind, 'finite');
  assert.deepEqual(evaluateCurve({...series[0], coefficients: [2, -1], pole: 2}, 2, {}), { kind: 'hole', limit: -1 });
  assert.deepEqual(evaluateCurve({...series[0], coefficients: [-.02, .1], pole: .2}, .2, {}), { kind: 'hole', limit: .1 });
  assert.deepEqual(evaluateCurve({...series[0], coefficients:[0, 0], pole:undefined}, 0, {}), { kind:'finite',value:0 });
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
