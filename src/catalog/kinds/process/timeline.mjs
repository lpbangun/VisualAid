import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axis, formatValue, linearScale, axisName } from '../../drawing.mjs';
import { checkSequence, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { bdi, dot, key, path, svg, text, title, visualStyles } from '../../lib/process/visual.mjs';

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

function rounds(min, max) {
  const magnitude = 10 ** Math.floor(Math.log10((max - min) / 4));
  const step = [1, 2, 2.5, 5, 10].map(n => n * magnitude).find(n => n >= (max - min) / 4);
  const start = Math.floor(min / step), end = Math.ceil(max / step);
  return Array.from({ length: end - start + 1 }, (_, i) => Number(((start + i) * step).toPrecision(13)));
}
export function render({ events, axis: clock }) {
  const width = 440, pad = 44, rail = 86, span = width - 2 * pad;
  const ticks = rounds(events[0].time, events.at(-1).time);
  const scale = linearScale([ticks[0], ticks.at(-1)], [0, span]);
  const labels = events.map((e, i) => {
    const x = pad + scale(e.time), tag = pad + i * span / (events.length - 1);
    return `<g>${title(`${e.label} • ${formatValue(e.time, clock.unit)}`)}${path(`M ${tag} 33 L ${x} ${rail}`, 'p-quiet')}${dot(x, rail, 3.5, 'p-tip')}${dot(tag, 23, 12)}${text(tag, 23, i + 1, 'p-ordinal')}</g>`;
  }).join('');
  // Wide labels (fractional times near a large origin) stay in the exact key.
  const tickLabels = ticks.some(t => `${t}`.length > 7) ? '' : axis(scale, ticks, { length: span });
  return svg(width, 116, `<g transform="translate(${pad} ${rail})">${tickLabels || path(`M 0 0 H ${span}`, 'p-quiet')}</g>${labels}`) +
    `<p class="p-axis-caption">${bdi(axisName(clock))}</p>` + key(events.map((e, i) => ({ tag: i + 1, label: `${e.label} · ${formatValue(e.time, clock.unit)}`, note: `${e.description} ${e.note}` })), 'Events');
}
export const styles = visualStyles(id, `& .p-axis-caption { text-align: center; margin: 0 0 .65rem; font-size: .85rem; } & .va-axis text { font-size: 15px; } & .p-key { grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); }`);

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
