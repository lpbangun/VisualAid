#!/usr/bin/env node
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { root, author, assess, listCells, loadCell, optionalJSON, writeJSON } from './bench/run.mjs';
import { createWriter, writerNames } from './bench/writers.mjs';
import { cellPage, indexPage } from './bench/pages.mjs';
import { capture, launchBrowser, widths } from './bench/browser.mjs';
import { report, scoreMatrix } from './bench/scoring.mjs';

async function main() {
  const { values: args } = parseArgs({ options: { writer: { type: 'string' }, only: { type: 'string', multiple: true },
    concurrency: { type: 'string', default: '2' }, offline: { type: 'boolean', default: false }, help: { type: 'boolean' } } });
  if (args.help) {
    console.log('Usage: node scripts/catalog-bench.mjs --writer claude|pi [--only subject/level …] [--concurrency N] [--offline]');
    return;
  }
  const matrix = await listCells();
  const selected = [...new Set(args.only ?? matrix)];
  const concurrency = Number(args.concurrency);
  if (!writerNames.includes(args.writer) || selected.some(id => !matrix.includes(id)) ||
      !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 12) throw new Error('Invalid --writer, --only or --concurrency. Use --help.');
  const writer = args.offline ? null : createWriter(args.writer);
  const out = join(root, 'out', args.writer);
  await mkdir(out, { recursive: true });
  // Acquire the writer records first. Completed cells skip the paid runtime
  // even if a previous render/capture was interrupted.
  let exit = 0;
  let quotaError;
  const guardedWriter = writer && (async prompt => {
    if (quotaError) throw quotaError;
    try { return await writer(prompt); }
    catch (error) {
      if (error.code === 'writer-rate-limited') quotaError = error;
      throw error;
    }
  });
  const queue = selected.slice();
  await Promise.all(Array.from({ length: Math.min(queue.length, concurrency) }, async () => {
    for (let id; !quotaError && (id = queue.shift());) {
      if (!guardedWriter) continue;
      const dir = join(out, id);
      const cell = await loadCell(id);
      let issue = null;
      try { await author(cell, guardedWriter, dir); }
      catch (error) {
        issue = { code: error.code === 'writer-rate-limited' ? error.code : 'writer-or-checkpoint-error', message: error.message };
        console.error(`${id}: ${issue.message}`);
        exit = 1;
      }
      await writeJSON(join(dir, 'writer-status.json'), { issue });
    }
  }));

  const records = new Map();
  let browser;
  try {
    for (const id of matrix) {
      const dir = join(out, id);
      const [run, status] = await Promise.all([optionalJSON(join(dir, 'run.json')), optionalJSON(join(dir, 'writer-status.json'))]);
      if (!run && !status) continue;
      const cell = await loadCell(id);
      if (run) run.slots = assess(cell, run.turns);
      const writerIssue = status?.issue ?? null;
      if (writerIssue || run?.slots.some(s => !s.at(-1).ok)) exit = 1;
      const data = { run, writerIssue, capture: await optionalJSON(join(dir, 'capture.json')) };
      records.set(id, data);
      if (!selected.includes(id)) continue;
      const html = cellPage(cell, run ?? { slots: [] }, writerIssue);
      const signature = createHash('sha256').update(html).digest('hex');
      const slotIds = (run?.slots ?? []).flatMap((s, idx) => s.at(-1).ok ? [idx + 1] : []);
      const filesExist = paths => Promise.all(paths.map(p => access(join(dir, p)).then(() => true, () => false))).then(xs => xs.every(Boolean));
      if (data.capture?.signature === signature && await filesExist(['index.html', ...slotIds.flatMap(i => widths.map(w => `screenshots/${i}-${w}.png`))])) continue;
      await writeFile(join(dir, 'index.html'), html);
      if (slotIds.length && !browser) browser = await launchBrowser();
      data.capture = { signature, ...await capture(browser, dir, slotIds) };
      await writeJSON(join(dir, 'capture.json'), data.capture);
      console.log(`${id}: ${slotIds.length} rendered; ${run?.turns.length ?? 0} writer turns`);
    }
  } finally { await browser?.close(); }
  const scores = scoreMatrix(args.writer, matrix, records);
  await writeJSON(join(out, 'scores.json'), scores);
  const review = await readFile(join(out, 'review.md'), 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error; return ''; });
  await writeFile(join(out, 'report.md'), report(scores, records, review));
  await writeFile(join(out, 'index.html'), indexPage(args.writer, scores));
  console.log(`${args.writer}: ${scores.totals.completeCells}/${matrix.length} complete, ${scores.totals.writerBlockedCells} blocked, ${scores.totals.screenshots} screenshots.`);
  process.exitCode = exit;
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
