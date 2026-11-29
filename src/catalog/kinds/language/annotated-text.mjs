import { reading, plate, inspectionStyles } from './inspection.mjs';
export { mount } from './inspection.mjs';
import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';

export const id = 'annotated-text';
export const schema = object({ passage: identifier, annotations: list(identifier, 1, 12) });
export function compile({ passage, annotations }, ctx) {
  const text = ctx.claim(passage, '/fields/passage');
  const spans = annotations.map((id, i) => {
    const at = `/fields/annotations/${i}`;
    const { label, description } = ctx.entity(id, at);
    const start = text.indexOf(label), end = start + label.length;
    const word = /[\p{L}\p{N}_]/u;
    requireAt(start >= 0 && text.indexOf(label, start + 1) === -1 &&
      !(word.test(label[0]) && word.test(text[start - 1] ?? '')) && !(word.test(label.at(-1)) && word.test(text[end] ?? '')),
    at, 'The source-bound label must match one complete span in the passage.', { code: 'span-mismatch' });
    return { start, end, label, description };
  }).sort((a, b) => a.start - b.start);
  requireAt(spans.every((s, i) => i === 0 || spans[i - 1].end <= s.start), '/fields/annotations', 'Choose spans that do not overlap.', { code: 'span-overlap' });
  const notes = items(spans.map(s => `“${s.label}” — ${s.description}`));
  return { spec: { text, spans, notes }, alt: [paragraph(text), notes], diagnostics: [] };
}
export function render({ text, spans }) {
  let at = 0;
  const passage = spans.map((s, i) => {
    const leading = escape(text.slice(at, s.start)); at = s.end;
    return `${leading}<mark ${reading(`note-${i}`,s.label,s.description)}>${escape(s.label)}<sup aria-hidden="true">${i+1}</sup></mark>`;
  }).join('') + escape(text.slice(at));
  return plate('Inspect reading notes',`<blockquote class="an-passage" dir="auto">${passage}</blockquote><ol class="an-notes" aria-label="Reading notes">${spans.map((s,i)=>`<li data-va-link="note-${i}"><span aria-hidden="true">${i+1}</span><div><strong>${escape(s.label)}</strong><p>${escape(s.description)}</p></div></li>`).join('')}</ol>`);
}
const scope = '[data-va-kind="annotated-text"]';
export const styles = inspectionStyles(scope) + `
${scope} .an-passage { margin:0 0 12px; padding:12px 16px; border-inline-start:3px solid var(--va-blue-mark); background:var(--va-paper); font:17px/1.85 var(--va-sans); }
${scope} mark { background:var(--va-blue-tint); color:var(--va-ink); border-bottom:1px dashed var(--va-blue-mark); box-decoration-break:clone; }
${scope} mark sup { font:650 14px/1 var(--va-sans); color:var(--va-blue-ink); margin-inline-start:.16em; vertical-align:.27em; }
${scope} .an-notes { padding:0; margin:0; list-style:none; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr)); gap:8px 16px; }
${scope} .an-notes li { display:grid; grid-template-columns:1.5rem 1fr; gap:7px; border-top:1px solid var(--va-grid); padding:8px 6px; }
${scope} .an-notes li > span { font-weight:650; color:var(--va-blue-ink); }
${scope} .an-notes p { margin:2px 0 0; }
`;
function example(level, caption, prompt, passage, annotations) {
  const claims = { passage }, entities = annotations.map(([label, description], i) => {
    claims[`span-${i}`] = label; claims[`note-${i}`] = description;
    return { id: `annotation-${i}`, label: `span-${i}`, description: `note-${i}` };
  });
  return specimen(id, level, { caption, prompt, passage: `${passage} Notes: ${annotations.map(([label, note]) => `${label}: ${note}`).join(' ')}`,
    claims, entities, fields: { passage: 'passage', annotations: entities.map(e => e.id) }, keep: { claims: ['passage'], entities: entities.map(e => e.id) } });
}
export const examples = [
  example('introductory', 'Where did the spool land?', 'Mark the words that tell the reader where to look.', 'The red spool rolled under the bench.',
    [['under the bench', 'These words tell us where the spool went.']]),
  example('advanced', 'How the passage qualifies its finding', 'Distinguish the reported trend from the limit on the claim.',
    'The readings suggest a decline, although the sensor was recalibrated midway through the trial. The estimate uses paired observations only; periods with no reading were excluded. An independent reference would be needed to separate drift from a real change.',
    [['suggest', 'The author describes a tentative trend, not a certainty.'], ['although', 'This introduces a qualification.'],
      ['recalibrated', 'The measurement setup changed during the trial.'], ['paired observations', 'Each included comparison has a reading in both periods.'], ['excluded', 'Missing readings are left out, not entered as zero.'], ['independent reference', 'A separate measurement would help distinguish instrument drift from the effect of interest.']]),
];
