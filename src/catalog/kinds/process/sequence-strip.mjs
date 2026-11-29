import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { bindEntities, checkSequence, describe, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { bdi, block, dash, fits, key, numbered, svg, text, title, visualStyles } from '../../lib/process/visual.mjs';

export const id = 'sequence-strip';
const offset = { type: 'integer', minimum: 0, maximum: 11 };
export const schema = object({ items: list(identifier, 3, 12), order: sequenceSchema,
  width: { ...offset, minimum: 1, description: 'Number of contiguous items in the window.' },
  starts: list({ ...offset, description: 'Zero-based index of the left edge at each step, in ascending order.' }, 2, 12) });
export function compile(fields, ctx) {
  const row = bindEntities(fields.items, ctx, '/fields/items');
  const { spec } = checkSequence(fields.order, ctx, '/fields/order');
  requireAt(fields.width < row.length, '/fields/width', 'The window must be smaller than the complete row.');
  requireAt(fields.starts.length === spec.steps.length, '/fields/starts', 'Choose one start position for each bound step.');
  const frames = fields.starts.map((start, i) => {
    requireAt(start + fields.width <= row.length && (!i || start > fields.starts[i - 1]), `/fields/starts/${i}`,
      'Keep the window within the row and advance its left edge each step.', { code: 'window-position' });
    return { ...spec.steps[i], start, first: start + 1, last: start + fields.width };
  });
  return { spec: { row, frames, width: fields.width }, alt: [items(row.map(describe)), items(frames.map((f, i) =>
    `${f.label}: ${f.description} Window ${f.first}–${f.last}: ${row.slice(f.start, f.last).map(e => e.label).join(' · ')}.${spec.edges[i] ? ` ${spec.edges[i]}` : ''}`))], diagnostics: [] };
}
export const fallback = ({ order }) => order;

function rowFigure({ row, width }, { start }, hue) {
  const spacing = row.length > 8 ? 34 : 48, w = 10 + spacing * row.length, height = 70;
  return svg(w, height, `<g ${dash(hue)}>${block(5 + start * spacing, 23, spacing * width, 41, 'p-window')}</g>` + row.map((e, i) => {
    const inside = i >= start && i < start + width;
    const x = 5 + i * spacing, label = fits(e.label, spacing - 10, 16) ? e.label : i + 1;
    return `<g>${title(`${e.label} — ${e.description}${inside ? ' (in window)' : ''}`)}${text(x + spacing / 2, 12, i + 1, 'p-cell-index')}${block(x + 4, 28, spacing - 8, 31, inside ? 'p-node' : 'p-paper', 3)}${text(x + spacing / 2, 43, label, 'p-cell-value')}</g>`;
  }).join(''));
}
import { segments } from '../../lib/presentation.mjs';

export function render(spec, { hue }) {
  return `<div class="p-window-deck"><form data-strip-control hidden>${segments('Window step', spec.frames.map(({ label }, i) => [i, `${i + 1}. ${label}`]))}</form><div class="va-segmented" data-strip-navigation hidden><button type="button">← Previous</button><button type="button">Next →</button></div></div>
  <div class="p-frames" aria-live="polite">${spec.frames.map((f, i) => `<section data-strip-frame><p class="p-step-title"><strong>${i + 1}. ${bdi(f.label)}</strong> <span>Items ${f.first}–${f.last}</span></p>${rowFigure(spec, f, hue)}<p class="p-step-note">${bdi(f.description)}</p></section>`).join('')}</div>` +
    key(numbered(spec.row), 'Sequence items');
}
export function mount(root, spec) {
  const control = root.querySelector('[data-strip-control]'), choices = [...control.querySelectorAll('input')];
  const selected = () => Number(control.elements.choice.value);
  const frames = Array.from(root.querySelectorAll('[data-strip-frame]'));
  const navigation = root.querySelector('[data-strip-navigation]');
  const [previous, next] = navigation.querySelectorAll('button');
  if (!choices.length || frames.length !== spec.frames.length) throw new TypeError('Missing sequence strip markup or data.');
  function show() {
    frames.forEach((frame, i) => { frame.hidden = i !== selected(); });
    previous.disabled = selected() === 0;
    next.disabled = selected() === frames.length - 1;
  }
  function move(delta) {
    const choice = choices[Math.max(0, Math.min(frames.length - 1, selected() + delta))];
    choice.checked = true;
    show();
    if ((delta < 0 ? previous : next).disabled) choice.focus();
  }
  const back = () => move(-1), advance = () => move(1);
  choices[0].checked = true;
  show(); control.hidden = false; navigation.hidden = false;
  control.addEventListener('change', show);
  previous.addEventListener('click', back); next.addEventListener('click', advance);
  return () => {
    control.removeEventListener('change', show);
    previous.removeEventListener('click', back); next.removeEventListener('click', advance);
    control.hidden = true; navigation.hidden = true; choices[0].checked = true;
    previous.disabled = next.disabled = false;
    frames.forEach(frame => { frame.hidden = false; });
  };
}
export const styles = visualStyles(id, `
& .p-frames { display: grid; gap: .5rem; }
& .p-frames > section { border-block-start: 1px solid var(--va-grid); }
& .p-figure { max-inline-size: 960px; }
& .p-window-deck:has([data-strip-control]:not([hidden])) { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; border: 1px solid var(--va-grid); background: var(--va-paper-2); padding: 10px; border-radius: 8px; }
& .p-window-deck label { margin: 0; min-inline-size: 0; font: 500 12px/1.45 'JetBrains Mono', monospace; }
& .p-window-deck :is(button, select) { min-block-size: 36px; font: 14px/1.35 'Inter Tight', system-ui, sans-serif; }
& [data-strip-navigation] { display: flex; gap: 6px; }
& .p-figure .p-cell-value { font: 500 18px 'JetBrains Mono', monospace; }
& .p-figure .p-cell-index { font: 15px 'JetBrains Mono', monospace; }
& .p-step-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: .2rem .75rem; justify-content: space-between; font-size: .9rem; }
& .p-step-title > span, & .p-step-note { font-size: .85rem; }
& .p-window { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 2; }
@media (forced-colors: active) { & .p-window { fill: var(--va-paper); stroke: currentColor; } }
`);

function example(level, caption, prompt, parts, stages, notes, width, starts) {
  const sequence = Object.keys(stages), links = orderedLesson(sequence, notes);
  return lesson(id, level, { caption, prompt, parts: { ...parts, ...stages }, links, fields: { items: Object.keys(parts), order: sequenceOf(sequence, links), width, starts } });
}
export const examples = [
  example('introductory', 'A three-day window on a rain log', 'Move a three-day window through this five-day log. Notice which day drops out and which comes in.', {
    mon: ['Mo', 'Monday: 0 mm.'], tue: ['Tu', 'Tuesday: 3 mm.'], wed: ['We', 'Wednesday: 6 mm.'], thu: ['Th', 'Thursday: 0 mm.'], fri: ['Fr', 'Friday: 9 mm.'],
  }, { first: ['Monday to Wednesday', 'The first window contains Monday, Tuesday and Wednesday.'],
    second: ['Tuesday to Thursday', 'Monday drops out and Thursday enters.'], third: ['Wednesday to Friday', 'Tuesday drops out and Friday enters.'] },
  ['Shift forward by one day.', 'Shift forward by one more day.'], 3, [0,1,2]),
  example('advanced', 'A four-token window with stride two', 'Trace which tokens overlap between adjacent windows when a local processing window advances two positions at a time.', {
    a: ['A', 'First token.'], b: ['B', 'Second token.'], c: ['C', 'Third token.'], d: ['D', 'Fourth token.'], e: ['E', 'Fifth token.'],
    f: ['F', 'Sixth token.'], g: ['G', 'Seventh token.'], h: ['H', 'Eighth token.'], i: ['I', 'Ninth token.'], j: ['J', 'Tenth token.'],
  }, { abcd: ['A to D', 'The first window covers four tokens, starting at A.'], cdef: ['C to F', 'C and D overlap with the previous window.'],
    efgh: ['E to H', 'E and F overlap with the previous window.'], ghij: ['G to J', 'G and H overlap with the previous window.'] },
  ['Advance two positions.', 'Advance two positions again.', 'Advance the last two positions.'], 4, [0,2,4,6]),
];
