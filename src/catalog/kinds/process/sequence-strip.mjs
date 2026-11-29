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
  const spacing = row.length > 8 ? 32 : 45, w = 10 + spacing * row.length, height = 58;
  return svg(w, height, `<g ${dash(hue)}>${block(5 + start * spacing, 5, spacing * width, 48, 'p-window')}</g>` + row.map((e, i) => {
    const inside = i >= start && i < start + width;
    const x = 5 + i * spacing, label = fits(e.label, spacing - 10, 16) ? e.label : i + 1;
    return `<g>${title(`${e.label} — ${e.description}${inside ? ' (in window)' : ''}`)}${block(x + 4, 12, spacing - 8, 34, inside ? 'p-node' : 'p-paper', 4)}${text(x + spacing / 2, 29, label)}</g>`;
  }).join(''));
}
export function render(spec, { hue }) {
  return `<label class="p-control" data-strip-control hidden>Window step <select>${spec.frames.map(({ label }, i) => `<option value="${i}">${i + 1}. ${escape(label)}</option>`).join('')}</select></label>
  <div class="p-frames" aria-live="polite">${spec.frames.map((f, i) => `<section data-strip-frame><p class="p-step-title"><strong>${i + 1}. ${bdi(f.label)}</strong> <span>Items ${f.first}–${f.last}</span></p>${rowFigure(spec, f, hue)}<p class="p-step-note">${bdi(f.description)}</p></section>`).join('')}</div>` +
    key(numbered(spec.row), 'Sequence items');
}
export function mount(root, spec) {
  const control = root.querySelector('[data-strip-control]'), select = control?.querySelector('select');
  const frames = Array.from(root.querySelectorAll('[data-strip-frame]'));
  if (!select || frames.length !== spec.frames.length) throw new TypeError('Missing sequence strip markup or data.');
  function show() { frames.forEach((frame, i) => { frame.hidden = i !== select.selectedIndex; }); }
  select.selectedIndex = 0;
  show(); control.hidden = false;
  select.addEventListener('change', show);
  return () => {
    select.removeEventListener('change', show);
    control.hidden = true; select.selectedIndex = 0;
    frames.forEach(frame => { frame.hidden = false; });
  };
}
export const styles = visualStyles(id, `
& .p-frames { display: grid; gap: .5rem; }
& .p-frames > section { border-block-start: 1px solid var(--va-grid); }
& .p-figure { max-inline-size: 31rem; }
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
