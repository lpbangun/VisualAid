import { axis, axisName, escape, legend, linearScale, lineStyle, marker, zeroDomain } from '../../drawing.mjs';
import { datum, inspectionPlot } from '../inspect.mjs';

export const e = escape;
export const size = n => Number(n.toFixed(4));
export const text = (x, y, content, anchor = 'start', cls = '', extra = '') => `<text x="${size(x)}" y="${size(y)}" text-anchor="${anchor}" class="${cls}"${extra ? ` ${extra}` : ''}>${e(String(content).replace(/^-(?=\d)/,'−'))}</text>`;
export const textBox = (x, y, w, h, content, align = 'start') => `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}" data-va-axis-label=""><div class="q-label-box q-label-${align}" xmlns="http://www.w3.org/1999/xhtml"><bdi>${e(content)}</bdi></div></foreignObject>`;
export const line = (x, y, x2, y2, cls = '', attrs = '') => `<line x1="${size(x)}" y1="${size(y)}" x2="${size(x2)}" y2="${size(y2)}" class="${cls}"${attrs ? ` ${attrs}` : ''}/>`;
export const rect = (x, y, w, h, cls = '') => `<rect x="${size(x)}" y="${size(y)}" width="${Math.max(0, size(w))}" height="${Math.max(0, size(h))}" class="${cls}"/>`;
export const hueGroup = (h, body) => `<g data-va-hue="${h.id}">${body}</g>`;
export const atMarker = (h, x, y, s = 12) => marker(h, { x: size(x - s / 2), y: size(y - s / 2), size: s });
export const seriesKey = (hues, labels) => legend(hues.map((hue, i) => ({ hue, label: labels[i] })));
export const dotKey = (hues, labels, {trace=false}={}) => `<ul class="va-legend" aria-label="Series key">${labels.map((label,i)=>{
  const w=trace?36:16;
  return `<li><svg class="q-chart ${trace?'q-key-trace':'q-key-dot'}" width="${w}" height="16" viewBox="0 0 ${w} 16" data-va-hue="${hues[i].id}" aria-hidden="true">${trace?line(2,8,w-2,8,'q-trace',`stroke-dasharray="${lineStyle(hues[i])}"`):''}${dot(w/2,8,i)}</svg><bdi>${e(label)}</bdi></li>`;
}).join('')}</ul>`;
export const note = string => `<p class="q-note">${e(string)}</p>`;
// Conservative 650-weight Inter Tight advances, in hundredths of an em.
// Give every digit the largest advance for tabular figures; allow for fallback.
const advances = [23,32,53,63,64,84,65,32,36,36,54,66,33,45,31,37,66,66,66,66,66,66,66,66,66,66,31,32,66,66,66,54,100,72,64,73,71,59,57,74,73,26,55,67,55,90,72,76,63,76,64,64,65,72,72,101,69,70,64,36,37,36,47,46,44,57,61,57,61,58,37,61,61,25,25,56,25,89,60,60,61,61,39,54,37,60,57,83,55,57,55,45,35,45,66];
export const widthOf = (str, font = 14) => Array.from(String(str)).reduce((a,c)=>a+(advances[c.charCodeAt(0)-32] ?? 105),0) * font / 100;
export const fits = (str, space, font) => widthOf(str, font) <= space;
export const svg = (w, h, label, body, inspect = {}) => `<svg class="q-chart" role="img" aria-label="${e(label)}" width="${w}" height="${size(h)}" viewBox="0 0 ${w} ${size(h)}" ${inspectionPlot(inspect)}>${body}</svg>`;
export const responsive = (draw, inline = '') => `<div class="q-responsive" data-va-inspection><div class="q-narrow">${draw(320, true)}</div><div class="q-wide">${draw(560, false)}</div><div class="q-full">${draw(700, false)}</div>${inline}</div>`;
export const key = labels => `<ol class="q-key" aria-label="Keyed labels">${labels.map(s => `<li><bdi>${e(s)}</bdi></li>`).join('')}</ol>`;
export function titleLines(measure, max = Infinity) {
  const title = measure.label.toLowerCase() === measure.unit?.toLowerCase() ? measure.label : axisName(measure), lines = [];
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
export const reading = ({label,unit}, v) => {
  const annotated = !unit || unit==='1' ? /^(.+?) \(([^()]+)\)$/u.exec(label) : null;
  return annotated && /^[-−+]?\d+(?:\.\d+)?$/u.test(String(v)) ? [annotated[1],v,annotated[2]] : [label,v,unit];
};

export const dotGlyph = index => ['circle','square','diamond','triangle'][index % 4];
export function dot(x, y, index = 0, scale = 1) {
  x = size(x); y = size(y);
  const polygon = offsets => `<polygon class="q-dot-mark" points="${offsets.map(([dx,dy]) => `${size(x+dx*scale)},${size(y+dy*scale)}`).join(' ')}"/>`;
  switch (index % 4) {
    case 1: return `<rect class="q-dot-mark" x="${x-5*scale}" y="${y-5*scale}" width="${10*scale}" height="${10*scale}" rx="1"/>`;
    case 2: return polygon([[0,-7],[7,0],[0,7],[-7,0]]);
    case 3: return polygon([[0,-6],[7,6],[-7,6]]);
    default: return `<circle class="q-dot-mark" cx="${x}" cy="${y}" r="${5.5*scale}"/>`;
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

export function tightAxis(values, opts = {}) {
  const rounded = nice(values, opts);
  const domain = opts.zero ? zeroDomain(values) : [Math.min(...values), Math.max(...values)];
  if (domain[0] === domain[1]) return rounded;
  return { domain, ticks: rounded.ticks.filter(t=>t>=domain[0] && t<=domain[1]) };
}
export function horizontalAxis(values, left, right, top, bottom, { grid = true, tight = false, domain: explicit, ticks: choose, ...opts } = {}) {
  const { domain, ticks } = explicit ? { domain: explicit, ticks: choose } : (tight ? tightAxis : nice)(values, opts);
  const scale = linearScale(domain, [left, right]);
  return { scale, ticks, markup: (grid ? ticks.map(t => line(scale(t), top, scale(t), bottom, opts.zero && t === 0 ? 'q-base' : 'q-grid')).join('') : '') +
    `<g transform="translate(${left} ${bottom})">${axis(t => scale(t) - left, ticks, { length: right - left }).replace(/>(-)(?=\d)/g,'>−')}</g>` };
}
export function verticalAxis(values, left, right, top, bottom, opts = {}) {
  const { domain, ticks } = opts.domain ? {domain:opts.domain,ticks:opts.ticks} : (opts.tight ? tightAxis : nice)(values, opts);
  const scale = linearScale(domain, [bottom, top]);
  return { scale, ticks, markup: ticks.filter(t=>!opts.skipBottom || t!==domain[0]).map(t => line(left, scale(t), right, scale(t), opts.zero && t === 0 ? 'q-base' : 'q-grid')).join('') +
    `<g transform="translate(${left} ${top})">${axis(t => scale(t) - top, ticks, { orientation: 'left', length: bottom - top, tickSize: 9 }).replace(/>(-)(?=\d)/g,'>−')}</g>` };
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
& .q-chart.q-key-trace { width:36px; height:16px; flex:none; }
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
