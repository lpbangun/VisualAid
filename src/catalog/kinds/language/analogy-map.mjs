import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape, lineStyle } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { checkedIndex, checkedTextRows, exampleIndex, indexFallback, orderedIndex } from '../../lib/language/evidence.mjs';
import { withTextTable } from '../../lib/table-evidence.mjs';

import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';

export const id = 'analogy-map';
const matchingIndex = pairs => orderedIndex(pairs.map(({ from, to }) => `${from.label} ↔ ${to.label}`));
export const schema = object({
  familiar: { ...identifier, description: 'Claim naming the familiar domain.' },
  target: { ...identifier, description: 'Claim naming the new domain.' },
  links: list({ ...identifier, description: 'A linked relationship from the familiar part to the new part; its claim explains the correspondence.' }, 1, 12),
  boundary: { ...identifier, description: 'Optional claim explaining where the analogy stops working.' },
  textTable: identifier,
  indexDataset: { ...identifier, description: 'Optional categorical dataset indexing rows as “familiar label ↔ new label” with dimensionless 1-based ordinals.' },
}, ['familiar', 'target', 'links']);

export function compile({ familiar, target, links, boundary, indexDataset, textTable }, ctx) {
  const left = ctx.claim(familiar, '/fields/familiar'), right = ctx.claim(target, '/fields/target');
  requireAt(left !== right, '/fields/target', 'Name a different domain on each side of the analogy.', { code: 'analogy-mismatch' });
  const seen = new Set();
  const pairs = links.map((link, i) => {
    const at = `/fields/links/${i}`;
    const r = ctx.relation(link, at);
    requireAt(r.kind === 'linked', at, 'Use a checked linked relationship for a correspondence.', { code: 'analogy-mismatch' });
    const key = `${r.from}/${r.to}`;
    requireAt(!seen.has(key), at, 'Use each correspondence only once.', { code: 'analogy-mismatch' });
    seen.add(key);
    return { from: r.fromEntity, to: r.toEntity, explanation: r.text };
  });
  const limit = boundary ? ctx.claim(boundary, '/fields/boundary') : null;
  checkedIndex(ctx, indexDataset, matchingIndex(pairs));
  const alt = [table([left, right, 'How they match'], pairs.map(({ from, to, explanation }) =>
    [`${from.label} — ${from.description}`, `${to.label} — ${to.description}`, explanation])),
    ...(limit ? [paragraph(`Where the analogy stops: ${limit}`)] : [])];
  checkedTextRows(ctx, textTable, alt[0]);
  return { spec: { left, right, pairs, limit }, alt, diagnostics: [] };
}
export const fallback = indexFallback;

import { reading, plate, inspectionStyles } from './inspection.mjs';
export { mount } from './inspection.mjs';

export function render({ left, right, pairs, limit }, { hue }) {
  const wire = `<svg class="analogy-wire" width="100%" height="24" viewBox="0 0 64 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M4 12H60" stroke="var(--va-hue-mark)" stroke-width="2" stroke-dasharray="${lineStyle(hue)}" vector-effect="non-scaling-stroke"/>
    <path d="M4 7V17M60 7V17" stroke="var(--va-hue-mark)" stroke-width="2" vector-effect="non-scaling-stroke"/>
  </svg>`;
  const rows = pairs.map(({ from, to, explanation },i) => `<li><div class="analogy-row">
    <div class="analogy-part" ${reading(`from-${i}`,from.label,from.description,'blue',`match-${i}`)}><strong>${escape(from.label)}</strong><p>${escape(from.description)}</p></div>
    <div class="analogy-joint" ${reading(`wire-${i}`,`${from.label} ↔ ${to.label}`,explanation,'magenta',`match-${i}`)}>${wire}</div>
    <div class="analogy-part analogy-to" ${reading(`to-${i}`,to.label,to.description,'magenta',`match-${i}`)}><strong>${escape(to.label)}</strong><p>${escape(to.description)}</p></div>
    </div><p class="analogy-match" data-va-link="match-${i}">${escape(explanation)}</p></li>`).join('');
  return plate('Inspect correspondences', `<div class="analogy-head"><div><small>Familiar</small><strong>${escape(left)}</strong></div><div><small>New idea</small><strong>${escape(right)}</strong></div></div>
    <ul class="analogy-pairs" role="list" aria-label="Correspondences">${rows}</ul>
    ${limit ? `<p class="analogy-limit" ${reading('limit','Where the analogy stops',limit)}><strong>Where the analogy stops.</strong> ${escape(limit)}</p>` : ''}`);
}

const scope = '[data-va-kind="analogy-map"]';
export const styles = inspectionStyles(scope) + `
${scope} { --analogy-gap: 12%; }
${scope} .analogy-head, ${scope} .analogy-row { display: grid; grid-template-columns: minmax(0, 1fr) var(--analogy-gap) minmax(0, 1fr); }
${scope} .analogy-head > div { text-align: center; padding: .24rem .38rem .42rem; border-block-end: 2px solid var(--va-hue-mark); }
${scope} .analogy-head > div:last-child { grid-column: 3; }
${scope} .analogy-head :is(strong, small) { display: block; }
${scope} .analogy-head small { color: var(--va-hue-ink); font: ${labelFace()}; }
${scope} .analogy-head strong { font:650 17px var(--va-sans); }
${scope} .analogy-head > div:first-child { border-color:var(--va-blue-mark); }
${scope} .analogy-pairs { padding:0; margin:6px 0; list-style:none; }
${scope} .analogy-part { padding:8px 10px; border:1px solid var(--va-blue-mark); border-radius:6px; background:var(--va-blue-tint); }
${scope} .analogy-to { border-style:dashed; border-color:var(--va-magenta-mark); background:var(--va-magenta-tint); }
${scope} .analogy-part p { margin:4px 0 0; }
${scope} .analogy-joint { align-self:center; line-height:0; margin-inline:4px; }
.va-frame ${scope} .analogy-joint[data-va-focused] { outline-offset:0; }
${scope} .analogy-pairs li { padding:6px 0; border-bottom:1px solid var(--va-grid); }
${scope} .analogy-match { text-align:center; padding:4px 8px; border-radius:5px; }
${scope} .analogy-match[data-va-linked] { box-shadow:none; }
${scope} .analogy-limit { padding:8px; background:var(--va-paper-3); border-radius:6px; }
@media (forced-colors: active) {
  ${scope} .analogy-wire path { stroke: currentColor; }
  ${scope} :is(.analogy-head > div, .analogy-note) { border-color: currentColor; }
}`;

function example(level, caption, prompt, left, right, pairs, boundary) {
  const claims = { familiar: left, target: right, boundary }, entities = [];
  const relationships = pairs.map(([[a, aNote], [b, bNote], explanation], i) => {
    const from = `familiar-${i}`, to = `target-${i}`, id = `match-${i}`;
    for (const [part, label, description] of [[from, a, aNote], [to, b, bNote]]) {
      claims[part] = label;
      claims[`${part}-note`] = description;
      entities.push({ id: part, label: part, description: `${part}-note` });
    }
    claims[id] = explanation;
    return { id, from, to, kind: 'linked', claim: id };
  });
  const dataset = exampleIndex({ claims, entities }, { title: 'Correspondence lookup', category: 'Familiar ↔ new', measure: 'Pair', rows: orderedIndex(pairs.map(([[a], [b]]) => `${a} ↔ ${b}`)) });
  return withTextTable(specimen(id, level, { caption, prompt, passage: `${left} ↔ ${right}\n${pairs.map(([[a, an], [b, bn], why]) => `${a} ↔ ${b}: ${why} ${an} ${bn}`).join('\n')}\nWhere the analogy stops: ${boundary}`,
    claims, entities, relationships, datasets: [dataset], fields: { familiar: 'familiar', target: 'target', links: relationships.map(r => r.id), boundary: 'boundary', indexDataset: dataset.id },
    keep: { claims: ['familiar', 'target', 'boundary'], relationships: relationships.map(r => r.id) } }), 'Correspondences', [left, right, 'How they match'],
    pairs.map(([[a, an], [b, bn]], i) => [`${a} — ${an}`, `${b} — ${bn}`, { claim: `match-${i}` }]));
}
export const examples = [
  example('introductory', 'Fractions on the music staff', 'Music: connect familiar fractions to note lengths in common time so learners can tell how many quarter notes fit into a whole note.', 'Fractions of a whole', 'Note lengths', [
    [['One whole', 'All of the reference amount.'], ['Whole note', 'Four quarter-note beats.'], 'Both give the full amount used for comparison.'],
    [['One half', 'One of two equal parts.'], ['Half note', 'Two quarter-note beats.'], 'Two of these make the full amount.'],
    [['One quarter', 'One of four equal parts.'], ['Quarter note', 'One quarter-note beat.'], 'Four of these make the full amount.'],
  ], 'A fraction gives a share; the actual duration in seconds also depends on tempo.'),
  example('advanced', 'Model a circuit with flowing water', 'Physics: map a hydraulic loop onto an ideal series circuit, keeping voltage (a difference) distinct from current (a rate). Include where the analogy fails.', 'Hydraulic loop', 'Series circuit', [
    [['Pump', 'The pump maintains a pressure rise.'], ['Ideal battery', 'The battery maintains a potential difference.'], 'Both supply energy and sustain a difference that drives flow.'],
    [['Pressure difference', 'Compare pressure at two points.'], ['Voltage', 'Compare electric potential at two points.'], 'The driving difference is measured between two points in either model.'],
    [['Flow rate', 'Volume passing a point per second.'], ['Current', 'Charge passing a point per second.'], 'Each is an amount passing per unit time.'],
    [['Narrow pipe', 'The constriction impedes water flow.'], ['Resistor', 'The resistor impedes electric current.'], 'For the same driving difference, more resistance gives less flow.'],
  ], 'Water transport and electromagnetic energy transfer are different mechanisms; do not use the analogy to infer signal speed.'),
];
