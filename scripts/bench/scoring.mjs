import { catalog } from '../../src/catalog/index.mjs';
import { parseResponse } from './writers.mjs';
import { kinds } from './run.mjs';

// Count actual requests, even if a proposal failed binding, was replaced in
// repair, or was in an array that failed the response-count check.
function proposedKinds(run) {
  const proposed = new Set();
  for (const { raw } of run?.turns ?? []) {
    const candidates = parseResponse(raw);
    if (!Array.isArray(candidates)) continue;
    for (const candidate of candidates) if (kinds.has(candidate?.kind)) proposed.add(candidate.kind);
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
    if (end.turn === 0) score.compiledFirstTry++;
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
  for (const id of matrix) {
    const data = records.get(id);
    if (!data) continue;
    const score = cells[id] = scoreCell(data.run, data.capture, data.writerIssue);
    totals.cells++;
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
  return { format: 2, writer, totals, cells, familyCoverage, unusedFamiliesBySubject,
    neverProposedKinds: [...kinds.keys()].filter(k => !proposed.has(k)), unusedKinds: [...kinds.keys()].filter(k => !used.has(k)) };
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
  return `# Subject × level benchmark: ${scores.writer}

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

${review?.trim() || '## Poor answers that compiled\n\nNo manual review recorded. A successful compile is not evidence that the visual answers the question.'}
`;
}
