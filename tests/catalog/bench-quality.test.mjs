import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { calibrationAgainst, dimensions, judgeFigure, parseVerdict, qualityMatrix } from '../../scripts/bench/judging.mjs';
import { assess, author, loadCell, promptFor, readJSON, replaySelfCheck, root } from '../../scripts/bench/run.mjs';
import { scoreCell } from '../../scripts/bench/scoring.mjs';
import { discover } from '../../src/catalog/index.mjs';

const proposal = (kind, fields) => ({ version: 1, task: 'answer', kind, caption: 'caption', fields });
const bar = proposal('bar', { dataset: 'shares' });
const part = proposal('part-whole', { dataset: 'shares', mode: 'bar' });
const verdict = v => ({ ...Object.fromEntries(dimensions.map(k => [k, 2])), verdict: v, reason: 'The shared denominator is visible.' });

test('discovery steers all 80 kinds and explains non-shape constraints', () => {
  const d = discover();
  assert.match(d.plan.beforeProposing, /reader must see/);
  assert.match(d.plan.additionalFigures, /genuinely different/);
  const byId = new Map(d.kinds.map(k => [k.id, k]));
  assert.equal(byId.size, 80);
  for (const k of byId.values()) {
    assert.ok(k.useWhen && k.notWhen.condition && k.mustShow.every(Boolean) && k.mustShow.length);
    assert.ok(byId.has(k.notWhen.kind) && k.notWhen.kind !== k.id);
  }
  assert.match(byId.get('pipeline').schema.properties.spine.description, /reachable forward/);
  assert.match(byId.get('network-schematic').schema.properties.parts.items.properties.state.description, /exactly Open or Closed/);
});

test('capacitor checkpoints round to admitted precision; mismatching formulas still fail', async () => {
  const cell = await loadCell('physics/university');
  const previous = await readJSON(join(root, 'out/claude-r2', cell.id, 'run.json'));
  const original = previous.slots[0][0].proposal;
  assert.ok(cell.host.compile(original).ok);
  const changed = structuredClone(cell.brief);
  changed.datasets[0].rows[1].y = 6.322;
  const { createCatalogHost } = await import('../../src/catalog/index.mjs');
  const rejected = createCatalogHost(changed, { capabilities: ['compute.expr'] }).compile(original);
  assert.equal(rejected.ok, false);
  assert.match(rejected.diagnostics.at(-1).message, /must match the first formula/);
});

test('planned authoring caches a single quality check and replays a revision without mutating first try', async () => {
  const cell = await loadCell('arithmetic/primary');
  const dir = await mkdtemp(join(tmpdir(), 'va-author-'));
  const planned = { figures: [bar, part].map((p, i) => ({ readerMustSee: `The reader must see the relation ${i} → built-in`, proposal: p })) };
  const revised = { ...part, fields: { ...part.fields, mode: 'grid' } };
  const check = [{ slot: 1, action: 'confirm' }, { slot: 2, action: 'revise', proposal: revised }];
  const prompts = [];
  try {
    const writer = async prompt => { prompts.push(prompt); return { raw: JSON.stringify(prompts.length === 1 ? planned : check), elapsedMs: 1 }; };
    const saved = await author(cell, writer, dir);
    assert.equal(prompts.length, 2);
    assert.match(prompts[1], /SELF-CHECK/);
    assert.match(prompts[1], /"alt":\[/);
    assert.match(prompts[1], /"mustShow":\[/);
    assert.deepEqual(saved.checks.map(c => c.status), ['confirmed', 'revised']);
    assert.ok(saved.slots[1][0].ok && saved.slots[1].at(-1).selfCheck);
    const replay = { ...saved, slots: assess(cell, saved.turns, saved.format) };
    replaySelfCheck(cell, replay);
    assert.deepEqual(replay, saved);
    const rejected = { ...replay, slots: assess(cell, saved.turns, saved.format), selfCheck: { raw: JSON.stringify([check[0], { ...check[1], proposal: bar }]) } };
    replaySelfCheck(cell, rejected);
    assert.equal(rejected.checks[1].status, 'rejected');
    assert.equal(rejected.slots[1].at(-1).requestedKind, 'part-whole');
    assert.deepEqual(await author(cell, () => assert.fail('cached'), dir), saved);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('new sessions admit different instances of the same kind, not a caption-only duplicate', async () => {
  const cell = await loadCell('arithmetic/primary');
  const grid = {...part, fields:{...part.fields, mode:'grid'}};
  const make = proposals => [{ raw: JSON.stringify({ figures: proposals.map(proposal => ({readerMustSee:'The reader must see the shares → built-in',proposal})) }) }];
  const distinct=assess(cell,make([part,grid]),4);
  assert.deepEqual(distinct.map(s=>s.at(-1).ok),[true,true]);
  const repeated=assess(cell,make([part,part]),4);
  assert.equal(repeated[1].at(-1).diagnostics.at(-1).code,'duplicate-figure');
});

const plan = (proposal, readerMustSee = 'The reader must see the checked marks → built-in') => ({ proposal, readerMustSee });
const plannedTurn = figures => ({ raw: JSON.stringify({ figures }), elapsedMs: 1 });

test('current authoring repairs one malformed plan and retains the other successful figure', async () => {
  const cell = await loadCell('arithmetic/primary');
  const dir = await mkdtemp(join(tmpdir(), 'va-author-repair-'));
  const readerMustSee = 'The reader must see the shared whole and its component shares → built-in';
  const outputs = [
    plannedTurn([plan(bar, `The reader must see A → B and ${'the comparable amounts '.repeat(11)}→ built-in`), { proposal: part }]),
    plannedTurn([plan(part, readerMustSee)]),
    { raw: JSON.stringify([1, 2].map(slot => ({ slot, action: 'confirm' }))) },
  ];
  const prompts = [];
  try {
    const saved = await author(cell, prompt => { prompts.push(prompt); return outputs[prompts.length - 1]; }, dir);
    assert.deepEqual(saved.slots.map(s => s.map(a => a.ok)), [[true], [false, true]]);
    assert.equal(saved.slots[1][0].diagnostics[0].path, '/figures/1');
    assert.equal(saved.slots[1][1].readerMustSee, readerMustSee);
    assert.match(prompts[1], /exactly 1 replacement figures in failed-slot order/);
    assert.match(prompts[1], /succeeded and are locked: \[\{"version":1/);
    assert.ok(prompts[2].includes(readerMustSee));
    assert.deepEqual(scoreCell(saved).proposedKinds, ['bar', 'part-whole']);
    assert.equal(scoreCell(saved).compiledAfterRepair, 1);
    assert.deepEqual(await author(cell, () => assert.fail('cached'), dir), saved);
    const [outOfBounds] = assess(cell, [plannedTurn([plan(bar, `The reader must see ${'x'.repeat(501)} → built-in`)])], saved.format);
    assert.equal(outOfBounds[0].diagnostics[0].code, 'invalid-relation-plan');
    const [mismatched] = assess(cell, [plannedTurn([plan(bar, 'The reader must see the values → built-, in')])], saved.format);
    assert.equal(mismatched[0].diagnostics[0].code, 'relation-plan-mismatch');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('Round 4b shape failures expose binding errors with current authoring and can be repaired with existing evidence', async () => {
  for (const [id, expected] of [
    ['arithmetic/university', ['relation-mismatch', 'relation-plan-mismatch']],
    ['computer-science/primary', ['encoding-mismatch']],
    ['geometry/university', ['invalid-field']],
  ]) {
    const cell = await loadCell(id);
    const run = await readJSON(join(root, 'out/claude', id, 'run.json'));
    assert.deepEqual(assess(cell, run.turns, run.format), run.slots, id);
    const first = run.turns.slice(0, 1);
    assert.deepEqual(assess(cell, first, 5).map(s => s[0].diagnostics[0].code), expected, id);
    const fields = run.slots[0].at(-1).proposal.fields;
    let replacements;
    if (id === 'arithmetic/university') {
      const { fields: source } = run.slots[0][1].proposal;
      replacements = ['dot-strip', 'scatter'].map(kind => plan(proposal(kind, source), 'The reader must see the signed values around zero → landmark'));
    } else if (id === 'computer-science/primary') {
      replacements = [plan(proposal('scatter', { datasets: [fields.dataset], relations: fields.relations }),
        'The reader must see the ruled-out cards and where the target is → exclude, comparison, landmark')];
    } else {
      const traces = fields.traces.map(trace => ({ ...trace, kind: 'wire' }));
      replacements = [plan(proposal('schematic-scene', { ...fields, traces }), 'The reader must see the corners and linked sides → built-in')];
    }
    const repaired = assess(cell, [...first, plannedTurn(replacements)], 5);
    assert.equal(repaired.length, replacements.length, id);
    assert.ok(repaired.every(s => s.at(-1).ok), id);
  }
  const guide = await loadCell('geometry/university');
  assert.match(promptFor(guide), /evidenceRequirements.*wire for a checked linked edge/);
  assert.match(promptFor(guide), /Every selected row must have a nonnegative amount/);
  assert.match(promptFor(guide), /dataset must be categorical/);
  assert.doesNotMatch(promptFor(guide, null, 4), /evidenceRequirements/);
});

test('judge records use the exact PNG and strict verdicts; replay requires matching pixels', async () => {
  assert.deepEqual(parseVerdict(JSON.stringify(verdict('strong'))), verdict('strong'));
  assert.equal(parseVerdict(JSON.stringify({ ...verdict('strong'), reason: 'The visible relation shows 7>3.' })).verdict, 'strong');
  for (const bad of [{ ...verdict('strong'), legible_layout: 3 }, { ...verdict('strong'), extra: 1 },
    { ...verdict('strong'), better_kind: 'invented' }, { ...verdict('strong'), reason: '<script>' }]) assert.equal(parseVerdict(JSON.stringify(bad)), null);
  const cell = await loadCell('arithmetic/primary');
  const end = assess(cell, [{ raw: JSON.stringify([bar, part]) }])[0].at(-1);
  const dir = await mkdtemp(join(tmpdir(), 'va-judge-test-'));
  try {
    const screenshot = join(dir, 'original.png'), cachePath = join(dir, 'judge.json');
    const png = await readFile(join(root, 'out/claude-r2/arithmetic/primary/screenshots/1-1200.png'));
    await writeFile(screenshot, png);
    const args = { cell, end, screenshot, cachePath };
    assert.equal((await judgeFigure(args)).status, 'not-cached');
    let calls = 0;
    const live = await judgeFigure({ ...args, judge: async (prompt, path, cwd) => {
      assert.match(prompt, /PROPOSAL\n.*"kind":"bar"/);
      assert.ok(prompt.includes(cell.passage) && prompt.includes(cell.task));
      assert.deepEqual(await readFile(join(cwd, path)), png);
      if (++calls===1) return { raw: '{oops', elapsedMs: 1 };
      assert.match(prompt,/FORMAT RETRY/);
      return { raw: JSON.stringify(verdict('strong')), elapsedMs: 1 };
    } });
    assert.equal(calls,2);
    assert.equal(live.status,'judged');
    assert.equal((await readJSON(cachePath)).earlier[0].raw,'{oops');
    assert.deepEqual(await judgeFigure(args), live);
    await writeFile(screenshot, Buffer.concat([png, Buffer.from([0])]));
    assert.equal((await judgeFigure(args)).status, 'not-cached');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('quality gates require a strong, no weak/uncompiled figures, and no missing verdict', () => {
  const ids = ['a/primary', 'a/secondary', 'b/primary', 'b/secondary', 'b/university'];
  const record = (list, ok = true) => ({ run: { slots: list.map((_, i) => [{ ok: !i || ok, kind: 'bar' }]) }, judgments: Object.fromEntries(list.flatMap((v, i) => v ? [[i + 1, { status: 'judged', ...verdict(v) }]] : [])) });
  const q = qualityMatrix(ids, new Map(ids.map((id, i) => [id, [record(['strong','adequate']), record(['adequate']), record(['strong','weak']), record(['strong', null]), record(['strong','strong'], false)][i]])));
  assert.deepEqual(ids.map(id => q.cells[id].pass), [true, false, false, null, false]);
  assert.equal(q.kinds.bar.weak, 1);
  assert.equal(q.subjects.a.passed, 1);
  assert.equal(q.levels.primary.passed, 1);
  const manual = '| [Weak image](b/primary/screenshots/2-1200.png) |';
  assert.equal(calibrationAgainst(manual, q).agreement, 1);
});

test('Codex reviews the anonymously staged figure and keeps verdict caches tied to its settings', async () => {
  const cell = await loadCell('arithmetic/primary');
  const cleared = assess(cell, [{ raw: JSON.stringify([bar, part]) }])[0].at(-1);
  const end = { ...cleared, selfCheck: 'PRIVATE CHECK', alt: 'PRIVATE ALTERNATIVE', readerMustSee: 'PRIVATE PLAN' };
  const dir = await mkdtemp(join(tmpdir(), 'va-blind-review-'));
  try {
    const screenshot = join(root, 'out/claude-r2/arithmetic/primary/screenshots/1-1200.png');
    const png = await readFile(screenshot);
    const cachePath = join(dir, 'judge.json');
    const judgeConfig = { name: 'codex', model: 'gpt-6.2-sol', effort: 'high' };
    const inputs = { cell, end, screenshot, cachePath, judgeConfig };
    assert.equal((await judgeFigure(inputs)).status, 'not-cached');
    const scored = await judgeFigure({ ...inputs, judge: async (prompt, path, cwd) => {
      assert.equal(path, './figure.png');
      assert.ok(!cwd.startsWith(root));
      assert.deepEqual(await readFile(join(cwd, path)), png);
      assert.ok(prompt.includes(cell.task) && prompt.includes(cell.passage));
      assert.doesNotMatch(prompt, /PRIVATE|PROPOSAL|RENDERED KIND|TEXT ALTERNATIVE|claude-r2/);
      assert.ok(!prompt.includes(JSON.stringify(end.proposal)));
      return { raw: JSON.stringify(verdict('strong')), elapsedMs: 1 };
    } });
    assert.equal(scored.status, 'judged');
    assert.deepEqual((await readJSON(cachePath)).judgeConfig, judgeConfig);
    assert.deepEqual(await judgeFigure({ ...inputs, end: cleared, replayCapture: true }), scored);
    assert.equal((await judgeFigure({ ...inputs, judgeConfig: { ...judgeConfig, model: 'different' } })).status, 'not-cached');
    assert.equal((await judgeFigure({ ...inputs, judgeConfig: { ...judgeConfig, effort: 'low' } })).status, 'not-cached');
    assert.equal((await judgeFigure({ ...inputs, judgeConfig: null })).status, 'not-cached');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('writer authoring resumes only from the same provider configuration', async () => {
  const cell = await loadCell('arithmetic/primary');
  const dir = await mkdtemp(join(tmpdir(), 'va-writer-route-'));
  try {
    const writerConfig = { name: 'opencode-go', model: 'opencode-go/hy4', effort: 'high' };
    const responses = [plannedTurn([plan(bar)]), { raw: '[{"slot":1,"action":"confirm"}]', elapsedMs: 1 }];
    const saved = await author(cell, async () => responses.shift(), dir, writerConfig);
    assert.deepEqual(saved.writerConfig, writerConfig);
    const fail = () => assert.fail('Expected the existing run to prevent another writer call.');
    assert.deepEqual(await author(cell, fail, dir, writerConfig), saved);
    await assert.rejects(author(cell, fail, dir, { ...writerConfig, effort: 'low' }), /Writer configuration differs/);
    await assert.rejects(author(cell, fail, dir, { name: 'codex', model: 'gpt-6.2-sol', effort: 'high' }), /Writer configuration differs/);
    await assert.rejects(author(cell, fail, dir), /Writer configuration differs/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
