import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { renderBlock } from '../../frame.mjs';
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
export function render({ text, spans, notes }) {
  let at = 0;
  const passage = spans.map((s, i) => {
    const leading = escape(text.slice(at, s.start)); at = s.end;
    return `${leading}<mark>${escape(s.label)}</mark><sup aria-label="Note ${i + 1}">${i + 1}</sup>`;
  }).join('') + escape(text.slice(at));
  return `<blockquote class="va-passage" dir="auto">${passage}</blockquote><div class="va-annotations">${renderBlock(notes)}</div>`;
}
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
    'The readings suggest a decline, although the sensor was recalibrated midway through the trial.',
    [['suggest', 'The author describes a tentative trend, not a certainty.'], ['although', 'This introduces a qualification.'],
      ['recalibrated', 'The measurement setup changed during the trial.']]),
];
