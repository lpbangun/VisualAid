import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const fixture = name => JSON.parse(readFileSync(new URL(`../examples/lane/${name}.json`, import.meta.url)));
const core = () => import('../src/lane-compose.mjs');

test('one deterministic author entry selects support-first or prediction-first from typed evidence', async () => {
  const { composeLane } = await core();
  const unknown = fixture('unknown');
  const first = composeLane(unknown);
  const second = composeLane(fixture('demonstrated'));
  assert.deepEqual(composeLane(unknown), first);
  assert.equal(first.receipt.author.kind, 'simulated-offline');
  assert.deepEqual(first.receipt.evidenceBasis, { kind: 'unknown' });
  assert.equal(second.receipt.evidenceBasis.exampleId, 'prior-drill-08');
  assert.deepEqual(first.artifact.blocks.map(x => x.kind), ['support', 'prediction']);
  assert.deepEqual(second.artifact.blocks.map(x => x.kind), ['prediction', 'support']);
  assert.equal(first.artifact.blocks[0].offer, true);
  assert.equal(second.artifact.blocks[1].offer, false);
  assert.deepEqual(first.artifact.blocks[1].scenario, unknown.facts.scenario);
  const sameTaskWithEvidence = composeLane({ ...unknown, evidence: fixture('demonstrated').evidence });
  assert.equal(sameTaskWithEvidence.artifact.attemptKey, first.artifact.attemptKey);
  assert.equal(sameTaskWithEvidence.artifact.blocks[0].kind, 'prediction');
  const { id: workedId, ...workedPoints } = first.artifact.blocks[0].scenario;
  const { id: assessedId, ...assessedPoints } = unknown.facts.scenario;
  assert.notEqual(workedId, assessedId);
  assert.notDeepEqual(workedPoints, assessedPoints);
  const matchWorked = composeLane({ ...unknown, facts: { ...unknown.facts, scenario: { ...workedPoints, id: assessedId } } });
  assert.notEqual(matchWorked.artifact.blocks[0].scenario.id, workedId);
});

test('fresh facts make a fresh attempt; equivalent JSON property order does not', async () => {
  const { composeLane, laneAttemptKey } = await core();
  const a = composeLane(fixture('unknown')).artifact;
  const b = composeLane(fixture('changed')).artifact;
  assert.notEqual(a.attemptKey, b.attemptKey);
  const scenario = fixture('unknown').facts.scenario;
  assert.equal(laneAttemptKey(a.rule, { defender: scenario.defender, receiver: scenario.receiver, passer: scenario.passer, id: scenario.id }), a.attemptKey);
  assert.notEqual(laneAttemptKey('hypothetical-new-rule', scenario), a.attemptKey);
});

test('words-only and no-fit do not fabricate a visual, evidence or an attempt', async () => {
  const { composeLane } = await core();
  const text = composeLane(fixture('words'));
  const noFit = composeLane(fixture('no-fit'));
  assert.equal(text.receipt.route, 'words-only');
  assert.deepEqual(text.artifact.blocks, [{ kind: 'rule' }]);
  assert.equal(noFit.receipt.route, 'no-fit');
  assert.match(noFit.receipt.reason, /match footage/);
  assert.deepEqual(noFit.artifact.blocks, [{ kind: 'no-fit' }]);
  assert.equal('attemptKey' in noFit.artifact || 'attemptKey' in text.artifact, false);
  const restricted = fixture('unknown');
  restricted.constraints.allowDiagram = false;
  assert.equal(composeLane(restricted).artifact.route, 'no-fit');
});

test('unsupported input, untrusted extras, invalid evidence and changed output facts are rejected', async () => {
  const { composeLane, checkLaneArtifact } = await core();
  assert.throws(() => composeLane(fixture('unsupported')), /version/i);
  const input = fixture('unknown');
  assert.throws(() => composeLane({ ...input, html: '<script></script>' }), /fields/);
  assert.throws(() => composeLane({ ...input, facts: { ...input.facts, rule: 'offside' } }), /rule/);
  assert.throws(() => composeLane({ ...input, constraints: { ...input.constraints, offline: false } }), /offline/);
  assert.throws(() => composeLane({ ...input, evidence: { ...fixture('demonstrated').evidence, exampleId: 'touchline-a' } }), /prior/);
  const { artifact, receipt } = composeLane(input);
  assert.throws(() => checkLaneArtifact(input, { ...artifact, blocks: [{ kind: 'script' }, artifact.blocks[1]] }), /ordering/);
  artifact.blocks[1].scenario.defender = [128, 98];
  assert.throws(() => checkLaneArtifact(input, artifact), /facts/);
  const { renderLaneReview } = await import('../src/lane-view.mjs');
  assert.throws(() => renderLaneReview([{ name: 'test', input, artifact, receipt }]), /facts/);
  const valid = composeLane(input);
  assert.throws(() => renderLaneReview([{ name: 'test', input, ...valid, receipt: { ...receipt, review: 'approved' } }]), /receipt/i);
});

test('same overlap rule includes tangency, works on a diagonal and checks the finite segment', async () => {
  const { evaluate, rule } = (await import('../browser/lane-rule.js')).default;
  const scenario = fixture('unknown').facts.scenario;
  assert.equal(evaluate(scenario), 'blocked');
  assert.equal(evaluate({ ...scenario, defender: [128, 74 + rule.radius] }), 'blocked');
  assert.equal(evaluate({ ...scenario, defender: [128, 75 + rule.radius] }), 'open');
  assert.equal(evaluate({ ...scenario, defender: [16, 74] }), 'open');
  const known = fixture('demonstrated').facts.scenario;
  assert.equal(evaluate(known), 'open');
  assert.equal(evaluate({ ...known, defender: [120, 70] }), 'blocked');
});

test('checked A2UI mapping preserves order, facts and binding references for the same composition', async () => {
  const { composeLane } = await core();
  const { mapLaneToA2UI, checkLaneA2UI } = await import('../src/lane-a2ui.mjs');
  for (const name of ['unknown', 'demonstrated']) {
    const { artifact } = composeLane(fixture(name));
    const mapping = mapLaneToA2UI(artifact);
    assert.equal(checkLaneA2UI(artifact, mapping), true);
    const root = mapping[0].surfaceUpdate.components[0];
    assert.deepEqual(root.component.Column.children.explicitList, artifact.blocks.map(x => x.kind));
    const bad = structuredClone(mapping);
    bad[0].surfaceUpdate.components[0].component.Column.children.explicitList = ['missing'];
    assert.throws(() => checkLaneA2UI(artifact, bad), /order|reference/);
    const stale = structuredClone(mapping);
    stale[1].dataModelUpdate.contents.find(x => x.key === 'attemptKey').valueString = 'wrong';
    assert.throws(() => checkLaneA2UI(artifact, stale), /binding|facts/);
    const falsePitch = structuredClone(mapping);
    falsePitch[1].dataModelUpdate.contents.find(x => x.key === 'prediction').valueMap.find(x => x.key === 'defender').valueMap[1].valueNumber += 1;
    assert.throws(() => checkLaneA2UI(artifact, falsePitch), /spatial facts/);
  }
});
