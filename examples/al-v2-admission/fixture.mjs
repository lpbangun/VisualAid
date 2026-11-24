// Hand-authored fictional facts and host-selected AL-shaped records. Nothing is fetched.
import { createHash } from 'node:crypto';

// Matches AL schemas/src/hash.ts sha256(string): hash the JSON string, not raw UTF-8.
export const textHash = text => createHash('sha256').update(JSON.stringify(text)).digest('hex');

export function fixture() {
  const topic = 'Topic_Tiles', component = 'Component_Tiles', section = 'Section_Tiles';
  const objective = { id: 'Objective_Tiles', statement: 'Trace the two stations in an invented beacon-tile line.',
    component_ids: [component], expected_evidence: 'Name which station comes first and explain the handoff.',
    cognitive_demand: 'understand', integration_scope: 'within_submodule' };
  const rows = [
    ['Ink_Label', 'Ink table'], ['Ink_Detail', 'A worker marks a blank tile at the ink table.'],
    ['Rack_Label', 'Stack shelf'], ['Rack_Detail', 'The stack shelf holds marked tiles.'],
    ['Tile_Handoff', 'Move a marked tile from the ink table to the stack shelf.'],
  ];
  const text = rows.map(([, sentence]) => sentence).join('\n');
  const edition = '2026-11-24T00:00:00Z';
  const manifest = { id: 'Manifest_Tiles', topic_id: topic, source_type: 'repo', url_or_path: 'fiction:beacon-tiles',
    title: 'Invented beacon-tile notes', retrieved_at: edition, content_hash: textHash(text),
    verification_status: 'verified', source_review_status: 'reviewed',
    license_expression: 'Synthetic fixture metadata; no license grant', license_url: 'https://example.invalid/no-license',
    attribution: 'Fictional local host fixture', ai_processing_policy: 'allowed', sharing_policy: 'public',
    privacy_tier: 'synthetic', rights_checked_at: edition, synthetic_fixture: true, parser_version: 'fixture-1' };
  let offset = 0;
  const chunks = rows.map(([id, sentence], i) => {
    const chunk = { id: `Chunk_${id}`, source_manifest_id: manifest.id, ordinal: i, text: sentence,
      modality: 'text', locator: { section: 'Beacon-tile notes', start_line: i + 1, end_line: i + 1,
        start_offset: offset, end_offset: offset + sentence.length },
      content_hash: textHash(sentence), parser_version: manifest.parser_version, pedagogical_intents: ['procedure'] };
    offset += sentence.length + 1;
    return chunk;
  });
  const claims = rows.map(([id, claim_text]) => ({ id, topic_id: topic, claim_text, criticality: 'supporting',
    confidence: 1, created_by: 'fiction-author', component_ids: [component] }));
  const evidence = claims.map(({ id }, i) => ({ claim_id: id, source_chunk_id: chunks[i].id,
    stance: 'supports', verification_status: 'verified', audit_version: 'audit-1' }));
  const block = { id: 'Block_Tiles', order: 0, type: 'explanation', component_ids: [component], objective_ids: [objective.id],
    claim_ids: claims.map(c => c.id), accessibility: { heading_label: 'The two stations' },
    payload: { paragraphs: claims.map(({ id, claim_text }, i) => ({ text: claim_text, claim_ids: [id], source_chunk_ids: [chunks[i].id] })) } };
  const submodule = { id: section, order: 1, title: 'Beacon-tile line', primary_objective_id: objective.id,
    supporting_objective_ids: [], discourse_structure: 'procedural', prerequisite_submodule_ids: [], blocks: [block],
    checkpoint: { id: 'Checkpoint_Tiles', scope: 'submodule', title: 'Not assessed here', objective_ids: [objective.id],
      item_refs: [], assessment_status: 'omitted', omission_reason: 'Local authoring example; no assessment.',
      completion_policy: 'attempt_required', feedback_policy: 'corrective_then_retry' } };
  const visual_decision = { submodule_id: section, objective_statement: objective.statement, kind: 'process',
    rationale: 'Make the handoff visible.', title: 'Mark, then stack', steps: [0, 2].map(i => ({
      label: claims[i].claim_text, detail: claims[i + 1].claim_text, source_chunk_ids: [chunks[i].id, chunks[i + 1].id] })) };
  // `selection`, `prompt` and manifest_text are host envelope fields, NOT AL schema fields.
  return { selection: { release: 'Fictional_Release_1', slot: 'After_Tile_Explanation', objective: objective.id, section,
    block: block.id, decision_index: 0 }, objective, submodule, visual_decision,
    prompt: 'A blank tile arrives. Where does it go before it is stacked?',
    manifest, manifest_text: text, chunks, claims, evidence };
}
