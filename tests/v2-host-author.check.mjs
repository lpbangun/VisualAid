// Run against an extracted @visualaid/core, not the checkout's self-reference.
// Usage: node tests/v2-host-author.check.mjs EXTRACTED_PACKAGE EXISTING_PROOF_DIR
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [pkg, proof] = process.argv.slice(2).map(p => resolve(p));
const root = mkdtempSync(join(proof, 'author-boundary-'));
const installed = join(root, 'node_modules/@visualaid/core');
const example = 'examples/v2-host';
writeFileSync(join(root, 'package.json'), '{"name":"fictional-author-test","private":true}\n');
cpSync(pkg, installed, { recursive: true });
const load = file => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, json) => writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
const lesson = load(join(installed, example, 'lesson.json'));
const report = 'SYNTH-REPORT-r7z4-only-in-host-input';
const differentTask = 'synth-unrelated-task-k93v';
const extraKey = 'synth-unknown-learner-field-b29q';
const rawCanaries = [report, differentTask, extraKey];
const observation = { task: lesson.brief.task.id, conditions: { help: 'none', setup: 'comparable' }, outcome: 'matched' };
const context = (consent, attempt, selfReport = report) => ({ ...lesson, brief: { ...lesson.brief,
  policy: { ...lesson.brief.policy, observationConsent: consent },
  ...(attempt ? { observation: attempt } : {}), ...(selfReport ? { selfReport } : {}),
} });
const control = context(false, null, null);
const off = context(false, observation);
const on = context(true, observation);
const cleanAuthor = input => ({ ...input.brief, observation: undefined, selfReport: undefined,
  policy: { ...input.brief.policy, observationConsent: false } });
const identity = result => result && Object.fromEntries(['outcome', 'revision', 'parent', 'stateKey', 'review', 'diagnostics'].map(k => [k, result[k]]));
const parsed = s => s.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
let failed = 0, checks = 0;
function check(name, test) {
  checks++;
  let pass = false;
  try { test(); pass = true; } catch { failed++; }
  console.log(JSON.stringify({ name, pass }));
}
function fixture(name) {
  const dir = join(root, name);
  cpSync(join(installed, example), dir, { recursive: true });
  return { dir, author: join(dir, 'output/author') };
}
function run(f, label, script, ...args) {
  const command = [process.execPath, script, ...args];
  const p = spawnSync(command[0], command.slice(1), { cwd: f.dir, encoding: 'utf8' });
  if (p.error || p.signal) throw new Error('Child process infrastructure failure');
  writeFileSync(join(f.dir, `${label}.stdout`), p.stdout);
  writeFileSync(join(f.dir, `${label}.stderr`), p.stderr);
  save(join(f.dir, `${label}.command.json`), { command, exit: p.status });
  return { exit: p.status, lines: parsed(p.stdout), raw: p.stdout + p.stderr };
}
function build(f, name, input, edit) {
  save(join(f.dir, `${name}.json`), input);
  if (edit) save(join(f.dir, 'edit.json'), edit);
  const { exit, lines: [prepared, read, paths] } = run(f, name, 'build.mjs', 'prepare', `${name}.json`, ...(edit ? ['edit.json'] : []));
  check(`${name}: CLI succeeds with both previews from public package`, () => {
    assert.equal(exit, 0);
    assert(prepared.package.startsWith(new URL('file://' + installed + '/').href));
    assert(paths.human && paths.writer);
    assert.deepEqual(identity(read), identity(prepared));
  });
  return prepared;
}
const recordPath = (f, result) => join(f.author, `${result.revision}.json`);
const rawRecord = (f, result) => readFileSync(recordPath(f, result), 'utf8');
function read(f, name, prepared) {
  const { exit, lines: [value] } = run(f, `${name}-readback`, 'build.mjs', 'read', prepared.revision);
  check(`${name}: fresh read confirms revision, parent and state; no timing`, () => {
    assert.equal(exit, 0);
    assert.equal(value.token, prepared.revision);
    assert.equal(value.approval, null);
    assert.deepEqual(identity(value), identity(prepared));
    assert(!Object.hasOwn(value, 'timing'));
  });
}
function projection(f, name, input, prepared, draft = input.draft, edit) {
  check(`${name}: immutable value is exactly author-only`, () => {
    assert.deepEqual(load(recordPath(f, prepared)), { token: prepared.revision, value: {
      kind: 'unapproved-author-branch', approval: null, brief: JSON.parse(JSON.stringify(cleanAuthor(input))),
      draft, ...(edit ? { edit } : {}), prepared: identity(prepared),
    } });
  });
}
// The synthetic test receipt is separate from the package example's log, writer and preview surfaces.
const live = `import { readFileSync } from 'node:fs';
import { prepare } from './workflow.mjs';
const { brief, draft } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const { host, result } = prepare(brief, draft);
console.log(JSON.stringify({ timing: result.receipt.timing, recommendation: host.authorBrief().recommendation,
  revision: result.artifact.revision, stateKey: result.artifact.stateKey }));\n`;
function liveContext(f, name, prepared, independent, basis, selfReport = 'separate-not-observation') {
  writeFileSync(join(f.dir, 'live-probe.mjs'), live);
  const { exit, lines: [value] } = run(f, `${name}-live-probe`, 'live-probe.mjs', `${name}.json`);
  check(`${name}: live timing is current, provisional and never assesses mastery`, () => {
    assert.equal(exit, 0);
    assert.equal(value.revision, prepared.revision);
    assert.equal(value.stateKey, prepared.stateKey);
    assert.equal(value.timing.independent, independent);
    assert.equal(value.timing.support, independent ? 'optional-on-demand' : 'optional-near-task');
    assert.match(value.timing.basis, basis);
    assert.equal(value.timing.mastery, 'not-assessed');
    assert.equal(value.recommendation.mastery, 'not-assessed');
    assert.equal(value.recommendation.independent, independent);
    assert.equal(value.recommendation.initial, independent ? 'task-first' : 'optional-support-near-task');
    assert.equal(value.recommendation.uncertainty, 'provisional');
    assert.equal(value.recommendation.selfReport, selfReport);
  });
}
const unknown = /unknown, not evidence of low skill/;
const baseline = fixture('no-learner');
const base = build(baseline, 'no-learner', control);
const baseBytes = rawRecord(baseline, base);
projection(baseline, 'no-learner', control, base);
read(baseline, 'no-learner', base);
liveContext(baseline, 'no-learner', base, false, unknown, 'not-supplied');
for (const [label, cases] of [['off-then-on', [['off', off], ['on', on]]], ['on-then-off', [['on', on], ['off', off]]]]) {
  const f = fixture(label);
  let first;
  for (const [mode, input] of cases) {
    const name = `${label}-${mode}`;
    const prepared = build(f, name, input);
    liveContext(f, name, prepared, mode === 'on', mode === 'on' ? /matched unassisted/ : unknown);
    const bytes = rawRecord(f, prepared);
    check(`${name}: same identity and exact author bytes as control, no overwrite`, () => {
      assert.deepEqual(identity(prepared), identity(base));
      assert.equal(bytes, baseBytes);
      if (first !== undefined) assert.equal(bytes, first);
      assert.equal(readdirSync(f.author).length, 1);
    });
    first ??= bytes;
    projection(f, name, input, prepared);
    read(f, name, prepared);
  }
}
for (const [name, input, basis] of [
  ['absent-observation', context(true, null), unknown],
  ['mismatched', context(true, { ...observation, task: differentTask }), unknown],
  ['assisted', context(true, { ...observation, conditions: { ...observation.conditions, help: 'assisted' } }), /does not establish independent/],
  ['different-setup', context(true, { ...observation, conditions: { ...observation.conditions, setup: 'different' } }), /does not establish independent/],
]) {
  const f = fixture(name);
  const prepared = build(f, name, input);
  liveContext(f, name, prepared, false, basis);
  check(`${name}: same author bytes as control`, () => assert.equal(rawRecord(f, prepared), baseBytes));
}

const changes = fixture('changes');
const changed = structuredClone(on);
const sourceTag = 'SYNTH-HOST-ONLY-CHECKED-LOCATOR-f49q';
const claimTag = 'SYNTH-HOST-ONLY-CLAIM-w32t';
changed.brief.sources.push({ id: 'host-notes', status: 'checked', label: 'Fictional workshop notes', locator: sourceTag, revision: 'edition-2' });
const claim = changed.brief.claims.find(c => c.id === 'press-detail');
Object.assign(claim, { text: claimTag, scope: 'source-backed', sources: ['host-notes'], modelInput: 'deny' });
const parent = build(changes, 'checked-source-and-fact', changed);
check('changed checked facts and source change author identity', () => assert.notEqual(parent.revision, base.revision));
projection(changes, 'checked-source-and-fact', changed, parent);
const rights = structuredClone(changed);
rights.brief.claims.find(c => c.id === claim.id).modelInput = 'unknown';
const other = build(changes, 'changed-model-rights', rights);
check('changed model rights change author identity', () => assert.notEqual(other.revision, parent.revision));
projection(changes, 'changed-model-rights', rights, other);
const policy = structuredClone(changed);
policy.brief.policy.followUp = !policy.brief.policy.followUp;
const policyResult = build(changes, 'changed-host-policy', policy);
check('changed author policy changes identity', () => assert.notEqual(policyResult.revision, parent.revision));
projection(changes, 'changed-host-policy', policy, policyResult);
const edit = structuredClone(changed.draft);
edit.views[0].objects[1].labelAt = [229, 94];
const child = build(changes, 'layout-edit', changed, edit);
check('layout edit has exact parent and different state', () => {
  assert.equal(child.parent, parent.revision);
  assert.notEqual(child.revision, parent.revision);
  assert.notEqual(child.stateKey, parent.stateKey);
});
projection(changes, 'layout-edit', changed, child, changed.draft, edit);
read(changes, 'layout-edit', child);
read(changes, 'checked-source-and-fact', parent);
check('bindings and checked source stay on human side, never in writer output', () => {
  for (const f of readdirSync(join(changes.dir, 'output')).filter(f => f.startsWith('run-'))) {
    const dir = join(changes.dir, 'output', f);
    const human = readFileSync(join(dir, 'human/index.html'), 'utf8');
    const writer = ['writer/index.html', 'writer/bundle.json'].map(p => readFileSync(join(dir, p), 'utf8')).join('');
    for (const s of [sourceTag, claimTag]) { assert(human.includes(s)); assert(!writer.includes(s)); }
  }
});

for (const name of ['stale-record', 'legacy-record', 'injected-record', 'injected-nested-field']) {
  const f = fixture(name);
  mkdirSync(f.author, { recursive: true });
  const record = JSON.parse(baseBytes);
  if (name === 'stale-record') record.value.brief.title = 'Different fictional author title';
  if (name === 'legacy-record') {
    // Old-format record whose raw Brief and timing would reconstruct on the old reader.
    record.value.brief = off.brief;
    record.value.prepared.timing = { when: 'at-point-of-use', basis: 'Relevant attempt evidence is unknown, not evidence of low skill.',
      independent: false, selfReport: 'separate-not-observation', support: 'optional-near-task', mastery: 'not-assessed' };
  }
  if (name === 'injected-record') record.value.brief.selfReport = report;
  if (name === 'injected-nested-field') record.value.brief.task[extraKey] = report;
  save(recordPath(f, base), record);
  const before = rawRecord(f, base);
  const readResult = run(f, 'refuse-read', 'build.mjs', 'read', base.revision);
  save(join(f.dir, 'current.json'), on);
  const prepareResult = run(f, 'refuse-overwrite', 'build.mjs', 'prepare', 'current.json');
  check(`${name}: refuses read and overwrite without echo; preserves exact record`, () => {
    assert.equal(readResult.exit, 1);
    assert.equal(prepareResult.exit, 1);
    assert.equal(rawRecord(f, base), before);
    assert(!rawCanaries.some(s => (readResult.raw + prepareResult.raw).includes(s)));
    assert.deepEqual(readdirSync(join(f.dir, 'output')), ['author']);
  });
}
const invalid = fixture('invalid-live');
for (const [name, input] of [
  ['invalid-observation', context(true, { ...observation, [extraKey]: report })],
  ['invalid-self-report', context(true, observation, { [extraKey]: report })],
]) {
  save(join(invalid.dir, `${name}.json`), input);
  const result = run(invalid, name, 'build.mjs', 'prepare', `${name}.json`);
  check(`${name}: refusal does not echo learner context`, () => {
    assert.equal(result.exit, 1);
    assert(!rawCanaries.some(s => result.raw.includes(s)));
  });
}

const children = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? children(path) : [path];
});
for (const fixture of readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== 'node_modules')) {
  const files = children(join(root, fixture.name)).filter(p =>
    (/\/output\/.*\.(json|html)$/.test(p) && !(/\/(legacy-record|injected-record|injected-nested-field)\/output\/author\//.test(p))) ||
    (/\.(stdout|stderr)$/.test(p) && !/-live-probe\./.test(p)));
  check(`${fixture.name}: scan ${files.length} generated files and process streams for raw context and live advice`, () => {
    const forbidden = /"(?:observation|selfReport|timing|recommendation|independent)"\s*:/;
    const leaks = files.filter(p => {
      const text = readFileSync(p, 'utf8');
      return rawCanaries.some(s => text.includes(s)) || forbidden.test(text) ||
        (p.endsWith('.stderr') && text.includes('/policy/observationConsent'));
    });
    if (leaks.length) console.log(JSON.stringify({ leakedFiles: leaks.map(p => p.slice(root.length + 1)) }));
    assert.equal(leaks.length, 0);
  });
}
console.log(JSON.stringify({ root, checks, failed, passed: checks - failed }));
process.exitCode = failed ? 1 : 0;
