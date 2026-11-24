// Deliberately restricted to one AL-shaped fictional packet. Not an AL interpreter or rights checker.
import { createHash } from 'node:crypto';
import { createExplainerHost } from '@visualaid/core/explainer/v2';

// Canonical JSON for these plain JSON records; same quoted-string hash used by AL source ingestion.
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
const digest = value => createHash('sha256').update(canonical(value)).digest('hex');

// Trusted host code, not a field in the incoming AL slice. These are separate fixture decisions.
// No AL release, external sharing, legal permission or actual human review is attested here.
const grants = Object.freeze({ processing: 'local-fiction-only', display: 'local-human-preview-only',
  adaptation: 'only-the-declared-two-station-plan', sharing: 'no-distribution' });
const plan = Object.freeze({ steps: [['Ink_Label', 'Ink_Detail'], ['Rack_Label', 'Rack_Detail']], handoff: 'Tile_Handoff' });
// Exact, predeclared edition. Do not compute pins from an untrusted packet and approve them.
const pins = Object.freeze({
  selection: '816b2df9e617ffc8165e0faf8b5d3a86284bb70d5cdf3049e1b3487a3a1411d0',
  objective: 'df0cf75f65be71651d03037e8a01a653d7645c243758eeb6f80c4521a67221e4',
  submodule: '4332ef70b35f790afa38d81b7b746b6fdc753e2ba16aed4bad61c99fb30085db',
  visual_decision: '05cc0c182894e1ce3ed2d3ada0977b8146a6c7eb5c11103e76768c6ccac9ab4d',
  prompt: '71da9a65a5469e02cce335c607218e35c48fc91a0ba6d78fd822e992d2091bf4',
  manifest: 'd6997edb687ea6ca7784116b09f6860f13abcb125e3c8f221043bd62364d6a6c',
  manifest_text: 'ff8276e437f6df65750e4902d25f29e4880a3b9227eacad9d25831d09294a969',
  chunks: '504aef42b029c101241ec41916a6cf893d4f494c67683fd89b62bbb9fa4ccda9',
  claims: 'eef09c08891bf9f8e7b05c6c58075a74a664f1ef4a7f9feac4643a5d2c869d4e',
  evidence: '988bb73b6f5383996312c4118058bba68bc65acd1c4cf27a021d30cbc7abc604',
});

const refuse = (code, path, repair) => ({ ok: false, code, path, repair });
const needsSource = (path) => refuse('needs-sources', path, 'Supply the exact pinned local source packet and matching evidence. Do not retrieve a citation URL.');
const needsReview = path => refuse('host-admission-required', path, 'Keep the original lesson. The host must clear the exact changed content and bindings for this release and slot.');
const unsupported = (path, repair) => refuse('unsupported-mapping', path, repair);

// `packet` is parsed plain JSON. No attempt getter, score, coverage or support row is accepted.
// Even literal true has no mapping to a task-comparable observation in this example.
export function admit(packet, consent) {
  const { selection, objective, submodule, visual_decision: decision, manifest } = packet ?? {};
  if (!selection || !objective || !submodule || !decision || decision.submodule_id !== selection.section ||
      submodule.id !== selection.section || objective.id !== selection.objective ||
      submodule.primary_objective_id !== selection.objective || !Array.isArray(submodule.blocks) ||
      !submodule.blocks.some(b => b?.id === selection.block && b.objective_ids?.includes(objective.id))) {
    return refuse('selection-mismatch', '/selection', 'Select the exact objective, section, block and the decision for that section.');
  }
  if (decision.kind !== 'process' || decision.steps?.length !== 2) {
    return unsupported('/visual_decision', 'Only the pinned two-step fictional process is supported. Keep the original lesson.');
  }
  if (!manifest || typeof packet.manifest_text !== 'string' || !Array.isArray(packet.chunks) || !packet.chunks.length) {
    return needsSource('/chunks');
  }
  if (manifest.sharing_policy !== 'public') return refuse('sharing-not-admitted', '/manifest/sharing_policy', 'This example does not handle private, prohibited or unknown sharing eligibility. Do not forward the packet.');
  if (manifest.synthetic_fixture !== true || manifest.privacy_tier !== 'synthetic' || manifest.ai_processing_policy !== 'allowed') {
    return refuse('processing-not-admitted', '/manifest', 'Use only this explicitly admitted local fictional packet; do not forward the source to a writer.');
  }
  if (manifest.source_review_status !== 'reviewed' || manifest.verification_status !== 'verified' ||
      digest(packet.manifest_text) !== manifest.content_hash) return needsSource('/manifest/content_hash');

  const chunks = new Map();
  const lineAt = offset => packet.manifest_text.slice(0, offset).split('\n').length;
  for (const [i, row] of packet.chunks.entries()) {
    const p = `/chunks/${i}`, locator = row?.locator;
    if (!locator || typeof row.id !== 'string' || chunks.has(row.id) || row.source_manifest_id !== manifest.id ||
        row.ordinal !== i || row.modality !== 'text' || row.parser_version !== manifest.parser_version) return needsSource(p);
    const { start_offset: start, end_offset: end, start_line, end_line } = locator;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end || end > packet.manifest_text.length ||
        packet.manifest_text.slice(start, end) !== row.text || digest(row.text) !== row.content_hash ||
        lineAt(start) !== start_line || lineAt(end - 1) !== end_line) return needsSource(`${p}/locator`);
    chunks.set(row.id, row);
  }
  if (!Array.isArray(packet.evidence) || !Array.isArray(packet.claims) || !packet.claims.length) return needsSource('/evidence');
  const pairs = new Map();
  for (const [i, pair] of packet.evidence.entries()) {
    const p = `/evidence/${i}`;
    if (pair?.stance === 'qualifies' || pair?.verification_status === 'qualified') {
      return unsupported(p, 'Qualified claims need a reviewed qualified representation. Do not flatten them into checked facts.');
    }
    if (pair?.stance !== 'supports' || pair.verification_status !== 'verified') {
      return refuse('evidence-not-admitted', p, 'Resolve conflicting or unverified evidence before preparing an aid.');
    }
    if (!chunks.has(pair.source_chunk_id) || pairs.has(pair.claim_id)) return needsSource(p);
    pairs.set(pair.claim_id, pair);
  }
  const claims = new Map();
  for (const [i, claim] of packet.claims.entries()) {
    const source = chunks.get(pairs.get(claim?.id)?.source_chunk_id);
    if (!source || claims.has(claim.id) || claim.topic_id !== manifest.topic_id || source.text !== claim.claim_text) return needsSource(`/claims/${i}`);
    claims.set(claim.id, claim);
  }

  // These pins cover all free text and any optional keys in the selected slice, including
  // both titles, objective/criterion, prompt, step/paragraph text and entire source locators.
  for (const key of Object.keys(packet)) if (!Object.hasOwn(pins, key)) return needsReview(`/${key}`);
  for (const [key, hash] of Object.entries(pins)) {
    if (!Object.hasOwn(packet, key) || digest(packet[key]) !== hash) return needsReview(`/${key}`);
  }
  if (decision.objective_statement !== objective.statement || !plan.steps.every(([label, detail], i) => {
    const step = decision.steps[i];
    return step.label === claims.get(label)?.claim_text && step.detail === claims.get(detail)?.claim_text &&
      canonical(step.source_chunk_ids) === canonical([pairs.get(label)?.source_chunk_id, pairs.get(detail)?.source_chunk_id]);
  })) return unsupported('/visual_decision/steps', 'The fixture does not infer new roles or ordered handoffs from prose.');

  const evidencePolicy = { consent: consent === true ? 'granted-but-not-used' : consent === false ? 'not-granted' : 'unknown',
    attemptReads: 0, observed: 'unknown', mastery: 'not-assessed' };
  const admissionKey = digest({ packet, plan, grants });
  const reverse = Object.create(null);
  function alias(kind, original) {
    const id = `${kind}-${digest([selection.section, selection.slot, kind, original]).slice(0, 40)}`;
    if (Object.hasOwn(reverse, id)) throw new Error('Duplicate alias; retain the original IDs and stop.');
    reverse[id] = { kind, original };
    return id;
  }
  const task = alias('task', [selection.section, selection.decision_index]);
  const id = alias('aid', selection.block);
  const claimIds = new Map([...claims].map(([key]) => [key, alias('c', key)]));
  const sourceIds = new Map([...chunks].map(([key]) => [key, alias('s', [manifest.id, key])]));
  const entities = plan.steps.map(([label, detail]) => ({ id: alias('e', label), label: claimIds.get(label), description: claimIds.get(detail) }));
  // Only this explicit, pinned plan is offered. No caller-supplied endpoints or inferred semantics.
  const relationship = { id: alias('r', plan.handoff), kind: 'flow', from: entities[0].id, to: entities[1].id, claim: claimIds.get(plan.handoff) };
  const brief = { version: 2, id, title: decision.title, objective: objective.statement,
    task: { id: task, need: 'process', prompt: packet.prompt,
      keep: { entities: entities.map(e => e.id), relationships: [relationship.id], claims: [relationship.claim] }, words: [relationship.claim] },
    policy: { visuals: true, interaction: false, preferWords: false, observationConsent: false, followUp: false },
    claims: [...claims.values()].map(c => ({ id: claimIds.get(c.id), text: c.claim_text, scope: 'source-backed',
      sources: [sourceIds.get(pairs.get(c.id).source_chunk_id)], modelInput: 'allow' })),
    sources: [...chunks.values()].map(c => ({ id: sourceIds.get(c.id), status: 'checked', label: manifest.title,
      locator: `${c.locator.section}, line ${c.locator.start_line}`, revision: admissionKey })), entities, relationships: [relationship] };
  const draft = { version: 2, task, mode: 'visual', rationale: 'Trace the host-declared handoff between two fictional stations.',
    views: [{ type: 'scene', id: 'line', size: [388, 150], caption: relationship.claim,
      objects: entities.map(({ id: entity }, i) => ({ id: `station-${i + 1}`, entity, role: i ? 'secondary' : 'primary',
        transform: { move: [22 + 214 * i, 48] }, labelAt: [36 + 214 * i, 82],
        geometry: { shape: { type: 'rect', width: 130, height: 52 }, anchors: { port: [i ? 0 : 1, 0.5] } } })),
      relations: [{ relation: relationship.id, from: { object: 'station-1', anchor: 'port' }, to: { object: 'station-2', anchor: 'port' } }] }] };
  const provenance = { kind: 'host-only-fictional-admission', admissionKey, grants, evidencePolicy,
    decisionHash: pins.visual_decision, identityMap: reverse, packet };
  return structuredClone({ ok: true, brief, draft, provenance });
}

export function prepareAdmission(packet, consent) {
  const admitted = admit(packet, consent);
  if (!admitted.ok) return admitted;
  const host = createExplainerHost(admitted.brief);
  const result = host.compile(admitted.draft);
  if (!result.artifact) return { ok: false, code: 'not-prepared', diagnostics: result.diagnostics };
  return { ok: true, host, result, wire: { brief: admitted.brief, draft: admitted.draft }, sidecar: { ...admitted.provenance,
    prepared: { revision: result.artifact.revision, stateKey: result.artifact.stateKey, approval: null,
      review: 'required-before-release' } } };
}
