import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue, axisName, escape } from '../../drawing.mjs';
import { checkSequence, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { diagram, link, part, stylesFor, svgPlot } from '../../lib/process/inspection.mjs';
export { mount } from '../../lib/process/inspection.mjs';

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
  const row=80, top=40, width=332, height=top+row*(events.length-1)+40;
  const lo=events[0].time, hi=events.at(-1).time, span=hi-lo;
  const y=v=>top+row*(events.length-1)*(v-lo)/span;
  const raw=span/Math.min(8,events.length), base=10**Math.floor(Math.log10(raw));
  const step=base*([1,2,2.5,5,10].find(n=>n>=raw/base)??10);
  const first=Math.ceil(lo/step), last=Math.floor(hi/step);
  const separated=events.every((event,i)=>i===0||y(event.time)-y(events[i-1].time)>=26);
  const ticks=separated ? events.map(event=>event.time) : Array.from({length:last-first+1},(_,i)=>Number(((first+i)*step).toPrecision(10)));
  if (y(ticks[0])-top>23) ticks.unshift(lo);
  if (y(hi)-y(ticks.at(-1))>23) ticks.push(hi);
  const tick=v=>`<path class="tm-axis" d="M64 ${y(v)}h7"/><text class="tm-tick" data-va-axis-label x="57" y="${y(v)}" text-anchor="end" dominant-baseline="central">${escape(formatValue(v))}</text>`;
  const leaders=events.map((e,i)=>`<path class="tm-leader" ${link(i)} d="M71 ${y(e.time)} H84 L126 ${top+row*i} H135"/>`).join('');
  const marks=events.map((e,i)=>{
    const at=y(e.time), target=top+row*i, label=escape(formatValue(e.time,clock.unit));
    return part(`<circle class="tm-event" cx="71" cy="${at}" r="4"/>`,i,e.label,[[clock.label,e.time,clock.unit],['Description',e.description],['Next',e.note]],{x:71,y:at,order:i})+
      `<foreignObject x="135" y="${target-34}" width="193" height="68"><div class="tm-card" ${link(i)}><strong><bdi>${escape(e.label)}</bdi></strong><span>${label}</span></div></foreignObject>`;
  }).join('');
  return diagram(`<div class="tm-title" data-va-axis-label>${escape(axisName(clock))}</div><svg ${svgPlot} data-va-proximity class="p-figure" viewBox="0 0 ${width} ${height}" aria-hidden="true"><path class="tm-axis" d="M71 ${top-6}V${height-18}"/>${ticks.map(tick).join('')}${leaders}${marks}</svg>`, 'Inspect events on the time axis','tm-figure');
}
export const styles=stylesFor(id)+`
[data-va-kind="timeline"] .tm-figure { max-inline-size:440px; }
[data-va-kind="timeline"] .p-figure { display:block; inline-size:100%; block-size:auto; overflow:visible; }
[data-va-kind="timeline"] .tm-title { font-weight:650; }
[data-va-kind="timeline"] :is(.tm-axis,.tm-leader) { fill:none; stroke:var(--va-ink-2); stroke-width:1.5; stroke-linecap:round; vector-effect:non-scaling-stroke; }
[data-va-kind="timeline"] .tm-leader { stroke:var(--va-rule); stroke-width:1.2; stroke-dasharray:5 4; }
[data-va-kind="timeline"] .tm-leader[data-va-linked] { stroke:var(--va-blue-mark); stroke-width:2; }
[data-va-kind="timeline"] .tm-tick { fill:var(--va-ink-3); font:15px var(--va-sans); }
[data-va-kind="timeline"] .tm-event { fill:var(--va-blue-mark); }
[data-va-kind="timeline"] .tm-card { display:grid; align-content:center; block-size:100%; padding:0 9px; border:1px solid var(--va-rule); border-radius:6px; background:var(--va-paper); font:15px/1.16 var(--va-sans); overflow-wrap:anywhere; }
[data-va-kind="timeline"] .tm-card span { margin-block-start:3px; color:var(--va-ink-3); }
@media (forced-colors:active) { [data-va-kind="timeline"] .tm-event { fill:currentColor; } [data-va-kind="timeline"] :is(.tm-axis,.tm-leader) { stroke:currentColor; } }
`;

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
