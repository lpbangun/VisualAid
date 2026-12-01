import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { assess, listCells, loadCell, optionalJSON, promptFor, readJSON, replaySelfCheck, root } from '../../scripts/bench/run.mjs';
import { judgeFigure, qualityMatrix } from '../../scripts/bench/judging.mjs';
import { scoreCell, scoreMatrix } from '../../scripts/bench/scoring.mjs';
import { render } from '../../src/catalog/index.mjs';

const matrix = await listCells();
// These kinds have different compiled geometry/state on the integration branch.
const geometryChanged = new Set(['comparison-matrix', 'dot-strip', 'network-schematic', 'staged-scene', 'playback']);
const normalizeSlots = slots => slots.map(history => history.map(({revision, ...turn}) =>
  geometryChanged.has(turn.kind) ? turn : { ...turn, ...(revision !== undefined && { revision }) }));

test('subject matrix has all three levels and literally grounded claims and datasets', async () => {
  assert.ok(matrix.length >= 36);
  const subjects = new Set(matrix.map(id => id.split('/')[0]));
  assert.ok(subjects.size >= 12);
  for (const id of matrix) {
    const { passage, brief, task, discovery, clearance } = await loadCell(id);
    const words = passage.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu).length;
    assert.ok(words >= 150 && words <= 300, `${id}: ${words} words`);
    assert.ok(task.includes(`Level: ${id.split('/')[1]}`));
    assert.ok(task.includes(brief.task.prompt) && task.includes(brief.objective));
    const claims = new Map(brief.claims.map(c => [c.id, c.text]));
    const names = new Map(brief.entities.map(e => [e.id, claims.get(e.label)]));
    for (const claim of brief.claims) assert.ok(passage.includes(claim.text), `${id}: ${claim.id} is absent from source`);
    for (const d of brief.datasets) {
      assert.ok(passage.includes(`| ${d.x.label}${d.x.unit ? ` (${d.x.unit})` : ''} | ${d.y.label} (${d.y.unit}) |`));
      for (const r of d.rows) assert.ok(passage.includes(`| ${r.x ?? names.get(r.entity)} | ${r.y} |`), `${id}: missing ${d.id} row`);
    }
    assert.ok(!discovery.capabilities.includes('image.generate') && !discovery.capabilities.includes('image.search'));
    assert.equal(discovery.capabilities.includes('image.display'), clearance.assets.length > 0);
  }
});

for (const writer of ['claude', 'pi']) test(`${writer} scores replay offline from the committed writer text and proposals`, async () => {
  const dir = join(root, 'out', writer === 'claude' ? 'claude-r2' : writer);
  const expected = await readJSON(join(dir, 'scores.json'));
  const records = new Map();
  for (const id of matrix) {
    const path = join(dir, id);
    const run = await optionalJSON(join(path, 'run.json'));
    const status = await optionalJSON(join(path, 'writer-status.json'));
    if (!run && !status) continue;
    const capture = await readJSON(join(path, 'capture.json'));
    if (run) {
      const cell = await loadCell(id);
      assert.equal(run.cell, id);
      assert.ok(run.turns.length > 0 && run.turns.length <= 3);
      const replay = assess(cell, run.turns);
      // The archive is a record of the R2 compiler. R3 accepts the rounded
      // charging checkpoints and puts the x basis on numeric stat renderings.
      if (id !== 'physics/university' && !(writer === 'pi' && run.slots.some(s => s.at(-1).kind === 'stat'))) assert.deepEqual(normalizeSlots(replay), normalizeSlots(run.slots), id);
      const successful = run.slots.map((s, index) => ({ ...s.at(-1), slot: index + 1 })).filter(s => s.ok);
      assert.equal(new Set(successful.map(s => s.requestedKind)).size, successful.length);
      assert.deepEqual(Object.keys(capture.layout), successful.map(s => `${s.slot}`));
      for (const { proposal, revision, slot } of successful) {
        const result = cell.host.compile(proposal);
        assert.ok(result.ok, id);
        if (!geometryChanged.has(result.kind) && !(result.kind === 'stat' && result.spec.basis)) assert.equal(result.revision, revision);
        assert.match(render(result), /Text alternative|va-alt/);
        assert.deepEqual(Object.keys(capture.layout[slot]), ['390', '1200']);
        await Promise.all([390, 1200].map(w => access(join(path, `screenshots/${slot}-${w}.png`))));
      }
    }
    records.set(id, { run, capture, writerIssue: status?.issue ?? null });
  }
  const actual = scoreMatrix(writer, matrix, records);
  assert.ok(actual.totals.compiledFirstTry > 0);
  if (writer === 'claude') {
    assert.equal(actual.totals.completeCells, matrix.length);
    assert.ok(Object.values(actual.cells).every(cell => cell.kinds.length > 0));
    assert.ok(actual.unusedKinds.includes('network-schematic') && !actual.neverProposedKinds.includes('network-schematic'));
  }
  assert.deepEqual(actual, expected);
});

test('Round 3 scores replay from writer text, self-check and exact judge screenshots', async () => {
  const dir = join(root, 'out', 'claude-r3');
  const { quality, baseline, pending, ...expected } = await readJSON(join(dir, 'scores.json'));
  const alternatives = await readJSON(join(dir, 'judge-alternatives.json'));
  const records = new Map();
  for (const id of matrix) {
    const folder = join(dir, id);
    const run = await optionalJSON(join(folder, 'run.json'));
    const status = await optionalJSON(join(folder, 'writer-status.json'));
    if (!run && !status) continue;
    const capture = await readJSON(join(folder, 'capture.json'));
    const data = { run, writerIssue: status?.issue ?? null, capture, judgments: {} };
    records.set(id, data);
    if (!run) continue;
    const cell = await loadCell(id);
    const replay = { ...run, slots: assess(cell, run.turns, run.format) };
    replaySelfCheck(cell, replay);
    const normalize = ({slots, ...rest}) => ({ ...rest, slots: normalizeSlots(slots) });
    assert.deepEqual(normalize(replay), normalize(run), id);
    for (const [i, slot] of replay.slots.entries()) if (slot.at(-1).ok) {
      const number = i + 1;
      const stored = quality?.cells[id]?.figures.find(f => f.slot === number);
      if (stored?.status !== 'judged') continue;
      data.judgments[number] = await judgeFigure({ cell, end: { ...run.slots[i].at(-1), alt: alternatives[id][number] }, screenshot: join(folder, 'screenshots', `${number}-1200.png`),
        cachePath: join(folder, `judge-claude-${number}.json`), replayCapture: true });
      assert.deepEqual({ slot: number, kind: slot.at(-1).kind, ...data.judgments[number] }, stored);
    }
  }
  assert.deepEqual(scoreMatrix('claude', matrix, records), expected);
  if (quality?.totals.pending === 0) assert.deepEqual(qualityMatrix(matrix, records), quality);
});

test('repairs preserve successes, reject duplicates and are capped at two turns', async () => {
  const cell = await loadCell('arithmetic/primary');
  const base = { version: 1, task: 'answer', caption: 'caption' };
  const bar = { ...base, kind: 'bar', fields: { dataset: 'shares' } };
  const invalid = { ...bar, fields: { dataset: '<svg></svg>' } };
  const alt = { ...base, kind: 'part-whole', fields: { dataset: 'shares', form: 'bar' } };
  const turns = [[bar, invalid], [bar], [alt]].map(result => ({ raw: JSON.stringify(result) }));
  const [one, two] = assess(cell, turns);
  assert.equal(one.length, 1);
  assert.equal(one[0].ok, true);
  assert.equal(two.length, 3);
  assert.equal(two[0].ok, false);
  assert.equal(two[1].diagnostics.at(-1).code, 'duplicate-kind');
  assert.equal(two[2].turn, 2);
});

test('kind coverage counts known requests even when their proposals did not compile', () => {
  const raw = JSON.stringify([{ kind: 'network-schematic' }, { kind: 'unknown-kind' }]);
  const score = scoreCell({ turns: [{ raw }], slots: [] });
  assert.deepEqual(score.proposedKinds, ['network-schematic']);
  assert.deepEqual(score.kinds, []);
});

test('prompt is the task, lesson text, cleared IDs and discovery, not the brief or repository', async () => {
  const cell = await loadCell('biology/secondary');
  const prompt = promptFor(cell);
  assert.ok(prompt.includes(cell.passage));
  assert.ok(prompt.includes('micrograph'));
  assert.ok(!prompt.includes('Wikimedia') && !prompt.includes('sourceUrl') && !prompt.includes('observationConsent'));
  assert.ok(!prompt.includes(root) && !prompt.includes('https://github.com/'));
});

test('offline page mounts keyboard controls for a function trace and a local photo', { skip: process.env.BENCH_BROWSER !== '1' }, async () => {
  const { launchBrowser } = await import('../../scripts/bench/browser.mjs');
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ offline: true, viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
    let remote = 0;
    await context.route(/^https?:/i, route => { remote++; return route.abort(); });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    const open = async id => {
      await page.goto(pathToFileURL(join(root, 'out', 'claude-r2', id, 'index.html')).href);
      await page.waitForSelector('html[data-ready]', { state: 'attached' });
    };
    await open('algebra/secondary');
    const slider = page.locator('[data-slot="2"] input[type="range"]:visible');
    const output = page.locator('[data-slot="2"] output:visible');
    const before = await output.innerText();
    await slider.press('ArrowRight');
    assert.notEqual(await output.innerText(), before);
    await open('biology/secondary');
    const summary = page.locator('[data-slot="2"] .va-visual details > summary').first();
    await summary.press('Enter');
    assert.ok(await summary.evaluate(el => el.parentElement.open));
    assert.equal(remote, 0);
  } finally { await browser.close(); }
});
