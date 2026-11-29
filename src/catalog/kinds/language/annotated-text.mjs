import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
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
    return `${leading}<span data-annotation="${i}" tabindex="0" aria-label="${escape(`${s.label}, note ${i + 1}: ${s.description}`)}"><mark>${escape(s.label)}</mark><sup aria-hidden="true">${i + 1}</sup></span>`;
  }).join('') + escape(text.slice(at));
  return `<div class="an-sheet"><blockquote class="va-passage" dir="auto">${passage}</blockquote><ol class="an-notes" aria-label="Reading notes">${spans.map((s, i) => `<li data-note="${i}"><span aria-hidden="true">${i + 1}</span><div><strong><bdi>${escape(s.label)}</bdi></strong><p><bdi>${escape(s.description)}</bdi></p></div></li>`).join('')}</ol></div>`;
}
const scope = '[data-va-kind="annotated-text"]';
export const styles = `
${scope} .an-sheet { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 12px; align-items: start; }
${scope} .va-passage { background: var(--va-paper-2); border: 1px solid var(--va-grid); border-inline-start: 3px solid var(--va-hue-mark); border-radius: 6px; padding: 12px; font: ${readingFace(20)}; line-height: 1.8; }
${scope} [data-annotation] { display: inline-block; min-inline-size: 24px; min-block-size: 24px; }
${scope} .va-passage sup { font: ${labelFace()}; }
${scope} .an-notes { padding: 0; margin: 0; list-style: none; }
${scope} .an-notes li { display: grid; grid-template-columns: 1.5rem 1fr; gap: 7px; border-block-start: 1px solid var(--va-grid); padding: 8px 6px; }
${scope} .an-notes li > span { font: ${labelFace()}; color: var(--va-hue-ink); }
${scope} .an-notes strong { font: ${titleFace(16)}; }
${scope} .an-notes p { font: ${readingFace(14)}; margin: 2px 0 0; }
${Array.from({ length: 12 }, (_, i) => `${scope}:has([data-annotation="${i}"]:is(:hover,:focus-visible)) [data-note="${i}"] { background: var(--va-hue-tint); border-color: var(--va-hue-mark); }`).join('\n')}`;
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
