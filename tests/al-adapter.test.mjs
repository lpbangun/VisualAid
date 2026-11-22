import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adapt, nativeProposal } from '../consumer/al-adapter.mjs';
import { digest, fixture } from '../consumer/al-fixture.mjs';
import { composeAid } from '../src/library/index.mjs';

const setup = () => {
  const { release, session, selection } = structuredClone(fixture());
  const map = (consent = true) => adapt(release, session, selection, { consent });
  return { release, session, selection, map };
};
test('AL checkpoint evidence requires consent, membership, a matched criterion, and independent conditions', () => {
  const { map } = setup();
  assert.deepEqual(map(false).input.evidence, { kind: 'unknown' });
  const { input, observation } = map();
  assert.equal(input.evidence.kind, 'demonstrated');
  assert.match(observation.summary, /not a mastery decision/);
  assert.doesNotMatch(JSON.stringify(input), /synthetic-learner|private response|criterion_evidence|expected_evidence|attempt-independent/i);
  for (const update of [
    s => { s.attempts[0].path_version_id = 'older-version'; },
    s => { s.attempts[0].user_id = 'other-learner'; },
    s => { s.attempts[0].item_id = 'unrelated-item'; },
    s => { s.attempts[0].assistance = 'hint'; },
    s => { s.attempts[0].prior_assistance_exposure = ['worked_solution']; },
    s => { s.attempts[0].mastery_eligible = false; },
    s => { s.attempts[0].criterion_evidence[0].excluded = true; },
    s => { s.attempts[0].attempt_number = 2; },
    s => { s.attempts[0].evidence_strength = 'source_open'; },
    s => { s.componentEvidence[0].assistance = 'cue'; },
    s => { s.componentEvidence[0].component_id = 'unrelated-component'; },
    s => { s.componentEvidence = []; },
    s => { s.attempts = []; },
  ]) {
    const copy = setup();
    update(copy.session);
    assert.deepEqual(copy.map().input.evidence, { kind: 'unknown' }, String(update));
  }
});

test('AL source mapping refuses citation-only, conflicting, private, unbound, stale and changed source evidence', () => {
  for (const [change, message] of [
    [(r) => { delete r.source_chunks[0].text; }, /Citation-only/],
    [(r) => { r.claim_evidence.push({ ...r.claim_evidence[1], stance: 'contradicts' }); }, /Conflicting/],
    [(r) => { r.source_manifests[0].sharing_policy = 'private_only'; }, /public-text/],
    [(r, s) => { s.sources.pop(); }, /per-element/],
    [(r, s) => { s.rows[1].value = 200; }, /exact selected block/],
    [(r) => { r.source_chunks[1].content_hash = digest('tampered'); }, /hashed source text/],
    [(r) => { r.claim_evidence[1].verification_status = 'qualified'; }, /verified support/],
    [(r) => { r.path_version.artifact.modules[0].submodules[0].blocks[1].visual_spec_ref = { id: 'existing', content_hash: digest('existing') }; }, /never overwrites/],
  ]) {
    const { release, selection, map } = setup();
    change(release, selection);
    assert.match(map().issue, message);
    assert.equal(map().input, undefined);
  }
});

test('AL proposal binds unchanged values, axes and table to the released sources and never creates a release artifact', async () => {
  const { release, session, selection } = fixture();
  const pinned = digest(JSON.stringify(release));
  const mapped = adapt(release, session, selection);
  const result = await composeAid(mapped.input);
  const { status, spec } = nativeProposal(result, mapped);
  assert.equal(status, 'spec-proposal-only');
  assert.deepEqual(spec.payload.y_axis.domain, [0, 12]);
  assert.deepEqual(spec.interaction, { kind: 'none' });
  for (const [i, point] of spec.payload.series[0].points.entries()) {
    assert.deepEqual([point.x, point.y], spec.accessibility.data_table.rows[i]);
    assert.deepEqual(spec.element_bindings.find(b => b.id === point.binding_id).evidence, { kind: 'source', ...selection.sources[i + 1] });
  }
  for (const el of [spec.payload.x_axis, spec.payload.y_axis, spec.payload.series[0]]) {
    assert.deepEqual(spec.element_bindings.find(b => b.id === el.binding_id).evidence, { kind: 'source', ...selection.sources[0] });
  }
  result.artifact.facts[0].rows[0].value = 8;
  assert.equal(nativeProposal(result, mapped).status, 'unsupported');
  assert.equal(pinned, digest(JSON.stringify(release)));
  assert.equal(release.path_version.artifact.visual_decisions[0].kind, 'none');
  assert.equal(release.visual_specs.length, 0);
});

test('host maps allowed visual, table and prose preferences without overriding a prose-only lesson', async () => {
  const { map, session } = setup();
  session.preferences.representation_modes = ['table'];
  assert.equal((await composeAid(map().input)).outcome, 'text');
  assert.deepEqual(map().input.preferences.needs, ['prefer-text', 'reduced-motion']);
  assert.equal(map().preferences.captionRequired, true);
  session.preferences.representation_modes = ['prose'];
  assert.match(map().issue, /prose only/);
  assert.equal(map().input, undefined);
});
