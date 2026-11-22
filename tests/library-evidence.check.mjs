// Runs against the packed library from the separate consumer, not against repo internals.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { composeAid, renderAid, validateIntent } from '@visualaid/core';

const { input } = JSON.parse(await readFile(new URL('caller-evidence.json', import.meta.url), 'utf8'));
const fresh = () => structuredClone(input);
const unknown = () => {
  const x = fresh();
  x.evidence = { kind: 'unknown' };
  delete x.selfReport;
  return x;
};
const types = r => r.artifact.rows.flat().map(b => b.type);
const hintFirst = ['hint', 'line', 'prediction'];
const taskFirst = ['line', 'prediction', 'hint'];
const render = r => renderAid(r, { instanceId: 'evidence-test' }).html;

test('separate self-report and observed conditions survive the public wire handoff', async () => {
  const baseline = await composeAid(unknown());
  for (const x of [fresh(), { ...unknown(), selfReport: fresh().selfReport }]) {
    const validation = validateIntent(x);
    assert.equal(validation.valid, true, validation.issue);
    assert.deepEqual(validation.intent, x);
    const r = await composeAid(x);
    assert.equal(r.outcome, 'visual');
    assert.deepEqual(r.receipt.evidence, x.evidence);
    assert.deepEqual(r.receipt.selfReport, x.selfReport);
    assert.equal(r.receipt.timing.scaffold, 'offer-before-task');
    assert.match(r.receipt.timing.basis, /Self-report .* not observed/);
    assert.match(r.receipt.timing.basis, /unknown/);
    assert.deepEqual(types(r), hintFirst);
    assert.equal(r.artifact.attemptKey, baseline.artifact.attemptKey);
    assert.match(render(r), /<details class="va-hint" data-va-hint>/);
    assert.doesNotMatch(render(r), /earlier-ice-task|reports-practice|full-solution-shown/);
  }
});

test('only a correct observation without help changes the default among contextual observations', async () => {
  const x = fresh();
  delete x.selfReport;
  for (const [help, outcome] of [['none', 'correct'], ['hint', 'correct'], ['worked-example', 'correct'], ['full-solution-shown', 'correct'], ['unknown', 'correct'], ['none', 'incorrect'], ['none', 'unknown']]) {
    const independent = help === 'none' && outcome === 'correct';
    x.evidence.conditions = { help, outcome };
    const r = await composeAid(x);
    assert.equal(r.outcome, 'visual', r.receipt.reason);
    assert.deepEqual(r.receipt.evidence, x.evidence);
    assert.equal(r.receipt.timing.scaffold, independent ? 'optional-on-demand' : 'offer-before-task');
    assert.deepEqual(types(r), independent ? taskFirst : hintFirst);
    assert.match(r.receipt.timing.basis, independent ? /on another example/ : /independent demonstration remains unknown/i);
    assert.match(render(r), /<details class="va-hint" data-va-hint>/);
  }
  x.evidence = { kind: 'demonstrated', skill: 'compare-levels', exampleId: 'legacy-example' };
  const legacy = await composeAid(x);
  assert.deepEqual(legacy.receipt.evidence, x.evidence);
  assert.deepEqual(types(legacy), taskFirst);
  assert.match(legacy.receipt.timing.basis, /conditions were not supplied/i);
});

test('validation fails closed for ambiguous or mismatched evidence, not by grading an attempt', async () => {
  const bad = [x => delete x.evidence.conditions, x => delete x.evidence.conditions.help,
    x => x.evidence.conditions.help = false, x => x.evidence.conditions.outcome = 'mastered',
    x => x.evidence.conditions.score = 1, x => x.evidence.kind = 'demonstrated',
    x => x.evidence.exampleId = x.id, x => x.evidence.skill = 'different',
    x => x.evidence = { kind: 'unknown', exampleId: 'fake' }, x => x.selfReport.skill = 'different',
    x => x.selfReport.experience = 'demonstrated', x => x.selfReport.conditions = { help: 'none' },
    x => x.selfReport = null, x => x.version = 2];
  for (const mutate of bad) {
    const x = fresh(); mutate(x);
    assert.equal(validateIntent(x).valid, false, mutate.toString());
    const r = await composeAid(x);
    assert.equal(r.outcome, 'invalid');
    assert.equal(r.artifact, null);
  }
});

test('receipt distinguishes absent, withheld and offered hints without emitting unverified content', async () => {
  const x = unknown();
  const blocked = { fact: 'method', status: 'withheld', reason: 'unverified-source', sourceIds: ['directions'] };
  x.sources[1].status = 'unverified';
  x.facts[1].refs.push('practice'); // One unverified ref blocks a hint even if another ref is eligible.
  const r = await composeAid(x);
  assert.equal(r.outcome, 'visual');
  assert.deepEqual(r.receipt.support?.hints, [blocked]);
  assert.equal(r.receipt.timing.scaffold, 'none');
  assert.deepEqual(types(r), ['line', 'prediction']);
  for (const out of [JSON.stringify(r), render(r)]) {
    assert.ok(!out.includes(x.facts[1].text));
    assert.ok(!out.includes(x.sources[1].citation));
  }
  const layout = { version: 1, rows: [...r.artifact.rows, [{ type: 'hint', fact: 'method' }]] };
  const rejected = await composeAid(x, { layout });
  assert.equal(rejected.outcome, 'invalid');
  assert.deepEqual(rejected.receipt.support?.hints, [blocked]);
  x.facts.push({ ...x.facts[1], id: 'verified-hint', refs: ['practice'] });
  const alternative = await composeAid(x);
  assert.deepEqual(alternative.receipt.support.hints, [blocked, { fact: 'verified-hint', status: 'offered' }]);
  assert.deepEqual(types(alternative), hintFirst);
  x.facts.splice(1);
  assert.deepEqual((await composeAid(x)).receipt.support.hints, []);
});

test('receipt explains eligible hints excluded by a caller layout or no-fit route', async () => {
  const x = unknown();
  const layout = { version: 1, rows: [[{ type: 'line', fact: 'ice-data' }], [{ type: 'prediction', fact: 'ice-data' }]] };
  const omitted = await composeAid(x, { layout });
  assert.equal(omitted.receipt.timing.scaffold, 'none');
  assert.deepEqual(omitted.receipt.support?.hints, [{ fact: 'method', status: 'excluded', reason: 'not-selected' }]);
  x.sources[0].status = 'unverified';
  const noFit = await composeAid(x);
  assert.equal(noFit.outcome, 'no-fit');
  assert.deepEqual(noFit.receipt.support?.hints, [{ fact: 'method', status: 'excluded', reason: 'no-aid' }]);
});
