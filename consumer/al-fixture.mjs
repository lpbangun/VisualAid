// Synthetic teaching data, in the field names of the inspected AL release/session.
// This is a slice, not a complete ReleaseBundle. No learner identities or answers are exported to the site.
import { createHash } from 'node:crypto';

export const digest = text => createHash('sha256').update(text).digest('hex');
export const freeze = x => {
  if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); }
  return x;
};
const stamp = '2026-11-20T00:00:00.000Z';
const component = 'compare-counts';
const objective = { id: 'compare-returns', statement: 'Compare counts across categories without confusing quantity with tray colour.', component_ids: [component],
  expected_evidence: 'Identify a larger count and justify it using the two values.', cognitive_demand: 'apply', integration_scope: 'within_submodule' };
export const sourceLines = (rows, measure = { label: 'Returned books', unit: 'count' }) => [
  `Categories: Return tray. Measure: ${measure.label} (${measure.unit}).`, ...rows.map(r => `${r.label}: ${r.value} ${measure.unit}.`),
];
export function fixture(rows = [{ id: 'blue', label: 'Blue tray', value: 7 }, { id: 'green', label: 'Green tray', value: 12 }, { id: 'orange', label: 'Orange tray', value: 0 }], version = 1) {
  const versionId = `tray-release-${version}`;
  const lines = sourceLines(rows);
  const text = lines.join('\n');
  let offset = 0;
  const source_chunks = lines.map((line, i) => ({ id: `chunk-${i}`, source_manifest_id: 'practice-log', ordinal: i, text: line, modality: 'text',
    locator: { section: 'Tray record', start_line: i + 1, end_line: i + 1, start_offset: offset, end_offset: (offset += line.length + 1) - 1 },
    content_hash: digest(line), parser_version: 'fixture-1', pedagogical_intents: ['contrast'] }));
  const claims = lines.map((line, i) => ({ id: `claim-${i}`, topic_id: 'compare-counts', claim_text: line, criticality: 'supporting', confidence: 1,
    created_by: 'synthetic-fixture', component_ids: [component] }));
  const claim_evidence = claims.map(({ id }, i) => ({ claim_id: id, source_chunk_id: source_chunks[i].id, stance: 'supports', verification_status: 'verified', audit_version: 'fixture-1' }));
  const block = (id, order, type, title, paragraphs) => ({ id, order, type, component_ids: [component], objective_ids: [objective.id],
    claim_ids: [...new Set(paragraphs.flatMap(p => p.claim_ids))], payload: { title, paragraphs }, accessibility: { heading_label: title } });
  const blocks = [block('tray-intro', 0, 'orientation', 'Read the tray record', [{ text: 'At closing time, the librarian tallies the returned books in each tray. The colours name the categories, not quantities.', claim_ids: [] }]),
    block('tray-data', 1, 'explanation', 'Closing tally', lines.map((line, i) => ({ text: line, claim_ids: [claims[i].id], source_chunk_ids: [source_chunks[i].id] })))];
  const item = { id: 'tray-check', component_ids: [component] }; // Only the inspected practice-item fields this adapter reads.
  const checkpoint = { id: 'tray-checkpoint', scope: 'submodule', title: 'Compare another tally', objective_ids: [objective.id],
    item_refs: [{ id: item.id, content_hash: digest('synthetic item ref'), rubric_hash: digest('synthetic rubric ref') }],
    completion_policy: 'attempt_required', feedback_policy: 'corrective_then_retry' };
  const section = { id: 'tray-section', order: 1, title: 'Compare a library tally', primary_objective_id: objective.id, supporting_objective_ids: [],
    discourse_structure: 'comparative', prerequisite_submodule_ids: [], blocks, checkpoint };
  const artifact = { objectives: [objective], modules: [{ id: 'tray-module', submodules: [section] }], visual_decisions: [{ submodule_id: section.id,
    objective_statement: objective.statement, kind: 'none', rationale: 'Release the teaching text as the canonical record; evaluate optional support separately.' }] };
  const release = freeze({ path_version: { id: versionId, version, status: 'released', artifact },
    source_manifests: [{ id: 'practice-log', topic_id: 'compare-counts', source_type: 'upload', url_or_path: 'fixture/tray-record.txt',
      title: 'Practice tray record', retrieved_at: stamp, content_hash: digest(text), verification_status: 'verified', source_review_status: 'reviewed',
      license_expression: 'CC0-1.0', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/', attribution: 'VisualAid synthetic fixture',
      ai_processing_policy: 'prohibited', sharing_policy: 'public', privacy_tier: 'synthetic', rights_checked_at: stamp, synthetic_fixture: true }],
    source_chunks, claims, claim_evidence, visual_specs: [], practice_items: [item] });
  const attempt = { id: 'attempt-independent', user_id: 'synthetic-learner', item_id: item.id, path_version_id: versionId,
    attempt_number: 1, response: 'Synthetic private response', first_response_unassisted: 'Synthetic private first response', assistance: 'none',
    repair_chain_id: 'fixture-chain', prior_assistance_exposure: [], criterion_evidence: [{ criterion_id: 'compare-values', score: 1, detail: 'Synthetic rubric detail' }],
    policy_version: 'fixture-1', score: 1, feedback: { correctness: 'correct', governing_principle: 'Compare counts', why: 'Fixture only',
      smallest_next_step: 'Try a fresh tally', relevant_block_id: blocks[1].id }, evidence_strength: 'immediate_unassisted', mastery_eligible: true,
    submitted_at: stamp, created_at: stamp };
  const componentEvidence = [{ id: 'component-record', user_id: attempt.user_id, component_id: component, attempt_id: attempt.id,
    strength: attempt.evidence_strength, score: 1, assistance: 'none', policy_version: 'fixture-1', created_at: stamp }];
  const preferences = { user_id: attempt.user_id, representation_modes: ['visual', 'table'], response_modes: ['text'], reduced_motion: true,
    caption_required: true, input_accommodations: [], review_windows: [] };
  const session = { attempts: [attempt], componentEvidence, preferences, coverage: { user_id: attempt.user_id, path_version_id: versionId,
    last_block_id: blocks[1].id, opened_block_ids: blocks.map(b => b.id), updated_at: stamp } };
  const sources = claims.map(({ id }, i) => ({ claim_id: id, source_chunk_id: source_chunks[i].id }));
  return { release, session, selection: { sectionId: section.id, blockId: blocks[1].id, rows, sources }, selfReport: 'I’ve compared tallies before.' };
}
