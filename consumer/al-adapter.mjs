// Fixture policy, not a general AL import API or a release/audit implementation.
import { isDeepStrictEqual } from 'node:util';
import { digest, freeze, sourceLines } from './al-fixture.mjs';

// Only the exact mapping issued by this adapter carries the checked chart and pairs.
const checkedCharts = new WeakMap();
const checked = ['verified', 'qualified'];
const independent = ['immediate_unassisted', 'delayed_unassisted', 'transfer_unassisted'];
const unique = (xs, test) => { const hits = xs?.filter(test) ?? []; return hits.length === 1 ? hits[0] : null; };
const demand = (ok, why) => { if (!ok) throw new Error(why); };
export function locate(release, selection) {
  const { artifact } = release.path_version;
  const section = unique(artifact.modules.flatMap(m => m.submodules), s => s.id === selection.sectionId);
  const objective = unique(artifact.objectives, o => o.id === section?.primary_objective_id);
  const block = unique(section?.blocks, b => b.id === selection.blockId);
  demand(objective && block?.objective_ids.includes(objective.id) && block.component_ids.some(id => objective.component_ids.includes(id)),
    'No unique section, objective and teaching block match.');
  return { section, objective, block };
}

function resolveSource(release, block, pair, line) {
  const { claim_id, source_chunk_id } = pair ?? {};
  const claim = unique(release.claims, c => c.id === claim_id);
  const chunk = unique(release.source_chunks, c => c.id === source_chunk_id);
  demand(chunk && typeof chunk.text === 'string', 'Citation-only metadata does not supply source text to check. Keep the original lesson.');
  const manifest = unique(release.source_manifests, m => m.id === chunk.source_manifest_id);
  demand(manifest?.source_review_status === 'reviewed' && checked.includes(manifest.verification_status) && manifest.sharing_policy === 'public' &&
    ['public', 'synthetic'].includes(manifest.privacy_tier) && manifest.license_expression && manifest.rights_checked_at,
    'The source is not cleared for this fixture’s public-text mapping.');
  const related = release.claim_evidence.filter(e => e.claim_id === claim_id);
  demand(!related.some(e => e.stance === 'contradicts' || e.verification_status === 'contradicted'), 'Conflicting claim evidence requires host review.');
  const pairEvidence = unique(related, e => e.source_chunk_id === source_chunk_id);
  demand(pairEvidence?.stance === 'supports' && pairEvidence.verification_status === 'verified',
    'The exact claim/chunk pair lacks unambiguous verified support.');
  demand(block.claim_ids.includes(claim_id) && claim?.claim_text === line && chunk.text === line && digest(chunk.text) === chunk.content_hash &&
    unique(block.payload.paragraphs, p => p.text === line && p.claim_ids.includes(claim_id) && p.source_chunk_ids?.includes(source_chunk_id)),
    'Typed labels/values must match the exact selected block paragraph, claim and hashed source text.');
  const { section, start_line } = chunk.locator ?? {};
  demand(section && Number.isInteger(start_line) && start_line > 0, 'A source locator is required.');
  return { id: chunk.id, citation: `${manifest.title} · ${section}, line ${start_line} · ${manifest.license_expression}`, status: 'host-verified' };
}

function observe(release, session, objective, section, consent) {
  const unknown = { kind: 'unknown' };
  if (consent !== true) return { evidence: unknown, summary: consent === undefined || consent === false
    ? 'Unknown — host did not authorize use of attempt evidence.'
    : 'Unknown — malformed attempt consent; only boolean true authorizes use of attempt evidence.' };
  const attempts = session.attempts.filter(a => a.path_version_id === release.path_version.id && a.user_id === session.preferences.user_id &&
    section.checkpoint.item_refs.some(ref => ref.id === a.item_id) && release.practice_items.some(item => item.id === a.item_id && item.component_ids.includes('compare-counts')));
  if (!attempts.length) return { evidence: unknown, summary: 'Unknown — no relevant, current-release attempt. Coverage is not an attempt.' };
  const attempt = attempts.length === 1 ? attempts[0] : null;
  const record = unique(session.componentEvidence, e => attempt && e.user_id === attempt.user_id && e.attempt_id === attempt.id &&
    e.component_id === 'compare-counts' && objective.component_ids.includes(e.component_id));
  if (attempt?.attempt_number === 1 && attempt.mastery_eligible === true && attempt.assistance === 'none' && attempt.prior_assistance_exposure?.length === 0 &&
      independent.includes(attempt.evidence_strength) && attempt.score === 1 && unique(attempt.criterion_evidence, c => c.criterion_id === 'compare-values' && c.score === 1 && !c.excluded) &&
      record?.strength === attempt.evidence_strength && record.assistance === 'none' && record.score === 1 && attempt.policy_version && record.policy_version === attempt.policy_version) {
    return { evidence: { kind: 'demonstrated', skill: 'compare-counts', exampleId: 'earlier-checkpoint-example' },
      summary: 'Observed — one independent first attempt on a separate checkpoint example. This is not a mastery decision.' };
  }
  return { evidence: unknown, summary: attempt?.assistance && attempt.assistance !== 'none'
    ? 'Observed — assisted attempt; independent evidence remains unknown.' : 'Observed — attempt records do not establish an independent demonstration.' };
}

export function adapt(release, session, selection, options) {
  try {
    const { section, objective, block } = locate(release, selection);
    demand(release.path_version.status === 'released', 'This reader fixture starts from a released version.');
    demand(release.kind !== 'citation_only', 'Citation-only metadata does not supply source text to check. Keep the original lesson.');
    demand(section.discourse_structure === 'comparative', 'This fixture only maps a comparative section with a host-authored tally extract.');
    demand(!block.visual_spec_ref, 'Keep the existing frozen visual reference. This fixture never overwrites it.');
    const rows = structuredClone(selection.rows);
    const bindings = selection.sources?.map(({ claim_id, source_chunk_id }) => ({ claim_id, source_chunk_id }));
    const lines = sourceLines(rows);
    demand(bindings?.length === lines.length && new Set(bindings.map(s => s.source_chunk_id)).size === lines.length, 'Missing or repeated per-element evidence in the host tally extract.');
    const citations = lines.map((line, index) => resolveSource(release, block, bindings[index], line));
    const observation = observe(release, session, objective, section, options?.consent);
    const { representation_modes, response_modes, reduced_motion, caption_required } = session.preferences;
    const representation = representation_modes.includes('visual') ? 'visual' : representation_modes.includes('table') ? 'table' : 'prose';
    const preferences = { representation, responseModes: structuredClone(response_modes), reducedMotion: reduced_motion, captionRequired: caption_required };
    if (representation === 'prose') return { issue: 'Host chose prose only. Continue with the released paragraphs; no aid inserted.', observation, preferences };
    const mapped = freeze({ observation, preferences, bindings, input: {
      version: 1, id: 'al-tray-aid', lesson: { id: 'tray-section', title: section.title, objective: objective.statement, context: 'Read the closing tally in the selected teaching block.' },
      task: { kind: 'compare', fact: 'tally', skill: 'compare-counts', prompt: 'Compare the tray counts against a shared zero. What can you tell about the quantities?', challenge: null },
      facts: [{ id: 'tally', kind: 'dataset', refs: citations.map(c => c.id), title: 'Returned books by tray',
        domain: { kind: 'category', label: 'Return tray' }, measure: { label: 'Returned books', unit: 'count' }, rows },
      { id: 'method', kind: 'hint', refs: [citations[0].id], text: representation === 'table' ? 'Find two tray labels and compare their counts in the same column.' : 'Pick two tray labels and compare their values. On the chart, start both bars at zero.' }],
      sources: citations, evidence: observation.evidence,
      preferences: { needs: [...(representation === 'table' ? ['prefer-text'] : []), ...(reduced_motion ? ['reduced-motion'] : [])] },
      constraints: { allowVisuals: true, imageMode: 'disabled', reveal: 'observe' },
    } });
    checkedCharts.set(mapped, { fact: mapped.input.facts[0], bindings });
    return mapped;
  } catch (error) { return { issue: error.message }; }
}

// A static native spec proposal only. No artifact id/hash, ref, audit or release write.
export function nativeProposal(result, mapped) {
  const rows = result?.artifact?.rows?.flat() ?? [];
  const refuse = issue => ({ status: 'unsupported', issue });
  if (rows.some(r => r.type === 'photo')) return refuse('AL draws an asset-ID placeholder; its inspected renderer does not display the source photo bytes.');
  if (rows.some(r => r.type === 'prediction')) return refuse('AL Reader does not wire interaction callbacks or response IDs; this interaction is not saved or assessed there.');
  if (rows.some(r => !['hint', 'bars'].includes(r.type))) return refuse('No native projection for this component or composition; keep it in the separate fixture.');
  if (result?.outcome !== 'visual' || rows.filter(r => r.type === 'bars').length !== 1) return refuse('No evidence-bound static chart to project.');
  const seal = checkedCharts.get(mapped);
  if (!seal) return refuse('Use the original evidence-bound mapping returned by adapt.');
  const resultFact = result.artifact.facts.find(f => f.id === rows.find(r => r.type === 'bars').fact);
  const { fact: f, bindings: [axes, ...points] } = seal;
  if (!isDeepStrictEqual(resultFact, f)) return refuse('Chart values, labels, and units must match the evidence-bound host input.');
  const bindings = [];
  const bind = (id, source) => {
    const binding_id = `binding-${id}`;
    bindings.push({ id: binding_id, element_id: id, evidence: { kind: 'source', ...source } });
    return { binding_id };
  };
  const spec = { type: 'chart', version: '1', renderer_version: 'visuals@1', title: f.title,
    purpose: 'Compare the tray quantities against a common baseline.', caption: 'Synthetic practice tally. Tray colours label categories.',
    interaction: { kind: 'none' }, provenance: { mode: 'source' }, computations: [], element_bindings: bindings,
    accessibility: { short_alt: 'Bar chart of return trays with a zero baseline.', long_description: 'Read the tray and count columns for the same data.',
      data_table: { caption: f.title, columns: [f.domain.label, `${f.measure.label} (${f.measure.unit})`], rows: f.rows.map(r => [r.label, r.value]) } },
    payload: { chart_kind: 'bar', x_axis: { label: f.domain.label, scale: 'categorical', ...bind('axis-x', axes) },
      y_axis: { label: f.measure.label, unit: f.measure.unit, scale: 'linear', domain: [0, Math.max(1, ...f.rows.map(r => r.value))], ...bind('axis-y', axes) },
      series: [{ id: 'tray-series', label: f.measure.label, ...bind('tray-series', axes), points: f.rows.map((r, index) => ({ id: `point-${r.id}`, x: r.label, y: r.value, ...bind(`point-${r.id}`, points[index]) })) }] } };
  return { status: 'spec-proposal-only', spec, issue: 'The optional hint is host-side. AL still owns review, visual/block references, versioning, audit and release.' };
}
