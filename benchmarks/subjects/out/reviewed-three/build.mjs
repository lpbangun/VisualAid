import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { assess, loadCell, optionalJSON, readJSON, writeJSON } from '../../../../scripts/bench/run.mjs';
import { launchBrowser, capture } from '../../../../scripts/bench/browser.mjs';
import { cellPage } from '../../../../scripts/bench/pages.mjs';
import { createJudge, codexDefaults } from '../../../../scripts/bench/writers.mjs';
import { escape } from '../../../../src/catalog/drawing.mjs';
import { judgeFigure } from '../../../../scripts/bench/judging.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const lessons = ['arithmetic/university', 'computer-science/primary', 'geometry/university'];
const { values } = parseArgs({ options: { judge: { type: 'boolean' }, only: { type: 'string' } } });
if (values.only && !lessons.includes(values.only)) throw new Error('Unknown lesson');
const judgeConfig = { name: 'codex', ...codexDefaults };
const judge = values.judge ? createJudge(judgeConfig) : null;
const summary = [];
const browser = await launchBrowser();
try {
  for (const id of values.only ? [values.only] : lessons) {
    const dir = join(base, id);
    const briefPath = join(dir, 'brief.json');
    const cell = await loadCell(id, await optionalJSON(briefPath) ? { briefPath } : {});
    const entry = await readJSON(join(dir, 'figure.json'));
    const slots = assess(cell, [{ raw: JSON.stringify({ figures: [entry] }) }], 5);
    const end = slots[0].at(-1);
    if (!end.ok) throw new Error(id + ' ' + JSON.stringify(end.diagnostics));
    await writeFile(join(dir, 'index.html'), cellPage(cell, { slots }));
    const captureInfo = await capture(browser, dir, [1]);
    await writeJSON(join(dir, 'capture.json'), captureInfo);
    if (captureInfo.diagnostics.length) throw new Error(captureInfo.diagnostics.join(', '));
    const review = await judgeFigure({ cell, end, judgeConfig, judge,
      screenshot: join(dir, 'screenshots', '1-1200.png'), cachePath: join(dir, 'judge-codex-1.json') });
    summary.push({ id, title: cell.brief.title, result: review.verdict ?? review.status, reason: review.reason ?? '' });
    console.log(id, end.kind, review.status, review.verdict ?? '', review.reason ?? '');
    if (values.judge && review.status !== 'judged') process.exitCode = 1;
  }
} finally {
  await browser.close();
}

if (!values.only) {
  const lessonsHTML = summary.map(({id, title, result, reason}) =>
    `<section><h2><a href="${id}/index.html">${escape(title)}</a></h2><p>${escape(id)} · <strong>${escape(result)}</strong></p>
<p>${escape(reason)}</p><p><a href="${id}/screenshots/1-1200.png">Desktop capture</a> · <a href="${id}/screenshots/1-390.png">Mobile capture</a> · <a href="${id}/figure.json">Figure proposal</a></p></section>`
  ).join('\n');
  await writeFile(join(base, 'index.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Three revised lessons</title><style>body{max-width:48rem;margin:3rem auto;padding:0 1.2rem;color:#19242c;font:1rem/1.55 system-ui,sans-serif}h1,h2{font-family:Georgia,serif}h2{margin-bottom:0}h2+p{margin-top:.2rem}section{border-top:1px solid #cad0d5;margin-top:1.5rem}a{color:#164e76}</style>
<main><h1>Three revised lessons</h1><p>We revised these figures after the original benchmark review using evidence from the same lessons. A fresh Sol High session graded each desktop figure with the learner task, source passage and rubric. Mobile captures are provided for inspection.</p>
${lessonsHTML}<p><a href="../sol-backup-three/report.md">Original unattended benchmark</a></p></main></html>\n`);
}
