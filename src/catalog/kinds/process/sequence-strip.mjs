import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { bindEntities, checkSequence, describe, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { bdi } from '../../lib/process/visual.mjs';
import { diagram, domPlot, part, stylesFor } from '../../lib/process/inspection.mjs';
import { segments } from '../../lib/presentation.mjs';

export const id = 'sequence-strip';
const offset = { type: 'integer', minimum: 0, maximum: 11 };
export const schema = object({ items: list(identifier, 3, 12), order: sequenceSchema,
  width: { ...offset, minimum: 1, description: 'Number of contiguous items in the window.' },
  starts: list({ ...offset, description: 'Zero-based index of the left edge at each step, in ascending order.' }, 2, 12),
  values: { ...list(identifier,3,12,false), description: 'Optional checked value label for each item in order.' } }, ['items','order','width','starts']);
export function compile(fields, ctx) {
  const entities = bindEntities(fields.items, ctx, '/fields/items');
  if (fields.values) requireAt(fields.values.length === entities.length, '/fields/values', 'Supply one value claim per item.');
  const row = fields.values ? entities.map((item,i)=>({ ...item, value:ctx.claim(fields.values[i], `/fields/values/${i}`) })) : entities;
  const { spec } = checkSequence(fields.order, ctx, '/fields/order');
  requireAt(fields.width < row.length, '/fields/width', 'The window must be smaller than the complete row.');
  requireAt(fields.starts.length === spec.steps.length, '/fields/starts', 'Choose one start position for each bound step.');
  const frames = fields.starts.map((start, i) => {
    requireAt(start + fields.width <= row.length && (!i || start > fields.starts[i - 1]), `/fields/starts/${i}`,
      'Keep the window within the row and advance its left edge each step.', { code: 'window-position' });
    return { ...spec.steps[i], start, first: start + 1, last: start + fields.width };
  });
  return { spec: { row, frames, width: fields.width }, alt: [items(row.map(item=>`${describe(item)}${item.value ? ` Value: ${item.value}.` : ''}`)), items(frames.map((f, i) =>
    `${f.label}: ${f.description} Window ${f.first}–${f.last}: ${row.slice(f.start, f.last).map(e => e.label).join(' · ')}.${spec.edges[i] ? ` ${spec.edges[i]}` : ''}`))], diagnostics: [] };
}
export const fallback = ({ order }) => order;

function rowFigure({ row, width, frames, relationMarks }, { start }, frameIndex) {
  const previous = frames[frameIndex-1]?.start;
  return `<div class="p-strip-scroll" tabindex="0" role="region" aria-label="Sequence; scroll across items"><ol ${domPlot} class="p-strip" style="--strip-count:${row.length}">${row.map((item,i)=>{
    const inside=i>=start&&i<start+width;
    const shared=inside && previous!==undefined && i>=previous && i<previous+width;
    return part(`<li${operandEdge(relationOperand(relationMarks,i))}${inside?` class="p-in-window${shared?' p-overlap':''}"`:''}><span class="p-position">${i+1}</span><strong>${bdi(item.label)}</strong>${item.value?`<span>${bdi(item.value)}</span>`:''}</li>`,i,item.label,[['Position',i+1],['Value',item.value],['Window',shared?'Also in previous window':inside?'Inside':'Outside'],['Description',item.description]],{order:i});
  }).join('')}${(relationMarks??[]).map(r=>`<li class="p-strip-relation" style="grid-column:${r.a.row}/${(r.b?.row??r.a.row)+1}"><span class="p-strip-bracket" aria-hidden="true"></span></li>`).join('')}</ol></div>`;
}
import { operandEdge, relationNotes, relationOperand } from '../../lib/relation-drawing.mjs';

export function render(spec) {
  return `<div class="p-window-deck"><form data-strip-control hidden>${segments('Window', spec.frames.map(({ label }, i) => [i, label]))}</form><div class="va-segmented" data-strip-navigation hidden><button type="button">← Previous</button><button type="button">Next →</button></div></div>`+
    diagram(`<div class="p-frames" aria-live="polite">${spec.frames.map((f,i)=>`<section data-strip-frame><p class="p-step-title" data-va-axis-label><strong>${bdi(f.label)}</strong>${i && f.start<spec.frames[i-1].start+spec.width ? '<span class="p-overlap-key">Also in previous window</span>' : ''}</p>${rowFigure(spec,f,i)}${relationNotes(spec.relationMarks)}<p class="p-step-note" data-va-axis-label>${bdi(f.description)}</p></section>`).join('')}</div>`, 'Inspect the sequence items', 'p-strip-diagram');
}
export function mount(root, spec, runtime) {
  const control = root.querySelector('[data-strip-control]'), choices = [...control.querySelectorAll('input')];
  const selected = () => Number(control.elements.choice.value);
  const frames = Array.from(root.querySelectorAll('[data-strip-frame]'));
  const navigation = root.querySelector('[data-strip-navigation]');
  const [previous, next] = navigation.querySelectorAll('button');
  if (!choices.length || frames.length !== spec.frames.length) throw new TypeError('Missing sequence strip markup or data.');
  function show() {
    root.querySelector('[data-va-inspection]').dispatchEvent(new root.ownerDocument.defaultView.Event('va-inspection-reset'));
    frames.forEach((frame, i) => { frame.hidden = i !== selected(); });
    const frame = frames[selected()];
    const scroll = frame.querySelector('.p-strip-scroll');
    const start = frame.querySelector('.p-in-window');
    scroll.scrollLeft = start.offsetLeft - scroll.offsetLeft;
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
  const dispose = runtime?.mountKind('flow', root, null);
  control.addEventListener('change', show);
  previous.addEventListener('click', back); next.addEventListener('click', advance);
  return () => {
    dispose?.();
    control.removeEventListener('change', show);
    previous.removeEventListener('click', back); next.removeEventListener('click', advance);
    control.hidden = true; navigation.hidden = true; choices[0].checked = true;
    previous.disabled = next.disabled = false;
    frames.forEach(frame => { frame.hidden = false; });
  };
}
export const styles = stylesFor(id)+`
[data-va-kind="sequence-strip"] :is(.p-strip-diagram,.p-window-deck) { max-inline-size:43rem; margin-inline:auto; }
[data-va-kind="sequence-strip"] .p-window-deck { display:flex; flex-wrap:wrap; align-items:center; gap:6px 12px; }
[data-va-kind="sequence-strip"] .p-strip { display:grid; grid-template-columns:repeat(var(--strip-count),minmax(0,1fr)); list-style:none; margin:0; padding:0; gap:6px; }
[data-va-kind="sequence-strip"] .p-strip li { display:grid; align-content:start; justify-items:center; gap:2px; padding:5px 2px; border:1px solid var(--va-rule); border-block-start:3px solid var(--va-rule); border-radius:6px; background:var(--va-paper); overflow-wrap:anywhere; text-align:center; }
[data-va-kind="sequence-strip"] .p-strip li.p-strip-relation { display:block; background:none; border:0; padding:0; }
[data-va-kind="sequence-strip"] .p-strip-bracket { display:block; inline-size:100%; height:6px; border:1.5px solid var(--va-relation); border-block-start:0; border-radius:0 0 4px 4px; }
[data-va-kind="sequence-strip"] .p-strip li.p-in-window { border-block-start:3px solid var(--va-blue-mark); background:var(--va-blue-tint); }
[data-va-kind="sequence-strip"] .p-position, [data-va-kind="sequence-strip"] .p-step-note { color:var(--va-ink-3); }
[data-va-kind="sequence-strip"] .p-step-title { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 10px; }
[data-va-kind="sequence-strip"] .p-step-title strong { font-size:17px; }
[data-va-kind="sequence-strip"] .p-strip-scroll { overflow-x:auto; padding:5px; }
[data-va-kind="sequence-strip"] .p-strip { grid-template-columns:repeat(var(--strip-count),minmax(36px,1fr)); }
[data-va-kind="sequence-strip"] .p-strip li.p-overlap, [data-va-kind="sequence-strip"] .p-overlap-key { border-block-end:3px double var(--va-blue-ink); }
[data-va-kind="sequence-strip"] .p-overlap-key { color:var(--va-ink-3); font-size:14px; }
[data-va-kind="sequence-strip"] .p-step-note { min-block-size:3em; }
[data-va-kind="sequence-strip"] .p-strip li[data-va-focused] { outline-offset:-4px; box-shadow:inset 0 0 0 2px var(--va-paper); }
@media(max-width:450px) { [data-va-kind="sequence-strip"] .p-strip { gap:4px; } }
`;

function example(level, caption, prompt, parts, stages, notes, width, starts, values) {
  const sequence = Object.keys(stages), links = orderedLesson(sequence, notes);
  return lesson(id, level, { caption, prompt, parts: { ...parts, ...stages }, links, extra: values && Object.fromEntries(values.map((v,i)=>[`value-${i}`,v])), fields: { items: Object.keys(parts), order: sequenceOf(sequence, links), width, starts, ...(values ? {values:values.map((_,i)=>`value-${i}`)} : {}) } });
}
export const examples = [
  example('introductory', 'A three-day window on a rain log', 'Move a three-day window through this five-day log. Notice which day drops out and which comes in.', {
    mon: ['Mo', 'Monday: 0 mm.'], tue: ['Tu', 'Tuesday: 3 mm.'], wed: ['We', 'Wednesday: 6 mm.'], thu: ['Th', 'Thursday: 0 mm.'], fri: ['Fr', 'Friday: 9 mm.'],
  }, { first: ['Monday to Wednesday', 'The first window contains Monday, Tuesday and Wednesday.'],
    second: ['Tuesday to Thursday', 'Monday drops out and Thursday enters.'], third: ['Wednesday to Friday', 'Tuesday drops out and Friday enters.'] },
  ['Shift forward by one day.', 'Shift forward by one more day.'], 3, [0,1,2], ['0 mm','3 mm','6 mm','0 mm','9 mm']),
  example('advanced', 'A four-token window with stride two', 'Trace which tokens overlap between adjacent windows when a local processing window advances two positions at a time.', {
    a: ['A', 'First token.'], b: ['B', 'Second token.'], c: ['C', 'Third token.'], d: ['D', 'Fourth token.'], e: ['E', 'Fifth token.'],
    f: ['F', 'Sixth token.'], g: ['G', 'Seventh token.'], h: ['H', 'Eighth token.'], i: ['I', 'Ninth token.'], j: ['J', 'Tenth token.'],
  }, { abcd: ['A to D', 'The first window covers four tokens, starting at A.'], cdef: ['C to F', 'C and D overlap with the previous window.'],
    efgh: ['E to H', 'E and F overlap with the previous window.'], ghij: ['G to J', 'G and H overlap with the previous window.'] },
  ['Advance two positions.', 'Advance two positions again.', 'Advance the last two positions.'], 4, [0,2,4,6]),
];
