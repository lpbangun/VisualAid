import { catalog } from '../../src/catalog/index.mjs';
import { parseResponse } from './writers.mjs';
import { kinds, proposalsFrom } from './run.mjs';

// Count actual requests, even if a proposal failed binding, was replaced in
// repair, or was in an array that failed the response-count check.
function proposedKinds(run) {
  const proposed = new Set();
  for (const [i, { raw }] of (run?.turns ?? []).entries()) {
    const candidates = proposalsFrom(raw, run.format >= 5 || (i === 0 && run.format >= 2), run.format);
    if (!Array.isArray(candidates)) continue;
    for (const candidate of candidates) if (kinds.has(candidate?.kind)) proposed.add(candidate.kind);
  }
  if (run?.selfCheck) {
    const checks = parseResponse(run.selfCheck.raw);
    for (const check of Array.isArray(checks) ? checks : []) if (check?.action === 'revise' && kinds.has(check.proposal?.kind)) proposed.add(check.proposal.kind);
  }
  return [...proposed].sort();
}

export function scoreCell(run, capture, writerIssue = null) {
  const score = { attempted: 0, submissions: 0, writerTurns: run?.turns.length ?? 0, compiledFirstTry: 0,
    compiledAfterRepair: 0, fellBack: 0, failed: 0, proposedKinds: proposedKinds(run), requestedKinds: [], kinds: [], families: [], writerIssue,
    layout: capture?.layout ?? {}, browserDiagnostics: capture?.diagnostics ?? [] };
  for (const history of run?.slots ?? []) {
    const end = history.at(-1);
    score.attempted++;
    score.submissions += history.filter(a => a.proposal !== null).length;
    if (!end.ok) { score.failed++; continue; }
    if (history[0].ok) score.compiledFirstTry++;
    else score.compiledAfterRepair++;
    if (end.kind !== end.requestedKind) score.fellBack++;
    score.requestedKinds.push(end.requestedKind);
    score.kinds.push(end.kind);
    score.families.push(kinds.get(end.kind)?.family ?? 'words');
  }
  score.families = [...new Set(score.families)].sort();
  return score;
}

export function scoreMatrix(writer, matrix, records) {
  const cells = {}, familyCoverage = Object.fromEntries([...new Set(matrix.map(id => id.split('/')[0]))].map(id => [id, []]));
  const totals = { cells: 0, completeCells: 0, matrixCells: matrix.length, writerBlockedCells: 0, attempted: 0, submissions: 0,
    compiledFirstTry: 0, compiledAfterRepair: 0, fellBack: 0, failed: 0, screenshots: 0, layoutFlags: 0 };
  const used = new Set(), proposed = new Set();
  const selfCheck = { turns: 0, confirmed: 0, revised: 0, rejected: 0, unchanged: 0, 'invalid-response': 0, pending: 0 };
  let plannedProtocol = false, relationProtocol = false;
  const relationUsage = {};
  for (const id of matrix) {
    const data = records.get(id);
    if (!data) continue;
    const score = cells[id] = scoreCell(data.run, data.capture, data.writerIssue);
    totals.cells++;
    if (data.run?.format >= 2) {
      plannedProtocol = true;
      selfCheck.turns += Number(!!data.run.selfCheck);
      selfCheck.pending += data.run.slots.filter(slot => slot.at(-1).ok).length - (data.run.checks?.length ?? 0);
      for (const check of data.run.checks ?? []) selfCheck[check.status]++;
      score.selfCheck = data.run.checks ?? [];
    }
    if (data.run?.format >= 3) {
      relationProtocol = true;
      for (const history of data.run.slots) {
        const end = history.at(-1);
        if (!end.ok) continue;
        for (const mark of end.proposal.fields.relations ?? []) if (mark && typeof mark==='object' && typeof mark.type==='string')
          relationUsage[mark.type] = (relationUsage[mark.type] ?? 0) + 1;
      }
    }
    if (score.writerIssue) totals.writerBlockedCells++;
    else if (data.run) totals.completeCells++;
    for (const key of ['attempted', 'submissions', 'compiledFirstTry', 'compiledAfterRepair', 'fellBack', 'failed']) totals[key] += score[key];
    for (const sizes of Object.values(score.layout)) for (const measure of Object.values(sizes)) {
      totals.screenshots++;
      if (hasLayoutFlag(measure)) totals.layoutFlags++;
    }
    score.kinds.forEach(k => used.add(k));
    score.proposedKinds.forEach(k => proposed.add(k));
    const subject = id.split('/')[0];
    familyCoverage[subject] = [...new Set([...familyCoverage[subject], ...score.families])].sort();
  }
  totals.compileRate = totals.attempted ? (totals.compiledFirstTry + totals.compiledAfterRepair) / totals.attempted : null;
  const unusedFamiliesBySubject = Object.fromEntries(Object.entries(familyCoverage).map(([subject, families]) =>
    [subject, catalog.families.map(f => f.id).filter(id => !families.includes(id))]));
  return { format: plannedProtocol ? 3 : 2, writer, totals, cells, familyCoverage, unusedFamiliesBySubject, ...(plannedProtocol && { selfCheck }),
    ...(relationProtocol && {relationUsage}), neverProposedKinds: [...kinds.keys()].filter(k => !proposed.has(k)),
    unusedKinds: [...kinds.keys()].filter(k => !used.has(k)) };
}
const hasLayoutFlag = m => m.empty || m.belowFontFloor || m.overlaps.length || m.clips.length || m.invalidImages.length;
const md = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('|', '\\|').replaceAll('\n', ' ');

export function report(scores, records, review) {
  const { totals: t, cells } = scores;
  const rows = Object.entries(cells).map(([id, s]) => `| [${id}](${id}/index.html) | ${s.attempted} | ${s.compiledFirstTry} | ${s.compiledAfterRepair} | ${s.fellBack} | ${s.failed} | ${s.kinds.join(', ') || '—'} | ${s.families.join(', ') || '—'} |`);
  const failures = [], viewFlags = [];
  for (const [id, s] of Object.entries(cells)) {
    if (s.writerIssue) failures.push(`- **${id}**: ${md(s.writerIssue.code)} — ${md(s.writerIssue.message)}`);
    for (const [i, slot] of (records.get(id).run?.slots ?? []).entries()) {
      const last = slot.at(-1);
      if (!last.ok) failures.push(`- **${id}, proposal ${i + 1}**: ${last.diagnostics.map(d => `${md(d.code)} ${md(d.path || '(root)')} — ${md(d.message)}`).join('; ')}`);
    }
    for (const message of s.browserDiagnostics) viewFlags.push(`- **${id}**: ${md(message)}`);
    for (const [slot, byWidth] of Object.entries(s.layout)) for (const [width, m] of Object.entries(byWidth)) {
      if (!hasLayoutFlag(m)) continue;
      const flags = [m.empty && 'empty figure', m.belowFontFloor && `${m.minFontPx}px minimum text`,
        m.overlaps.length && `${m.overlaps.length} overlapping text pair(s)`, m.clips.length && `${m.clips.length} clipped bounds`,
        m.invalidImages.length && `${m.invalidImages.length} undecoded image(s)`].filter(Boolean);
      viewFlags.push(`- [${id} · proposal ${slot} · ${width}px](${id}/screenshots/${slot}-${width}.png): ${flags.join('; ')}.`);
    }
  }
  const familyRows = Object.entries(scores.familyCoverage).map(([subject, families]) => {
    const count = Object.keys(cells).filter(id => id.startsWith(subject + '/') && !cells[id].writerIssue).length;
    return `| ${subject} | ${count}/3 | ${families.join(', ') || '—'} | ${scores.unusedFamiliesBySubject[subject].join(', ') || '—'} |`;
  });
  return `# Subject × level benchmark: ${scores.writer}${scores.writerConfig ? ` (${md(scores.writerConfig.model)}, ${md(scores.writerConfig.effort)} effort)` : ''}

${t.completeCells}/${t.matrixCells} cells completed; ${t.writerBlockedCells} writer-blocked. ${t.attempted} scored slots (${t.submissions} JSON submissions, including repairs). ${t.compileRate === null ? 'No compile rate' : `${(100 * t.compileRate).toFixed(1)}% compiled`} **among scored slots**; blocked cells without proposals are not in that denominator. Fallbacks are a subset of successfully compiled slots.

| Cell | Slots | First try | After repair | Fallback | Failed | Rendered kinds | Families |
|---|---:|---:|---:|---:|---:|---|---|
${rows.join('\n')}

## Failures and blockers

${failures.join('\n') || 'No compile failures or writer blockers in the recorded run.'}

## Layout

${t.screenshots} figure screenshots; ${t.layoutFlags} have box or size findings. Initial states only, at 1200px and 390px with device scale 2. The font floor is 12 CSS px, including SVG viewBox scaling. Text overlaps use a 1px tolerance. Bounds include SVG geometry, text, and raster/CSS bar boxes, not stroke paint, occlusion, arbitrary clip paths, or interactive states beyond the initial one. Disclosures are measured as rendered (typically closed); a box intersection is not necessarily an ink collision. See scores for exact pair and clip details.

${viewFlags.join('\n') || 'No measured findings.'}

## Family coverage by subject

Coverage is based on rendered kinds, not failed or replaced requests. Missing families are gaps in this run, not proof that a subject cannot use those families.

| Subject | Writer completed | Families used | Families never used |
|---|---:|---|---|
${familyRows.join('\n')}

## Kind coverage

**Never proposed (${scores.neverProposedKinds.length}):** ${scores.neverProposedKinds.join(', ') || 'none'}. This counts named catalog kinds in parseable proposal arrays from any turn, including failed or replaced requests. Unknown names and non-array responses do not count.

**Never rendered (${scores.unusedKinds.length}):** ${scores.unusedKinds.join(', ') || 'none'}. Some kinds cannot be used with the declared capabilities or evidence in this matrix.

${qualityReport(scores)}

${review?.trim() || '## Poor answers that compiled\n\nNo manual review recorded. A successful compile is not evidence that the visual answers the question.'}
`;
}

const pct = (n, d) => d ? `${(100 * n / d).toFixed(1)}%` : '—';
const verdictCounts = s => `${s.strong} | ${s.adequate} | ${s.weak} | ${s.pending}`;
function qualityReport(scores) {
  const { quality: q, baseline: b, totals: t, selfCheck: sc, pending, round3, round4, relationUsage } = scores;
  const before = round4 ?? round3 ?? b, previousRound = round4 ? 4 : round3 ? 3 : 2, currentRound = previousRound + 1;
  const sections = [];
  if (sc) sections.push(`## Writer self-check\n\n${t.compiledFirstTry} compiled on first try; ${t.compiledAfterRepair} compiled after compiler repair. ${sc.turns} self-check turns: ${sc.confirmed} confirmed, ${sc.revised} revised and recompiled, ${sc.rejected} revisions rejected (original kept), ${sc.unchanged} unchanged revisions, ${sc['invalid-response']} invalid responses, ${sc.pending} pending. Self-check does not turn a failed compile into a success.`);
  if (relationUsage) sections.push(`## Relation marks used\n\n${Object.entries(relationUsage).sort(([a],[b])=>a.localeCompare(b)).map(([type,count])=>`\`${type}\`: ${count}`).join(' · ') || 'None'}. Counts use final compiled proposals.`);
  if (round4?.relationUsage) sections.push(`Round 4 used: ${Object.entries(round4.relationUsage).sort(([a],[b])=>a.localeCompare(b)).map(([type,count])=>`\`${type}\`: ${count}`).join(' · ')}.`);
  if (before) {
    const summary = (t, qt, kinds) => `${pct(t.compiledFirstTry + t.compiledAfterRepair,t.attempted)} (${t.compiledFirstTry + t.compiledAfterRepair}/${t.attempted}) | ${qt ? `${qt.strong} / ${qt.adequate} / ${qt.weak} (${qt.pending} pending)` : '—'} | ${qt ? `${qt.passed}/${qt.cells} (${qt.evaluated} decided)` : '—'} | ${kinds.length}`;
    const used = [...new Set(Object.values(scores.cells).flatMap(c => c.kinds))].sort();
    sections.push(`## Before and after\n\n| Run | Compiled | Strong / adequate / weak (judge) | Passed cells | Kinds rendered |\n|---|---|---|---|---|\n| [Round ${previousRound}](../claude-r${previousRound}/report.md) | ${summary(before.totals, before.quality?.totals, before.kinds)} |\n| Round ${currentRound} | ${summary(t, q?.totals, used)} |\n\n**Round ${previousRound} kinds:** ${before.kinds.join(', ')}.\n\n**Round ${currentRound} kinds:** ${used.join(', ') || 'none yet'}.`);
  }
  if (q) {
    const cellRows = Object.entries(q.cells).map(([id, s]) => `| ${id} | ${verdictCounts(s)} | ${s.pass === null ? 'Pending' : s.pass ? 'Pass' : 'Fail'} |`);
    const ratesBy = (key, heading) => Object.entries(q[key]).map(([id, s]) => {
      const earlier = before?.quality?.[key][id];
      const comparison = before ? ` ${earlier ? `${earlier.passed}/${earlier.cells} (${pct(earlier.passed,earlier.cells)}; ${earlier.evaluated} decided)` : '—'} |` : '';
      return `| ${heading} | ${id} | ${verdictCounts(s)} | ${s.passed}/${s.cells} (${pct(s.passed,s.cells)}; ${s.evaluated} decided) |${comparison}`;
    });
    const reasons = Object.entries(q.cells).flatMap(([id,s]) => s.figures.map(f => f.status === 'judged' ?
      `- [${id} · ${f.slot}](${id}/screenshots/${f.slot}-1200.png) (${f.kind}): **${f.verdict}** — ${md(f.reason)}${f.better_kind ? ` Better kind: \`${f.better_kind}\`.` : ''}` :
      `- ${id} · ${f.slot} (${f.kind}): ${md(f.status)}${f.message ? ` — ${md(f.message)}` : ''}`));
    const judge = scores.judgeConfig ? `Codex (${md(scores.judgeConfig.model)}, ${md(scores.judgeConfig.effort)} effort)` : 'Claude';
    const passes = before ? `R${currentRound} passes | R${previousRound} passes` : 'Passes';
    sections.push(`## ${judge} figure judgments\n\nA cell passes only if every slot compiles, every figure is at least adequate and at least one is strong. Pending cells do not count as passes; the rates use all matrix cells in the group. Judgments are for the initial wide picture, not mobile or all interactive states. Dimension scores are in \`scores.json\`.\n\n| Cell | Strong | Adequate | Weak | Ungraded figures | Result |\n|---|---:|---:|---:|---:|---|\n${cellRows.join('\n')}\n\n| Group | Name | Strong | Adequate | Weak | Ungraded | ${passes} |\n|---|---|---:|---:|---:|---:|---|${before ? '---|' : ''}\n${[...ratesBy('subjects','Subject'), ...ratesBy('levels','Level')].join('\n')}\n\n| Kind | Strong | Adequate | Weak | Ungraded |\n|---|---:|---:|---:|---:|\n${Object.entries(q.kinds).sort().map(([k,s]) => `| ${k} | ${verdictCounts(s)} |`).join('\n')}\n\n### Figure notes\n\n${reasons.join('\n') || 'No judgments yet.'}`);
  }
  if (b) {
    const c = b.calibration;
    sections.push(`## Calibration against the Round 2 manual review\n\nThe [original manual review](../claude-r2/report.md#poor-answers-that-compiled) listed ${c?.humanListedWeak ?? 60} of 98 compiled figures as weak. Unlisted means **not flagged**, not certified strong. Agreement uses the same archived figure IDs and screenshots. ${c?.compared ? `${c.compared}/98 judged: ${pct(c.bothWeak+c.neitherWeak,c.compared)} binary agreement; ${c.bothWeak} flagged by both, ${c.judgeWeakOnly} by judge only, ${c.humanWeakOnly} by human only, ${c.neitherWeak} by neither.` : 'No comparable judgments are cached yet.'}`);
  }
  if (pending && Object.values(pending).some(ids => ids.length)) sections.push(`## Work remaining in this selection\n\n- Writer: ${pending.writer.join(', ') || 'none'}\n- Judge: ${pending.judge.join(', ') || 'none'}\n- Round 2 calibration: ${pending.calibration?.join(', ') || 'none'}`);
  return sections.join('\n\n');
}
