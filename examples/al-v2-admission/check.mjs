import assert from 'node:assert/strict';
import { createExplainerHost } from '@visualaid/core/explainer/v2';
import { fixture, textHash } from './fixture.mjs';
import { prepareAdmission } from './admit.mjs';

const print = (name, outcome) => console.log(JSON.stringify({ name, ...outcome }));
const packet = fixture();
assert.throws(() => createExplainerHost(packet), error => error.issue.path === '/version');
print('raw-al-slice-is-not-a-brief', { code: 'invalid-field', path: '/version' });

const good = prepareAdmission(packet);
assert.equal(good.ok, true, JSON.stringify(good));
const { host, sidecar, result, wire } = good;
assert.deepEqual(sidecar.packet, packet);
assert.equal(sidecar.prepared.revision, result.artifact.revision);
assert.equal(sidecar.prepared.approval, null);
assert.equal(result.outcome, 'visual');
assert.equal(host.render(result).spec.phase, 'preview');
assert.equal(host.authorPreview(result).audience, 'writer');
assert(!Object.hasOwn(host.authorBrief(), 'observation'));
const relation = host.render(result).spec.views[0].relations[0];
const originals = [relation.from, relation.to].map(id => sidecar.identityMap[id].original);
assert.deepEqual(originals, ['Ink_Label', 'Rack_Label']);
const claim = result.artifact.bindings.find(c => c.id === relation.claim);
assert.deepEqual(sidecar.identityMap[claim.id].original, 'Tile_Handoff');
assert.deepEqual(sidecar.identityMap[claim.sources[0]].original, ['Manifest_Tiles', 'Chunk_Tile_Handoff']);
assert(result.artifact.refs.every(ref => ref.revision === sidecar.admissionKey));
assert.deepEqual(prepareAdmission(JSON.parse(JSON.stringify(packet))).sidecar, sidecar);
print('pinned-ordered-handoff', { outcome: result.outcome, selection: sidecar.packet.selection, decisionHash: sidecar.decisionHash,
  prepared: sidecar.prepared, admissionKey: sidecar.admissionKey, grants: sidecar.grants, originals,
  evidence: sidecar.packet.evidence.find(e => e.claim_id === 'Tile_Handoff') });

let attemptReads = 0;
const untrustedConsent = { get attempt() { attemptReads++; throw new Error('Attempt consultation is unsupported.'); } };
for (const consent of [undefined, 'unknown', false, 'true', 1, true, untrustedConsent]) {
  // An object in the consent slot cannot grant consultation or be coerced to a boolean decision.
  const candidate = prepareAdmission(packet, consent);
  assert.equal(candidate.ok, true);
  const policy = candidate.sidecar.evidencePolicy;
  assert.equal(policy.attemptReads, 0);
  assert.equal(attemptReads, 0);
  assert.equal(policy.consent, consent === true ? 'granted-but-not-used' : consent === false ? 'not-granted' : 'unknown');
  assert.equal(policy.observed, 'unknown');
  assert.equal(policy.mastery, 'not-assessed');
  assert.equal(candidate.host.authorBrief().recommendation.independent, false);
  assert.equal(candidate.result.artifact.revision, result.artifact.revision);
  print(`consent:${typeof consent}:${String(consent)}`, policy);
}

const backwards = structuredClone(wire.draft);
const route = backwards.views[0].relations[0];
[route.from, route.to] = [route.to, route.from];
const invalid = host.compile(backwards);
print('writer-reverses-endpoints', { outcome: invalid.outcome, diagnostic: invalid.diagnostics[0] });
assert.equal(invalid.outcome, 'invalid');
assert.equal(invalid.diagnostics[0].code, 'relationship-mismatch');

function rejects(name, code, path, mutate) {
  const altered = fixture();
  mutate(altered);
  const outcome = prepareAdmission(altered);
  print(name, outcome.ok ? { ok: true } : outcome);
  assert.deepEqual([outcome.ok, outcome.code, outcome.path], [false, code, path], name);
  assert(outcome.repair && !Object.hasOwn(outcome, 'result') && !Object.hasOwn(outcome, 'wire'));
}
rejects('unrelated-decision-section', 'selection-mismatch', '/selection', a => { a.visual_decision.submodule_id = 'Other_Section'; });
rejects('different-release', 'host-admission-required', '/selection', a => { a.selection.release = 'Fictional_Release_2'; });
rejects('reverse-host-plan-via-step-order', 'host-admission-required', '/visual_decision', a => a.visual_decision.steps.reverse());
rejects('caller-supplied-endpoints', 'host-admission-required', '/plan', a => { a.plan = { from: 'Rack_Label', to: 'Ink_Label' }; });
rejects('unsupported-comparison', 'unsupported-mapping', '/visual_decision', a => { a.visual_decision.kind = 'comparison'; });
rejects('unauthenticated-manifest', 'needs-sources', '/manifest/content_hash', a => { a.manifest.content_hash = 'f'.repeat(64); });
rejects('wrong-manifest-membership', 'needs-sources', '/chunks/0', a => { a.chunks[0].source_manifest_id = 'Other_Manifest'; });
rejects('new-chunk-hash-not-membership', 'needs-sources', '/chunks/0/locator', a => {
  a.chunks[0].text = 'Ink slab'; a.chunks[0].content_hash = textHash(a.chunks[0].text);
});
rejects('coherent-new-hash-does-not-grant-admission', 'host-admission-required', '/manifest', a => {
  a.manifest_text += '\nUnadmitted appendix.'; a.manifest.content_hash = textHash(a.manifest_text);
});
rejects('citation-only', 'needs-sources', '/chunks', a => { delete a.chunks; });
rejects('missing-pair', 'needs-sources', '/claims/0', a => a.evidence.shift());
rejects('qualified', 'unsupported-mapping', '/evidence/0', a => {
  Object.assign(a.evidence[0], { stance: 'qualifies', verification_status: 'qualified' });
});
rejects('contradictory-alongside-support', 'evidence-not-admitted', '/evidence/5', a => {
  a.evidence.push({ ...a.evidence[0], stance: 'contradicts', verification_status: 'contradicted' });
});
rejects('sharing-prohibited', 'sharing-not-admitted', '/manifest/sharing_policy', a => { a.manifest.sharing_policy = 'prohibited'; });
rejects('sharing-unadmitted', 'sharing-not-admitted', '/manifest/sharing_policy', a => { a.manifest.sharing_policy = 'private_only'; });
rejects('processing-unadmitted', 'processing-not-admitted', '/manifest', a => { a.manifest.ai_processing_policy = 'private_only'; });
rejects('prompt-needs-clearance', 'host-admission-required', '/prompt', a => { a.prompt += ' Copied note.'; });
rejects('title-needs-clearance', 'host-admission-required', '/visual_decision', a => { a.visual_decision.title += ' Copied note.'; });
rejects('objective-needs-clearance', 'host-admission-required', '/objective', a => {
  a.objective.statement += ' Copied note.'; a.visual_decision.objective_statement = a.objective.statement;
});
rejects('locator-needs-clearance', 'host-admission-required', '/chunks', a => { a.chunks[0].locator.section += ' Copied note.'; });
rejects('scores-coverage-assistance-unsupported', 'host-admission-required', '/attempt', a => {
  a.attempt = { score: 1, mastery_eligible: true, coverage: 'opened', assistance: 'hint' };
});
