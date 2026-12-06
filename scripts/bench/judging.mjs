import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { canonical } from '../../src/explainer/v2/validate.mjs';
import { kinds, modelClear, optionalJSON, writeJSON } from './run.mjs';

export const dimensions = ['answers_question', 'essential_relation_visible', 'correct_and_not_misleading',
  'level_appropriate', 'right_kind_for_job', 'legible_layout'];
export const verdicts = ['strong', 'adequate', 'weak'];
export function parseVerdict(raw) {
  let value;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => ![...dimensions, 'verdict', 'reason', 'better_kind'].includes(key)) ||
      !dimensions.every(key => [0, 1, 2].includes(value[key])) || !verdicts.includes(value.verdict) ||
      typeof value.reason !== 'string' || !value.reason.trim() || value.reason.length > 800 || /[\r\n]|<[!/a-z?][^>]*>/i.test(value.reason) ||
      (Object.hasOwn(value, 'better_kind') && !kinds.has(value.better_kind))) return null;
  return value;
}

export const judgePrompt = (cell, proposal, alt, kind) => `Review this figure independently at the given learner level. Use Read on ./figure.png (1200 CSS px viewport, 2x capture). Grade the visible relation, not the fact that the proposal compiled or that the text alternative says the answer. If you could not see the screenshot, return {"image_unavailable":true} instead of scoring.
Return exactly one JSON object with integer fields ${dimensions.join(', ')} (0 missing/wrong, 1 partly met, 2 well met), verdict (strong|adequate|weak), reason (one sentence citing visible evidence or the missing relation), and optionally better_kind (an exact catalog ID). No code fences or other keys. Weak if the visible answer or essential relation is absent, correctness fails, or layout prevents interpretation; adequate if usable with minor inference or limitations; strong only if the learner can see the correct relation directly, with clear layout and an appropriate form. Evaluate the initial view, not hypothetical interactions. A list of the right values without their asked relationship is weak.

TASK/LEVEL\n${cell.task}\nPASSAGE\n${cell.passage}\nRENDERED KIND\n${kind}\nPROPOSAL\n${JSON.stringify(proposal)}\nTEXT ALTERNATIVE\n${JSON.stringify(alt)}`;

const blindJudgePrompt = cell => `Review the attached figure (1200 CSS px viewport, 2x capture) at the specified learner level. Use the task and source to check correctness. Base your assessment on the visible figure and its labels. Evaluate the initial view. If the attachment is unavailable, return {"image_unavailable":true}.
Return exactly one JSON object with integer fields ${dimensions.join(', ')} (0 missing/wrong, 1 partly met, 2 well met), verdict (strong|adequate|weak), reason (one sentence citing visible evidence or a missing relation), and optionally better_kind (an exact catalog ID). Use a single-line reason and no code fences or other keys. Weak if the visible answer or essential relation is absent, correctness fails, or layout prevents interpretation. Adequate if usable with minor inference or limitations. Strong only if the learner can see the correct relation directly with clear layout and an appropriate form. A list of values without their asked relationship is weak.
Catalog IDs for better_kind: ${[...kinds.keys()].join(', ')}.

TASK/LEVEL
${cell.task}
SOURCE
${cell.passage}`;

export async function judgeFigure({ cell, end, screenshot, cachePath, judge, judgeConfig = null, archived = false, replayCapture = false }) {
  const blind = judgeConfig?.name === 'codex';
  const result = cell.host.compile(end.proposal);
  if (!result.ok || (!archived && !replayCapture && result.revision !== end.revision) || !modelClear(cell, result)) return { status: 'not-cleared-or-stale' };
  if (replayCapture && (judge || (!blind && !end.alt) || end.kind !== result.kind)) return { status: 'not-cleared-or-stale' };
  const png = await readFile(screenshot).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (!png) return { status: 'screenshot-missing' };
  const prompt = blind ? blindJudgePrompt(cell) : judgePrompt(cell, end.proposal, replayCapture ? end.alt : result.alt, result.kind);
  const fingerprint = createHash('sha256').update(canonical([judgeConfig ?? 'claude', 1, prompt])).update(png).digest('hex');
  const old = await optionalJSON(cachePath);
  const cached = old?.fingerprint === fingerprint && parseVerdict(old.raw);
  if (cached) return { status: 'judged', ...cached };
  if (!judge) return { status: 'not-cached' };
  // Give the reviewer a fresh directory and the cleared PNG under a neutral filename.
  const cwd = await mkdtemp(join(tmpdir(), 'visualaid-judge-'));
  try {
    await writeFile(join(cwd, 'figure.png'), png);
    const formatNote = blind ? 'RESPONSE FORMAT:' : 'FORMAT RETRY: The last answer did not match the JSON contract.';
    const contract = `\n\n${formatNote} Omit the optional better_kind unless it is exactly one of these IDs: ${[...kinds.keys()].join(', ')}. Return exactly one JSON object with the six integer scores, verdict, and a single-line reason. No code fences.`;
    const prior = old?.fingerprint === fingerprint ? old : null;
    const earlier = prior ? [...(prior.earlier ?? []), { raw: prior.raw, elapsedMs: prior.elapsedMs }] : [];
    while (earlier.length < 2) {
      const { raw, elapsedMs } = await judge(prompt + (earlier.length ? contract : ''), './figure.png', cwd);
      await writeJSON(cachePath, { format: 1, fingerprint, ...(judgeConfig && { judgeConfig }), raw, elapsedMs, ...(earlier.length && { earlier }) });
      const verdict = parseVerdict(raw);
      if (verdict) return { status: 'judged', ...verdict };
      earlier.push({ raw, elapsedMs });
    }
    return { status: 'invalid-response' };
  } finally { await rm(cwd, { recursive: true, force: true }); }
}

export const aggregate = cell => {
  const scores = { strong: 0, adequate: 0, weak: 0, pending: 0 };
  for (const f of cell.figures) scores[f.status === 'judged' ? f.verdict : 'pending']++;
  return scores;
};
const bucket = () => ({ strong: 0, adequate: 0, weak: 0, pending: 0, passed: 0, evaluated: 0, cells: 0 });
export function qualityMatrix(matrix, records) {
  const totals = bucket(), subjects = {}, levels = {}, kinds = {}, cells = {};
  for (const id of matrix) {
    const data = records.get(id);
    const figures = (data?.run?.slots ?? []).flatMap((history, i) => {
      const end = history.at(-1);
      return end.ok ? [{ slot: i + 1, kind: end.kind, ...(data.judgments?.[i + 1] ?? { status: 'pending' }) }] : [];
    });
    const counts = aggregate({ figures });
    const failed = (data?.run?.slots ?? []).some(slot => !slot.at(-1).ok);
    const decided = !data?.writerIssue && figures.length > 0 && counts.pending === 0;
    const pass = decided ? !failed && counts.weak === 0 && counts.strong > 0 : null;
    cells[id] = { pass, ...counts, figures };
    const [subject, level] = id.split('/');
    for (const summary of [totals, subjects[subject] ??= bucket(), levels[level] ??= bucket()]) {
      summary.cells++;
      summary.passed += Number(pass === true);
      summary.evaluated += Number(pass !== null);
      for (const [key, value] of Object.entries(counts)) summary[key] += value;
    }
    for (const figure of figures) {
      const summary = kinds[figure.kind] ??= { strong: 0, adequate: 0, weak: 0, pending: 0 };
      summary[figure.status === 'judged' ? figure.verdict : 'pending']++;
    }
  }
  return { totals, subjects, levels, kinds, cells };
}

export function calibrationAgainst(review, quality) {
  const weak = new Set([...review.matchAll(/^\| \[[^\]]+\]\(([^)]+)\/screenshots\/(\d+)-1200\.png\)/gm)].map(m => `${m[1]}/${m[2]}`));
  const calibration = { humanListedWeak: weak.size, bothWeak: 0, judgeWeakOnly: 0, humanWeakOnly: 0, neitherWeak: 0 };
  for (const [id, cell] of Object.entries(quality.cells)) for (const f of cell.figures) {
    if (f.status !== 'judged') continue;
    const human = weak.has(`${id}/${f.slot}`), judge = f.verdict === 'weak';
    calibration[human ? judge ? 'bothWeak' : 'humanWeakOnly' : judge ? 'judgeWeakOnly' : 'neitherWeak']++;
  }
  const { bothWeak, judgeWeakOnly, humanWeakOnly, neitherWeak } = calibration;
  const compared = bothWeak + judgeWeakOnly + humanWeakOnly + neitherWeak;
  return { ...calibration, compared, agreement: compared ? (bothWeak + neitherWeak) / compared : null };
}
