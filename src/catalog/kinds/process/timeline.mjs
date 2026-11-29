import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue, axisName, escape } from '../../drawing.mjs';
import { checkSequence, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { bdi, visualStyles } from '../../lib/process/visual.mjs';

export const id = 'timeline';
export const schema = object({ dataset: { ...identifier, description: 'Numeric time axis with an event entity at every sample; y gives its 1-based ordinal (unit 1).' }, links: list(identifier, 1, 11) });
export function compile({ dataset, links }, ctx) {
  const d = ctx.dataset(dataset, '/fields/dataset');
  requireAt(d.kind === 'numeric' && d.rows.length <= 12 && d.y.unit === '1' && d.rows.every((r, i) => r.object && r.y === i + 1), '/fields/dataset', 'Use 2–12 named events on a numerical time axis, with consecutive event ordinals and unit 1 on the y axis.', { code: 'timeline-axis' });
  const sequence = d.rows.map(r => r.entity);
  const { spec, alt: steps } = checkSequence({ sequence, links }, ctx);
  const events = d.rows.map((r, i) => ({ ...r.object, time: r.x, note: spec.edges[i] ?? '' }));
  return { spec: { events, axis: d.x }, alt: [paragraph(d.title), table(['Event', axisName(d.x), axisName(d.y)],
    d.rows.map(r => [r.object.label, formatValue(r.x, d.x.unit), formatValue(r.y, d.y.unit)])), ...steps], diagnostics: [] };
}
export const fallback = ({ links }, { events }) => ({ sequence: events.map(e => e.id), links });

export function render({ events, axis: clock }) {
  const row = 82, height = events.length * row;
  const min = events[0].time, span = events.at(-1).time - min;
  const curves = events.map(({ time }, i) => {
    const y = row * (.5 + (events.length - 1) * (time - min) / span), target = row * (i + .5);
    return `<g class="tm-event" data-tm-plot="${i}"><path class="tm-leader" d="M 22 ${y} C 114 ${y}, 106 ${target}, 200 ${target}"/><path class="tm-tick" d="M 12 ${y} H 30"/></g>`;
  }).join('');
  return `<div class="tm-sheet"><div class="tm-heading"><bdi>${escape(axisName(clock))}</bdi><span>Event log</span></div><div class="tm-figure">
    <svg class="p-figure" viewBox="0 0 200 ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="tm-axis" d="M 22 ${row / 2} V ${height - row / 2}"/>${curves}</svg>
    <ol class="tm-events">${events.map(({ time, label }, i) => `<li><button type="button" data-tm-event="${i}" hidden aria-pressed="false"><span class="tm-time">${bdi(formatValue(time, clock.unit))}</span><span>${bdi(label)}</span></button><div class="tm-static" data-tm-static><span class="tm-time">${bdi(formatValue(time, clock.unit))}</span><span>${bdi(label)}</span></div></li>`).join('')}</ol></div>
    <div class="tm-detail" data-tm-detail hidden aria-live="polite"><strong></strong><p></p></div>
    <ol class="tm-notes" data-tm-notes>${events.map(({ label, description, note }) => `<li><strong>${bdi(label)}</strong> — ${bdi(description)} ${bdi(note)}</li>`).join('')}</ol></div>`;
}
export function mount(root, { events, axis }) {
  const buttons = [...root.querySelectorAll('[data-tm-event]')], curves = [...root.querySelectorAll('[data-tm-plot]')];
  const staticItems = [...root.querySelectorAll('[data-tm-static], [data-tm-notes]')];
  const detail = root.querySelector('[data-tm-detail]');
  const activate = i => {
    const event = events[i];
    buttons.forEach((b, at) => b.setAttribute('aria-pressed', String(at === i)));
    curves.forEach((g, at) => g.classList.toggle('tm-active', at === i));
    detail.firstElementChild.textContent = `${event.label} · ${event.time}${axis.unit === '1' ? '' : ` ${axis.unit}`}`;
    detail.lastElementChild.textContent = `${event.description} ${event.note}`.trim();
  };
  const click = event => activate(Number(event.currentTarget.dataset.tmEvent));
  buttons.forEach(b => { b.hidden = false; b.addEventListener('click', click); });
  staticItems.forEach(item => { item.hidden = true; });
  activate(0); detail.hidden = false;
  return () => {
    buttons.forEach(b => { b.hidden = true; b.setAttribute('aria-pressed', 'false'); b.removeEventListener('click', click); });
    curves.forEach(g => g.classList.remove('tm-active'));
    staticItems.forEach(item => { item.hidden = false; });
    detail.hidden = true;
    [...detail.children].forEach(child => { child.textContent = ''; });
  };
}
export const styles = visualStyles(id, `
& .tm-sheet { max-inline-size: 960px; margin-inline: auto; padding: clamp(8px, 2%, 18px); background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; }
& .tm-heading { display: grid; grid-template-columns: 30% 1fr; font: 500 12px/1.35 'JetBrains Mono', monospace; color: var(--va-hue-ink); }
& .tm-heading bdi { padding-inline-end: 8px; }
& .tm-figure { display: grid; grid-template-columns: 30% minmax(0, 1fr); }
& .tm-figure .p-figure { align-self: stretch; block-size: 100%; max-inline-size: none; overflow: hidden; }
& :is(.tm-axis, .tm-tick, .tm-leader) { stroke: var(--va-rule); stroke-width: 1.5; fill: none; vector-effect: non-scaling-stroke; }
& .tm-tick { stroke-width: 2.2; }
& .tm-active :is(.tm-tick, .tm-leader) { stroke: var(--va-hue-ink); stroke-width: 2.5; }
& .tm-active .tm-leader { stroke-dasharray: 8 4; }
& :is(.tm-events, .tm-notes) { margin: 0; padding: 0; list-style: none; }
& .tm-events { display: grid; grid-auto-rows: 1fr; }
& .tm-events li { min-block-size: 58px; min-inline-size: 0; display: grid; align-items: center; padding-block: 3px; }
& .tm-events button { transition: background-color 180ms ease, border-color 180ms ease; }
@media (prefers-reduced-motion: reduce) { & .tm-events button { transition: none; } }
& .tm-events :is(button, .tm-static) { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 10px; min-block-size: 40px; padding: 6px 8px; text-align: start; border: 1px solid var(--va-rule); background: var(--va-paper); border-radius: 4px; font: 16px/1.3 'Source Serif 4', Georgia, serif; }
& .tm-events button[aria-pressed='true'] { background: var(--va-hue-tint); border-inline-start: 3px solid var(--va-hue-mark); text-decoration: none; }
& .tm-time { color: var(--va-hue-ink); font: 500 12px/1.35 'JetBrains Mono', monospace; }
& :is(.tm-detail, .tm-notes) { margin-block-start: 8px; padding: 8px 10px; border-inline-start: 3px solid var(--va-hue-mark); background: var(--va-paper); font: 15px/1.45 'Source Serif 4', Georgia, serif; }
& .tm-detail p { margin: 3px 0 0; }
& .tm-notes li + li { margin-block-start: 5px; }
@media (forced-colors: active) { & :is(.tm-axis, .tm-tick, .tm-leader) { stroke: currentColor; } }
`);

function example(level, caption, prompt, parts, notes, times, label, unit, extra) {
  const ids = Object.keys(parts), links = orderedLesson(ids, notes);
  return lesson(id, level, { caption, prompt, need: 'trend', parts, links, extra: { observation: extra }, datasets: [
    { id: 'events', kind: 'numeric', claim: 'observation', x: { label, unit }, y: { label: 'Event number', unit: '1' },
      rows: ids.map((entity, i) => ({ entity, x: times[i], y: i + 1 })) },
  ], fields: { dataset: 'events', links: sequenceOf(ids, links).links } });
}
export const examples = [
  example('introductory', 'Milestones on the road to powered flight', 'Compare the gaps between these selected aviation milestones.', {
    flight: ['Wright Flyer', 'The Wright brothers made their first powered flight.'], channel: ['Channel crossing', 'Louis Blériot flew across the English Channel.'],
    atlantic: ['Nonstop Atlantic crossing', 'Alcock and Brown made the first nonstop transatlantic flight.'],
  }, ['The Channel crossing came after the first powered flight.', 'The nonstop Atlantic crossing came after the Channel crossing.'], [1903, 1909, 1919], 'Calendar year', '1', 'Selected aviation milestones from 1903 to 1919'),
  example('advanced', 'A weather front at a single station', 'Compare the tightly clustered signs of frontal passage with the times before and after them.', {
    fall: ['Pressure falls', 'Pressure was already falling at the start of the log.'], cloud: ['Cloud thickens', 'The observer logged thickening cloud.'],
    showers: ['Showers begin', 'The first showers crossed the station.'], shift: ['Wind shifts', 'The wind changed direction abruptly.'],
    minimum: ['Pressure minimum', 'Pressure reached the lowest level in this log.'], clear: ['Cloud breaks', 'Breaks opened in the cloud later that afternoon.'],
  }, ['Cloud thickened after the start of the pressure log.', 'Showers followed the cloud thickening.', 'The wind shifted shortly after the showers reached the station.',
    'Pressure bottomed out just after the shift.', 'Cloud broke later than the pressure minimum.'], [0, 2.5, 4.25, 4.5, 4.75, 8], 'Time since log began', 'h', 'Selected observations from a single station’s training log'),
];
