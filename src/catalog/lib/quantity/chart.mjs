import { axis, axisName, escape, legend, linearScale, marker, zeroDomain } from '../../drawing.mjs';
import { datum, inspectionPlot } from '../inspect.mjs';

export const e = escape;
export const size = n => Number(n.toFixed(4));
export const text = (x, y, content, anchor = 'start', cls = '', extra = '') => `<text x="${size(x)}" y="${size(y)}" text-anchor="${anchor}" class="${cls}"${extra ? ` ${extra}` : ''}>${e(content)}</text>`;
export const textBox = (x, y, w, h, content, align = 'start') => `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}" data-va-axis-label=""><div class="q-label-box q-label-${align}" xmlns="http://www.w3.org/1999/xhtml"><bdi>${e(content)}</bdi></div></foreignObject>`;
export const line = (x, y, x2, y2, cls = '') => `<line x1="${size(x)}" y1="${size(y)}" x2="${size(x2)}" y2="${size(y2)}" class="${cls}"/>`;
export const rect = (x, y, w, h, cls = '') => `<rect x="${size(x)}" y="${size(y)}" width="${Math.max(0, size(w))}" height="${Math.max(0, size(h))}" class="${cls}"/>`;
export const hueGroup = (h, body) => `<g data-va-hue="${h.id}">${body}</g>`;
export const atMarker = (h, x, y, s = 12) => marker(h, { x: size(x - s / 2), y: size(y - s / 2), size: s });
export const seriesKey = (hues, labels) => legend(hues.map((hue, i) => ({ hue, label: labels[i] })));
export const dotKey = (hues, labels) => `<ul class="va-legend" aria-label="Series key">${labels.map((label,i)=>
  `<li><svg class="q-chart q-key-dot" width="16" height="16" viewBox="0 0 16 16" data-va-hue="${hues[i].id}" aria-hidden="true">${dot(8,8,i)}</svg><bdi>${e(label)}</bdi></li>`).join('')}</ul>`;
export const note = string => `<p class="q-note">${e(string)}</p>`;
export const widthOf = (str, font = 14) => Array.from(String(str)).reduce((a, c) => a + (/[ .,:il1|]/.test(c) ? .38 : /[MW@%]|[^\x20-\x7e]/.test(c) ? .98 : .66), 0) * font;
export const fits = (str, space, font) => widthOf(str, font) <= space;
export const svg = (w, h, label, body, inspect = {}) => `<svg class="q-chart" role="img" aria-label="${e(label)}" width="${w}" height="${size(h)}" viewBox="0 0 ${w} ${size(h)}" ${inspectionPlot(inspect)}>${body}</svg>`;
export const responsive = draw => `<div class="q-responsive" data-va-inspection><div class="q-narrow">${draw(320, true)}</div><div class="q-wide">${draw(560, false)}</div><div class="q-full">${draw(700, false)}</div></div>`;
export const key = labels => `<ol class="q-key" aria-label="Keyed labels">${labels.map(s => `<li><bdi>${e(s)}</bdi></li>`).join('')}</ol>`;
export function titleLines(measure, max = Infinity) {
  const title = axisName(measure), lines = [];
  let row = '';
  for (const word of title.split(/\s+/)) {
    if (row && !fits(`${row} ${word}`, max, 15)) { lines.push(row); row = word; }
    else row += `${row ? ' ' : ''}${word}`;
  }
  return [...lines, row];
}
export function axisTitle(x, y, measure, anchor = 'start', max) {
  return `<text x="${size(x)}" y="${size(y)}" text-anchor="${anchor}" class="q-axis-title">${titleLines(measure, max).map((s,i)=>`<tspan x="${size(x)}" dy="${i ? 18 : 0}">${e(s)}</tspan>`).join('')}</text>`;
}
export const record = (mark, x, y, series, name, hue, rows, opts = {}) => datum(mark, { x, y, series, name, hue: hue.id, rows, ...opts });
export const reading = (axis, v) => [axis.label, v, axis.unit];

export function dot(x, y, index = 0) {
  x = size(x); y = size(y);
  const polygon = offsets => `<polygon class="q-dot-mark" points="${offsets.map(([dx,dy]) => `${x+dx},${y+dy}`).join(' ')}"/>`;
  switch (index % 4) {
    case 1: return `<rect class="q-dot-mark" x="${x-5}" y="${y-5}" width="10" height="10" rx="1"/>`;
    case 2: return polygon([[0,-7],[7,0],[0,7],[-7,0]]);
    case 3: return polygon([[0,-7],[7,4],[-7,4]]);
    default: return `<circle class="q-dot-mark" cx="${x}" cy="${y}" r="5.5"/>`;
  }
}

// Round outward to a 1, 2, 2.5, 5, 10 sequence. Integer counts can request whole ticks.
export function nice(values, { zero = false, divisions = 5, integer = false } = {}) {
  let [lo, hi] = zero ? zeroDomain(values) : [Math.min(...values), Math.max(...values)];
  if (hi === lo) {
    const pad = Math.abs(lo) * .1 || 1;
    lo -= pad; hi += pad;
  }
  const rough = (hi - lo) / divisions;
  const base = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(integer ? 1 : 0, base * [1, 2, 2.5, 5, 10].find(m => m + 1e-12 >= rough / base));
  const from = Math.floor(lo / step + 1e-9);
  const to = Math.ceil(hi / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => Number(((i + from) * step).toPrecision(14)));
  return { domain: [ticks[0], ticks.at(-1)], ticks };
}

export function horizontalAxis(values, left, right, top, bottom, { grid = true, domain: explicit, ticks: choose, ...opts } = {}) {
  const { domain, ticks } = explicit ? { domain: explicit, ticks: choose } : nice(values, opts);
  const scale = linearScale(domain, [left, right]);
  return { scale, ticks, markup: (grid ? ticks.map(t => line(scale(t), top, scale(t), bottom, opts.zero && t === 0 ? 'q-base' : 'q-grid')).join('') : '') +
    `<g transform="translate(${left} ${bottom})">${axis(t => scale(t) - left, ticks, { length: right - left })}</g>` };
}
export function verticalAxis(values, left, right, top, bottom, opts = {}) {
  const { domain, ticks } = nice(values, opts);
  const scale = linearScale(domain, [bottom, top]);
  return { scale, ticks, markup: ticks.map(t => line(left, scale(t), right, scale(t), opts.zero && t === 0 ? 'q-base' : 'q-grid')).join('') +
    `<g transform="translate(${left} ${top})">${axis(t => scale(t) - top, ticks, { orientation: 'left', length: bottom - top })}</g>` };
}

export function chartStyles(id, extra = '') {
  return (String.raw`
& .q-responsive { container-type: inline-size; max-width: 750px; margin-inline: auto; }
& :is(.q-wide,.q-full) { display: none; }
@container (450px <= width < 660px) {
  & .q-narrow { display: none; }
  & .q-wide { display: block; }
}
@container (min-width: 660px) {
  & .q-narrow { display: none; }
  & .q-full { display: block; }
}
& .q-chart { width: 100%; height: auto; display: block; overflow: visible; direction: ltr; }
& .q-chart text { fill: var(--va-ink-3); font: 14px var(--va-sans); font-variant-numeric: lining-nums tabular-nums; }
& .q-chart :is(.q-axis-title,.q-value,.q-strong) { fill: var(--va-ink); font-weight: 650; }
& .q-chart .q-axis-title { font-size: 15px; }
& .q-chart .q-value { font-weight: 600; }
& .q-chart :is(.q-grid,.q-base,.q-axis,.va-axis path) { vector-effect: non-scaling-stroke; }
& .q-chart .q-grid { stroke: var(--va-grid); stroke-width: 1; }
& .q-chart :is(.q-axis,.q-base,.va-axis path) { stroke: var(--va-ink-2); stroke-width: 1.5; stroke-linecap: round; }
& .q-chart .q-base { stroke-width: 2; }
& .q-chart .q-bar { fill: var(--va-hue-mark); }
& .q-chart .q-edge { fill: none; stroke: var(--va-hue-ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
& .q-chart .q-outline { fill: var(--va-hue-tint); stroke: var(--va-hue-ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
& .q-chart .q-ink { fill: var(--va-hue-ink); }
& .q-chart .q-paper { fill: var(--va-paper); }
& .q-chart .q-trace { fill: none; stroke: var(--va-hue-mark); stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
& .q-chart .q-tint { fill: var(--va-hue-tint); }
& .q-chart .q-dot-mark { fill: var(--va-hue-mark); stroke: var(--va-paper); stroke-width: 1.1; vector-effect: non-scaling-stroke; }
& .q-label-box { height: 100%; display: flex; align-items: center; font: 14px/1.13 var(--va-sans); color: var(--va-ink-2); overflow-wrap: anywhere; }
& .q-label-end { justify-content: end; text-align: end; }
& .q-label-middle { justify-content: center; text-align: center; }
& :is(.q-note,.q-key,.va-legend) { font-size: 14px; color: var(--va-ink-2); }
& .va-legend { padding: 0; margin: 0 0 10px; }
& .q-chart.q-key-dot { width: 16px; height: 16px; flex: none; }
& .q-key { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.7rem), 1fr)); column-gap: 1.3rem; margin-block: .25rem; }
& + .va-alt table { table-layout: fixed; font-size: 14px; }
@media (forced-colors: active) {
  & .q-chart :is(.q-trace,.q-edge,.q-base,.q-axis,.q-outline,.va-axis path) { stroke: currentColor; }
  & .q-chart :is(.q-paper,.q-tint,.q-outline,.q-bar) { fill: var(--va-paper); }
  & .q-chart :is(.q-bar,.q-dot-mark) { stroke: currentColor; }
  & .q-chart .q-dot-mark { fill: currentColor; }
  & .q-chart text { fill: currentColor; }
}
` + extra).replaceAll('&', `[data-va-kind="${id}"]`);
}
