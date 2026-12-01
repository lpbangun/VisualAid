import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { calibrationAgainst, dimensions, judgeFigure, parseVerdict, qualityMatrix } from '../../scripts/bench/judging.mjs';
import { assess, author, loadCell, readJSON, replaySelfCheck, root } from '../../scripts/bench/run.mjs';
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
