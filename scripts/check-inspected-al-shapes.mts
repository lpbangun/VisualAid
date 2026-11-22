// Optional read-only cross-check using the already-installed tsx in the inspected checkout.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { fixture } from '../consumer/al-fixture.mjs';

const root = process.argv[2];
assert.ok(root, 'Pass the inspected AL checkout path.');
const schema = async (name: string) => import(pathToFileURL(join(root, 'packages/schemas/src', `${name}.ts`)).href);
const [path, source, learning, visual] = await Promise.all(['path', 'source', 'learning', 'visual'].map(schema));
const { release, session } = fixture();
const artifact = release.path_version.artifact;
artifact.objectives.forEach(x => path.objectiveSchema.parse(x));
path.submoduleSchema.parse(artifact.modules[0].submodules[0]);
release.source_manifests.forEach(x => source.sourceManifestSchema.parse(x));
release.source_chunks.forEach(x => source.sourceChunkSchema.parse(x));
release.claims.forEach(x => source.learningClaimSchema.parse(x));
release.claim_evidence.forEach(x => source.claimEvidenceSchema.parse(x));
session.attempts.forEach(x => learning.practiceAttemptSchema.parse(x));
session.componentEvidence.forEach(x => learning.componentEvidenceSchema.parse(x));
learning.coverageStateSchema.parse(session.coverage);
learning.accessibilityPreferencesSchema.parse(session.preferences);
for (const name of ['al-reader', 'al-new-release']) {
  const data = JSON.parse(await readFile(`.visualaid-build/host/site/${name}.spec-proposal.json`, 'utf8'));
  assert.deepEqual(visual.visualSpecSchema.parse(data), data);
  assert.equal(visual.visualSpecArtifactSchema.safeParse(data).success, false);
}
console.log('PASS: inspected AL nested section/objective/block, source/evidence, attempt/component evidence, coverage, preferences, and 2 chart specs parse; neither spec is a VisualSpecArtifact. Not release/schema acceptance of the full fixture.');
