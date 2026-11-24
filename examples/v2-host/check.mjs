// Replay the author workflow using only the installed public package (no models, approvals or learner writes).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createExplainerHost, writeStored } from '@visualaid/core/explainer/v2';
import { summary } from './workflow.mjs';

const { brief, draft } = JSON.parse(await readFile(new URL('lesson.json', import.meta.url), 'utf8'));
const host = createExplainerHost(brief);
const print = (name, result) => console.log(JSON.stringify({ name, ...summary(result) }));
const discovery = host.discover(), author = host.authorBrief();
assert.equal(discovery.version, 2);
assert(discovery.forms.process && discovery.proposalSchema && Object.hasOwn(discovery.themes, draft.theme));
assert.equal(author.recommendation.independent, false);
assert.equal(author.recommendation.mastery, 'not-assessed');
console.log(JSON.stringify({ name: 'discover', version: discovery.version, forms: Object.keys(discovery.forms),
  themes: Object.keys(discovery.themes), recommendation: author.recommendation }));

const bad = structuredClone(draft);
bad.views[0].relations[0].to.anchor = 'missing';
const invalid = host.compile(bad);
print('invalid-anchor', invalid);
assert.equal(invalid.outcome, 'invalid');
assert.equal(invalid.diagnostics[0].code, 'unknown-anchor');
assert.equal(invalid.diagnostics[0].path, '/views/0/relations/0/to/anchor');
assert(invalid.diagnostics[0].repair);

const initial = host.compile(draft);
print('repaired', initial);
assert.equal(initial.outcome, 'visual');
assert.equal(host.authorPreview(initial).audience, 'writer');
assert.equal(host.render(initial).audience, 'host-only');
assert.equal(host.render(initial).spec.phase, 'preview');

const edit = structuredClone(draft);
edit.views[0].objects[1].labelAt = [229, 94];
edit.rationale = 'Move the middle label away from the left edge so it reads clearly in the focused stage.';
const revised = host.revise(initial, initial.artifact.revision, edit);
print('layout-revision', revised);
assert.equal(revised.outcome, 'visual');
assert.notEqual(revised.artifact.stateKey, initial.artifact.stateKey);
assert.equal(revised.artifact.parent, initial.artifact.revision);
assert.deepEqual(host.render(initial).spec.views[0].objects[1].labelAt, [223, 93]);
const stale = host.revise(revised, initial.artifact.revision, edit);
print('stale-edit', stale);
assert.equal(stale.diagnostics[0].code, 'stale-revision');
assert.equal(stale.retained, revised.artifact.revision);
// Preview review guard, no real or synthetic attestation submitted.
assert.throws(() => host.approve(revised, undefined));
assert.throws(() => host.archive(revised));
console.log(JSON.stringify({ name: 'review-gate', noReviewRejected: true, unapprovedArchiveRejected: true }));

// Start a fresh author branch when host facts change. Do not migrate an older learner state.
const changed = structuredClone(brief);
changed.claims.find(c => c.id === 'press-detail').text = 'The press stamps a circle onto the tag.';
const changedHost = createExplainerHost(changed);
const current = changedHost.compile(draft);
print('changed-host-fact', current);
assert.equal(current.outcome, 'visual');
assert.equal(current.artifact.parent, null);
assert.notEqual(current.artifact.revision, initial.artifact.revision);
assert.notEqual(current.artifact.stateKey, initial.artifact.stateKey);
assert.equal(changedHost.render(current).spec.views[0].objects[1].entity.description, 'The press stamps a circle onto the tag.');
assert.equal(host.render(initial).spec.views[0].objects[1].entity.description, 'The press stamps a crescent onto the tag.');

const wordsHost = createExplainerHost({ ...brief, policy: { ...brief.policy, preferWords: true } });
const words = wordsHost.compile({ version: 2, task: brief.task.id, mode: 'words', rationale: 'Keep the known sequence in words; do not estimate time.' });
print('prefer-words', words);
assert.equal(words.outcome, 'words');
assert.deepEqual(wordsHost.render(words).spec.words, brief.task.words.map(id => brief.claims.find(c => c.id === id).text));
const noData = JSON.parse(await readFile(new URL('waiting-time.json', import.meta.url), 'utf8'));
const noDataHost = createExplainerHost(noData.brief);
const noFit = noDataHost.compile(noData.draft);
print('unknown-waiting-time', noFit);
assert.equal(noFit.outcome, 'no-fit');
assert.equal(noFit.receipt.timing.when, 'do-not-insert');
assert.deepEqual(noFit.receipt.gaps, noData.brief.task.gaps);
const unsupportedWords = noDataHost.compile({ ...noData.draft, mode: 'words' });
print('words-with-no-admitted-answer', unsupportedWords);
assert.equal(unsupportedWords.diagnostics[0].code, 'no-words-fit');

let casCalls = 0;
let existing = { token: 'newer', value: { kind: 'author-only' } };
const store = { read: () => existing, compareAndSwap: (_key, token, value) => {
  casCalls++;
  if (existing.token !== token) return { status: 'conflict' };
  existing = { token: 'next', value };
  return { status: 'written', token: existing.token };
} };
const staleWrite = await writeStored(store, 'author', 'older', {});
console.log(JSON.stringify({ name: 'stale-author-token', ...staleWrite, casCalls, existing }));
assert.equal(staleWrite.code, 'stale-write');
assert.equal(casCalls, 1);
assert.deepEqual(store.read(), { token: 'newer', value: { kind: 'author-only' } });
