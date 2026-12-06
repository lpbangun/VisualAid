#!/usr/bin/env node
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { root, author, assertWriterConfig, assess, replaySelfCheck, listCells, loadCell, optionalJSON, promptFor, writeJSON } from './bench/run.mjs';
import { codexDefaults, createJudge, createWriter, judgeEfforts, judgeNames, openCodeGoDefaults, writerNames } from './bench/writers.mjs';
import { judgeFigure, qualityMatrix, calibrationAgainst } from './bench/judging.mjs';
import { cellPage, indexPage } from './bench/pages.mjs';
import { capture, launchBrowser, widths } from './bench/browser.mjs';
import { report, scoreMatrix } from './bench/scoring.mjs';

async function main() {
  const { values: args } = parseArgs({ options: { writer: { type: 'string' }, only: { type: 'string', multiple: true },
    judge: { type: 'string' }, calibrate: { type: 'boolean' }, concurrency: { type: 'string', default: '2' },
    out: { type: 'string' }, briefs: { type: 'string' }, 'judge-model': { type: 'string' }, 'judge-effort': { type: 'string' },
    'writer-model': { type: 'string' }, 'writer-effort': { type: 'string' },
    offline: { type: 'boolean', default: false }, help: { type: 'boolean' } } });
  if (args.help) {
    console.log('Usage: node scripts/catalog-bench.mjs --writer claude|pi|codex|opencode-go [--writer-model NAME] [--writer-effort LEVEL] [--judge claude|codex] [--judge-model NAME] [--judge-effort LEVEL] [--out PATH] [--briefs DIR] [--calibrate] [--only subject/level …] [--concurrency N] [--offline]');
    return;
  }
  const matrix = await listCells();
  const selected = [...new Set(args.only ?? matrix)];
  const concurrency = Number(args.concurrency);
  const { 'judge-model': judgeModel, 'judge-effort': judgeEffort, 'writer-model': writerModel, 'writer-effort': writerEffort } = args;
  const writerDefaults = args.writer === 'codex' ? codexDefaults : args.writer === 'opencode-go' ? openCodeGoDefaults : null;
  if (!writerNames.includes(args.writer) || selected.some(id => !matrix.includes(id)) ||
      (args.judge !== undefined && !judgeNames.includes(args.judge)) || (args.calibrate && (args.judge !== 'claude' || args.writer !== 'claude')) ||
      (args.briefs !== undefined && (!args.briefs.trim() || !args.out || args.calibrate)) ||
      (args.out !== undefined && !args.out.trim()) || ((judgeModel !== undefined || judgeEffort !== undefined) && !args.judge) ||
      ((writerModel !== undefined || writerEffort !== undefined) && !writerDefaults) ||
      (judgeModel !== undefined && !judgeModel.trim()) || (writerModel !== undefined && !writerModel.trim()) ||
      (judgeEffort !== undefined && !judgeEfforts.includes(judgeEffort)) ||
      (writerEffort !== undefined && !judgeEfforts.includes(writerEffort)) ||
      (writerModel !== undefined && args.writer === 'opencode-go' && !/^opencode-go\/[^/]+$/.test(writerModel)) ||
      !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 12) throw new Error('Invalid benchmark options. Use --help.');
  const loadInput = args.briefs ? id => loadCell(id, { briefPath: join(resolve(args.briefs), id, 'brief.json') }) : loadCell;
  const writerConfig = writerDefaults && { name: args.writer, model: writerModel ?? writerDefaults.model, effort: writerEffort ?? writerDefaults.effort };
  const judgeConfig = args.judge === 'codex' ? { name: args.judge, model: judgeModel ?? codexDefaults.model, effort: judgeEffort ?? codexDefaults.effort } : null;
  const writer = args.offline ? null : createWriter(args.writer, writerConfig ?? {});
  const judge = args.judge && !args.offline ? createJudge(judgeConfig ?? { name: args.judge, model: judgeModel, effort: judgeEffort }) : null;
  const out = args.out === undefined ? join(root, 'out', args.writer === 'pi' ? 'pi-r3' : args.writer) : resolve(args.out);
  await mkdir(out, { recursive: true });
  const readWriterRecords = id => Promise.all(['run.json', 'writer-status.json'].map(path => optionalJSON(join(out, id, path))));
  // Check existing records before routing any new requests into the directory.
  for (const id of matrix) {
    const [run, status] = await readWriterRecords(id);
    for (const record of [run, status]) assertWriterConfig(record, writerConfig);
    if (args.briefs && (run || selected.includes(id))) {
      const cell = await loadInput(id);
      if (run && createHash('sha256').update(promptFor(cell, null, run.format ?? 1)).digest('hex') !== run.fingerprint)
        throw new Error(`Recorded inputs differ from the supplied brief for ${id}.`);
    }
  }
  // Acquire the writer records first. Completed cells skip the paid runtime
  // even if a previous render/capture was interrupted.
  let exit = 0;
  const quotaErrors = new Map();
  const writerSubscription = args.writer === 'pi' ? 'codex' : args.writer;
  const judgeSubscription = args.judge;
  const guard = (subscription, fn) => fn && (async (...params) => {
    if (quotaErrors.has(subscription)) throw quotaErrors.get(subscription);
    try { return await fn(...params); }
    catch (error) {
      if (error.code === 'writer-rate-limited') quotaErrors.set(subscription, error);
      throw error;
    }
  });
  const guardedWriter = guard(writerSubscription, writer), guardedJudge = guard(judgeSubscription, judge);
  async function pool(items, work) {
    const queue = items.slice();
    await Promise.all(Array.from({ length: Math.min(queue.length, concurrency) }, async () => {
      for (let item; (item = queue.shift());) await work(item);
    }));
  }
  if (guardedWriter) await pool(selected, async id => {
      if (quotaErrors.has(writerSubscription)) return;
      const dir = join(out, id);
      const cell = await loadInput(id);
      let issue = null;
      try { await author(cell, guardedWriter, dir, writerConfig); }
      catch (error) {
        const code = ['writer-rate-limited', 'writer-timeout'].includes(error.code) ? error.code : 'writer-or-checkpoint-error';
        issue = { code, message: error.message };
        console.error(`${id}: ${issue.message}`);
        exit = 1;
      }
      await writeJSON(join(dir, 'writer-status.json'), { ...(writerConfig && { writerConfig }), issue });
  });

  // Offline judging replays the captured run, not a new render. A renderer
  // change invalidates any claim that cached verdicts describe its new pixels.
  const replayJudgments = args.offline && !!args.judge;
  const originalAlternatives = replayJudgments ? await optionalJSON(join(out, 'judge-alternatives.json')) : null;
  const records = new Map();
  let browser;
  try {
    for (const id of matrix) {
      const dir = join(out, id);
      const [run, status] = await readWriterRecords(id);
      if (!run && !status) continue;
      const cell = await loadInput(id);
      const originalSlots = run?.slots;
      if (run) {
        run.slots = assess(cell, run.turns, run.format);
        replaySelfCheck(cell, run);
      }
      const writerIssue = status?.issue ?? null;
      if (writerIssue || run?.slots.some(s => !s.at(-1).ok)) exit = 1;
      const data = { run, originalSlots, writerIssue, capture: await optionalJSON(join(dir, 'capture.json')) };
      records.set(id, data);
      if (!selected.includes(id) || replayJudgments) continue;
      const html = cellPage(cell, run ?? { slots: [] }, writerIssue);
      const signature = createHash('sha256').update(html).digest('hex');
      const slotIds = (run?.slots ?? []).flatMap((s, idx) => s.at(-1).ok ? [idx + 1] : []);
      const filesExist = paths => Promise.all(paths.map(p => access(join(dir, p)).then(() => true, () => false))).then(xs => xs.every(Boolean));
      if (data.capture?.signature === signature && await filesExist(['index.html', ...slotIds.flatMap(i => widths.map(w => `screenshots/${i}-${w}.png`))])) continue;
      await writeFile(join(dir, 'index.html'), html);
      if (slotIds.length && !browser) browser = await launchBrowser();
      const judgeAlternatives = Object.fromEntries(slotIds.map(slot => [slot, cell.host.compile(run.slots[slot - 1].at(-1).proposal).alt]));
      data.capture = { signature, judgeAlternatives, ...await capture(browser, dir, slotIds) };
      await writeJSON(join(dir, 'capture.json'), data.capture);
      console.log(`${id}: ${slotIds.length} rendered; ${run?.turns.length ?? 0} writer turns`);
    }
  } finally { await browser?.close(); }
  async function judgeRecords(dataset, screenshotRoot, cacheRoot, { archived = false, replayCapture = false } = {}) {
    const work = [];
    for (const [id, data] of dataset) {
      const cell = await loadInput(id);
      data.judgments = {};
      for (const [i, slot] of (data.run?.slots ?? []).entries()) {
        const end = slot.at(-1);
        if (end.ok) work.push({ id, slot: i + 1, cell, end, data });
      }
    }
    await pool(work, async ({ id, slot, cell, end, data }) => {
      const dir = join(cacheRoot, id);
      const live = selected.includes(id) && !quotaErrors.has(judgeSubscription) ? guardedJudge : null;
      if (live) await mkdir(dir, { recursive: true });
      try {
        const original = data.originalSlots?.[slot - 1]?.at(-1);
        const sameProposal = original?.ok && isDeepStrictEqual(original.proposal, end.proposal);
        const alt = data.capture?.judgeAlternatives?.[slot] ?? originalAlternatives?.[id]?.[slot];
        // A targeted refresh must not grade an unselected cell's old PNG
        // against a new alternative. Replay its original sealed reading.
        const replay = replayCapture || (!archived && !selected.includes(id));
        data.judgments[slot] = replay && !sameProposal ? { status: 'not-cleared-or-stale' } :
          await judgeFigure({ cell, end: replay ? { ...original, alt } : end, screenshot: join(screenshotRoot, id, 'screenshots', `${slot}-1200.png`),
            cachePath: join(dir, `judge-${args.judge}-${slot}.json`), judge: live, judgeConfig, archived, replayCapture: replay });
      } catch (error) {
        const status = error.code === 'writer-rate-limited' ? 'quota-blocked'
          : error.code === 'writer-timeout' ? error.code : 'judge-error';
        data.judgments[slot] = { status, message: error.message };
        console.error(`${id} proposal ${slot}: ${error.message}`);
      }
      if (selected.includes(id) && data.judgments[slot].status !== 'judged') exit = 1;
    });
    return qualityMatrix(matrix, dataset);
  }
  const scores = scoreMatrix(args.writer, matrix, records);
  if (writerConfig) scores.writerConfig = writerConfig;
  if (judgeConfig) scores.judgeConfig = judgeConfig;
  if (args.judge) scores.quality = await judgeRecords(records, out, out, { replayCapture: replayJudgments });
  const readReview = dir => readFile(join(dir, 'review.md'), 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error; return ''; });
  const review = await readReview(out);
  let baselineReview = '';
  // A separate targeted run is not a new round of the full matrix.
  const compareRounds = !args.briefs && (args.out === undefined || selected.length === matrix.length);
  if (args.writer === 'claude' && (!args.judge || args.judge === 'claude') && (compareRounds || args.calibrate)) {
    const baseline = join(root, 'out', 'claude-r2');
    const previous = await optionalJSON(join(baseline, 'scores.json'));
    baselineReview = await readReview(baseline);
    if (previous) scores.baseline = { totals: previous.totals, kinds: previous.cells && [...new Set(Object.values(previous.cells).flatMap(c => c.kinds))].sort() };
    if (compareRounds) {
      const round3 = await optionalJSON(join(root, 'out', 'claude-r3', 'scores.json'));
      if (round3) scores.round3 = { totals:round3.totals, kinds:[...new Set(Object.values(round3.cells).flatMap(c=>c.kinds))].sort(),
        quality:{totals:round3.quality.totals,subjects:round3.quality.subjects,levels:round3.quality.levels} };
      const round4 = await optionalJSON(join(root, 'out', 'claude-r4', 'scores.json'));
      if (round4) scores.round4 = { totals:round4.totals, kinds:[...new Set(Object.values(round4.cells).flatMap(c=>c.kinds))].sort(),
        relationUsage:round4.relationUsage, quality:{totals:round4.quality.totals,subjects:round4.quality.subjects,levels:round4.quality.levels} };
    }
    if (args.calibrate) {
      const archived = new Map();
      for (const id of matrix) {
        const run = await optionalJSON(join(baseline, id, 'run.json'));
        if (run) archived.set(id, { run });
      }
      scores.baseline.quality = await judgeRecords(archived, baseline, join(out, 'calibration-r2'), { archived: true });
      scores.baseline.calibration = calibrationAgainst(baselineReview, scores.baseline.quality);
    }
  }
  if (quotaErrors.size) exit = 1;
  const writerPending = selected.filter(id => !records.get(id)?.run || records.get(id)?.writerIssue);
  const judgePending = scores.quality ? selected.filter(id => scores.quality.cells[id].pass === null) : [];
  const calibrationPending = scores.baseline?.quality ? selected.filter(id => scores.baseline.quality.cells[id].pass === null) : [];
  scores.pending = { writer: writerPending, judge: judgePending, calibration: calibrationPending };
  if (replayJudgments) {
    console.log(`Replayed ${scores.quality.totals.strong + scores.quality.totals.adequate + scores.quality.totals.weak} cached judgments against the original screenshots; ${scores.quality.totals.pending} pending.`);
    for (const [id, { run }] of records) if (selected.includes(id) && run?.slots.some(slot => !slot.at(-1).ok)) console.log(`${id}: an archived writer proposal still fails compilation.`);
  } else {
    await writeJSON(join(out, 'scores.json'), scores);
    await writeFile(join(out, 'report.md'), report(scores, records, review));
    await writeFile(join(out, 'index.html'), indexPage(args.writer, scores));
  }
  if (writerPending.length) console.log(`Writer still pending: ${writerPending.join(', ')}`);
  if (judgePending.length) console.log(`Quality not determined: ${judgePending.join(', ')}`);
  console.log(`${args.writer}: ${scores.totals.completeCells}/${matrix.length} complete, ${scores.totals.writerBlockedCells} blocked, ${scores.totals.screenshots} screenshots.`);
  process.exitCode = exit;
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
