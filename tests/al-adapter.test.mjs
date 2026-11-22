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

test('only boolean true permits attempt evidence; malformed consent is distinguishable from absent or denied', async t => {
  for (const [name, options] of [
    ['missing options', undefined], ['missing consent', {}], ['null options', null], ['denied', { consent: false }],
    ...['false', 'true', 0, 1, null, {}, []].map(consent => [JSON.stringify(consent), { consent }]),
    ['boxed false', { consent: new Boolean(false) }], ['granted', { consent: true }],
  ]) await t.test(name, async () => {
    const { release, session, selection } = setup();
    const mapped = adapt(release, session, selection, options);
    assert.ok(mapped.input, mapped.issue);
    const result = await composeAid(mapped.input);
    assert.equal(nativeProposal(result, mapped).status, 'spec-proposal-only');
    const consent = options?.consent;
    const expected = consent === true ? 'demonstrated' : 'unknown';
    assert.equal(mapped.observation.evidence.kind, expected);
    assert.equal(result.receipt.evidence.kind, expected);
    assert.equal(result.receipt.timing.scaffold, consent === true ? 'optional-on-demand' : 'offer-before-task');
    const diagnostic = consent === true ? /Observed.*independent first attempt/
      : consent === undefined || consent === false ? /did not authorize/ : /malformed.*consent/i;
    assert.match(mapped.observation.summary, diagnostic);
  });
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

const project = async mapped => nativeProposal(await composeAid(mapped.input), mapped);
const invented = { claim_id: 'invented-claim', source_chunk_id: 'invented-chunk' };

test('post-map edits to the original tally, source pairs and preferences leave the checked snapshot intact', async () => {
  const { release, selection, session, map } = setup();
  const mapped = map();
  selection.rows[0].value = 99;
  Object.assign(selection.sources[1], invented);
  selection.sources.reverse();
  session.preferences.response_modes[0] = 'speech';
  const { status, spec } = await project(mapped);
  assert.equal(status, 'spec-proposal-only');
  assert.deepEqual(spec.accessibility.data_table.rows, [['Blue tray', 7], ['Green tray', 12], ['Orange tray', 0]]);
  for (const [i, point] of spec.payload.series[0].points.entries()) {
    assert.equal(point.y, spec.accessibility.data_table.rows[i][1]);
    assert.deepEqual(spec.element_bindings.find(b => b.id === point.binding_id).evidence, {
      kind: 'source', claim_id: release.claims[i + 1].id, source_chunk_id: release.source_chunks[i + 1].id,
    });
  }
  assert.deepEqual(mapped.preferences.responseModes, ['text']);
});

for (const [name, edit] of [
  ['row value', m => Reflect.set(m.input.facts[0].rows[0], 'value', 99)],
  ['unit', m => Reflect.set(m.input.facts[0].measure, 'unit', 'kg')],
  ['row order', m => Reflect.set(m.input.facts[0], 'rows', [...m.input.facts[0].rows].reverse())],
  ['point pair', m => Reflect.set(m.bindings, 1, invented)],
  ['axis claim', m => Reflect.set(m.bindings[0], 'claim_id', invented.claim_id)],
  ['pair order', m => Reflect.set(m, 'bindings', [...m.bindings].reverse())],
]) {
  test(`the genuine mapping protects checked ${name} edits before composition`, async () => {
    const mapped = setup().map();
    const baseline = await project(mapped);
    assert.equal(baseline.status, 'spec-proposal-only');
    const edited = edit(mapped);
    assert.deepEqual(await project(mapped), baseline);
    assert.equal(edited, false);
  });
}

for (const [name, edit] of [
  ['unedited', () => {}],
  ['edited', m => {
    m.input.facts[0].rows[0].value = 99;
    m.input.facts[0].measure.unit = 'kg';
    m.input.facts[0].rows.reverse();
    m.bindings[1] = invented;
  }],
]) {
  test(`an ${name} lookalike map cannot authorize a native proposal`, async () => {
    const genuine = setup().map();
    const lookalike = structuredClone(genuine);
    edit(lookalike);
    const result = await composeAid(lookalike.input);
    assert.equal(result.outcome, 'visual');
    if (name === 'edited') assert.equal(nativeProposal(result, genuine).status, 'unsupported');
    assert.equal(nativeProposal(result, lookalike).status, 'unsupported');
  });
}

test('native projection emits only the checked pair fields and the source evidence kind', async () => {
  const { selection, map } = setup();
  Object.assign(selection.sources[1], { kind: 'unverified', extra: 'unchecked' });
  const { status, spec } = await project(map());
  assert.equal(status, 'spec-proposal-only');
  assert.deepEqual(spec.element_bindings.find(b => b.element_id === 'point-blue').evidence,
    { kind: 'source', claim_id: 'claim-1', source_chunk_id: 'chunk-1' });
});

test('a changed label, unit, row order or reference in the composed result refuses projection', async () => {
  const mapped = setup().map();
  for (const edit of [
    f => { f.rows[0].label = 'Other tray'; },
    f => { f.measure.unit = 'kg'; },
    f => { f.rows.reverse(); },
    f => { [f.refs[0], f.refs[1]] = [f.refs[1], f.refs[0]]; },
  ]) {
    const result = await composeAid(mapped.input);
    edit(result.artifact.facts[0]);
    const projection = nativeProposal(result, mapped);
    assert.equal(projection.status, 'unsupported');
    assert.match(projection.issue, /values, labels, and units/);
    assert.equal(projection.spec, undefined);
  }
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
