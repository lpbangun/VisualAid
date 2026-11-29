import { axis, axisName, escape, legend, linearScale, marker, zeroDomain } from '../../drawing.mjs';


export const e = escape;
export const size = n => Number(n.toFixed(4));
export const title = text => `<title>${e(text)}</title>`;
export const text = (x, y, content, anchor = 'start', cls = '') => `<text x="${size(x)}" y="${size(y)}" text-anchor="${anchor}" class="${cls}">${e(content)}</text>`;
export const textBox = (x, y, w, h, content, align = 'start') => `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><div class="q-label-box q-label-${align}" xmlns="http://www.w3.org/1999/xhtml"><bdi>${e(content)}</bdi></div></foreignObject>`;
export const line = (x, y, x2, y2, cls = '') => `<line x1="${size(x)}" y1="${size(y)}" x2="${size(x2)}" y2="${size(y2)}" class="${cls}"/>`;
export const rect = (x, y, w, h, cls = '') => `<rect x="${size(x)}" y="${size(y)}" width="${Math.max(0, size(w))}" height="${Math.max(0, size(h))}" class="${cls}"/>`;
// Square baseline, rounded data end. The radius is capped for short bars.
export function barEnd(base, end, across, thickness, vertical = false, cls = 'q-bar', radius = 4) {
  const direction = Math.sign(end - base), length = Math.abs(end - base);
  const r = Math.min(radius, length, thickness / 2);
  const at = (along, cross) => {
    const a = size(base + direction * along), b = size(across + cross);
    return vertical ? `${b} ${a}` : `${a} ${b}`;
  };
  return `<path class="${cls}" d="M${at(0,0)} L${at(length-r,0)} Q${at(length,0)} ${at(length,r)} L${at(length,thickness-r)} Q${at(length,thickness)} ${at(length-r,thickness)} L${at(0,thickness)}Z"/>`;
}
export const hueGroup = (h, body) => `<g data-va-hue="${h.id}">${body}</g>`;
export const atMarker = (h, x, y, s = 12) => marker(h, { x: size(x - s / 2), y: size(y - s / 2), size: s });
export const seriesKey = (hues, labels) => legend(hues.map((hue, i) => ({ hue, label: labels[i] })));
export const note = string => `<p class="q-note">${e(string)}</p>`;
export const axesHead = (primary, secondary) => `<div class="q-head"><bdi>${e(axisName(primary))}</bdi>${secondary ? `<span>by <bdi>${e(axisName(secondary))}</bdi></span>` : ''}</div>`;
export const widthOf = (str, font = 13) => Array.from(str).reduce((a, c) => a + (/[^\u0020-\u007e]/u.test(c) ? 1 : /[ .,:il1|]/.test(c) ? .37 : /[MW@%]/.test(c) ? .9 : .69), 0) * font;
export const fits = (str, space, font) => widthOf(str, font) <= space;
export const svg = (w, h, label, body) => {
  const k = w === 600 ? 960 / w : 1;
  return `<svg class="q-chart" role="group" aria-label="${e(label)}" width="${w*k}" height="${size(h*k)}" viewBox="0 0 ${w*k} ${size(h*k)}">${k === 1 ? body : `<g transform="scale(${k})">${body}</g>`}</svg>`;
};
export const responsive = draw => `<div class="q-responsive"><div class="q-narrow">${draw(256, true)}</div><div class="q-wide">${draw(600, false)}</div></div>`;
export const key = labels => `<ol class="q-key" aria-label="Numbered labels">${labels.map(s => `<li><bdi>${e(s)}</bdi></li>`).join('')}</ol>`;

// Round outward to a 1, 2, 2.5, 5, 10 sequence. Integer counts can request whole ticks.
export function nice(values, { zero = false, divisions = 5, integer = false } = {}) {
  let [lo, hi] = zero ? zeroDomain(values) : [Math.min(...values), Math.max(...values)];
  if (hi === lo) {
    const pad = Math.abs(lo) * .1 || 1;
    lo -= pad; hi += pad;
  }
  const rough = (hi - lo) / divisions;
  const base = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(integer ? 1 : 0, base * [1, 2, 2.5, 5, 10].find(m => m >= rough / base));
  const from = Math.floor(lo / step + 1e-9);
  const to = Math.ceil(hi / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => Number(((i + from) * step).toFixed(10)));
  return { domain: [ticks[0], ticks.at(-1)], ticks };
}

export function horizontalAxis(values, left, right, top, bottom, opts) {
  const { domain, ticks } = nice(values, opts);
  const scale = linearScale(domain, [left, right]);
  return { scale, ticks, markup: ticks.map(t => line(scale(t), top, scale(t), bottom, t === 0 ? 'q-base' : 'q-grid')).join('') +
    `<g transform="translate(${left} ${bottom})">${axis(t => scale(t) - left, ticks, { length: right - left })}</g>` };
}
export function verticalAxis(values, left, right, top, bottom, opts) {
  const { domain, ticks } = nice(values, opts);
  const scale = linearScale(domain, [bottom, top]);
  return { scale, ticks, markup: ticks.map(t => line(left, scale(t), right, scale(t), t === 0 ? 'q-base' : 'q-grid')).join('') +
    `<g transform="translate(${left} ${top})">${axis(t => scale(t) - top, ticks, { orientation: 'left', length: bottom - top })}</g>` };
}

// One focus stop per legible region, not one per tiny glyph. Paint the tooltip
// in reserved space beneath the axes; it does not obscure neighbouring marks.
export function target({ x, y, w, h }, label, width, tipY, tipH = 40) {
  return `<g class="q-target" tabindex="0" role="group" aria-label="${e(label)}">${title(label)}${rect(x, y, w, h, 'q-hit')}<foreignObject class="q-tip" x="2" y="${tipY}" width="${width - 4}" height="${tipH}" aria-hidden="true"><div xmlns="http://www.w3.org/1999/xhtml"><bdi>${e(label)}</bdi></div></foreignObject></g>`;
}

// All visual rules are prefixed with their owning kind, including container and
// forced-colour rules. Paint is sourced solely from the catalog tokens.
export function chartStyles(id, extra = '') {
  return (String.raw`
& .q-responsive { container-type: inline-size; }
& .q-wide { display: none; }
@container (min-width: 490px) {
  & .q-narrow { display: none; }
  & .q-wide { display: block; }
}
& .q-chart { width: 100%; height: auto; display: block; overflow: visible; direction: ltr; }
& .q-chart text { fill: var(--va-ink-2); font: 13px 'Inter Tight', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
& .q-chart .va-axis text, & .q-chart .q-value { font: 12px 'JetBrains Mono', ui-monospace, monospace; }
& .q-chart .q-value-inside { paint-order: stroke; stroke: var(--va-paper); stroke-width: 3px; stroke-linejoin: round; }
& .q-chart .q-small { font-size: 12px; }
& .q-chart .q-strong { font-weight: 550; }
& .q-chart :is(.q-grid,.q-base,.va-axis path) { shape-rendering: crispEdges; vector-effect: non-scaling-stroke; }
& .q-chart .q-axis-title { font-size: 13px; font-weight: 400; }
& .q-label-box { height: 100%; display: flex; align-items: center; font: 13px/1.12 'Inter Tight', system-ui, sans-serif; color: var(--va-ink-2); overflow-wrap: anywhere; }
& .q-label-end { justify-content: end; text-align: end; }
& .q-label-middle { justify-content: center; text-align: center; }
& .q-chart .q-grid { stroke: var(--va-grid); stroke-width: 1; }
& .q-chart .q-base { stroke: var(--va-ink-3); stroke-width: 1.4; }
& .q-chart .q-bar { fill: var(--va-hue-mark); stroke: var(--va-paper); stroke-width: 2; vector-effect: non-scaling-stroke; }
& .q-chart .q-outline { fill: var(--va-hue-tint); stroke: var(--va-hue-ink); stroke-width: 1.5; }
& .q-chart .q-ink { fill: var(--va-hue-ink); }
& .q-chart .q-paper { fill: var(--va-paper); }
& .q-chart .q-on-mark { fill: var(--va-ink); }
& .q-chart .q-trace { fill: none; stroke: var(--va-hue-mark); stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
& .q-chart .q-edge { fill: none; stroke: var(--va-hue-ink); stroke-width: 1.5; }
& .q-chart .q-tint { fill: var(--va-hue-tint); }
& .q-chart .q-target { outline: none; }
& .q-chart .q-hit { fill: transparent; stroke: none; pointer-events: all; }
& .q-chart .q-tip { visibility: hidden; pointer-events: none; overflow: visible; }
& .q-chart .q-tip > div { background: var(--va-paper-2); color: var(--va-ink-2); border-inline-start: 2px solid var(--va-rule); padding: 3px 6px; font: 12px/1.3 system-ui, sans-serif; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
& .q-chart .q-target:is(:focus-visible, :hover) .q-hit { stroke: var(--va-ink); stroke-width: 2; stroke-dasharray: 4 3; }
& .q-chart .q-target:is(:focus-visible, :hover) .q-tip { visibility: visible; }
& .q-chart:has(.q-target:hover) .q-target:not(:hover) .q-tip { visibility: hidden; }
& .q-head { display: flex; flex-wrap: wrap; column-gap: .38rem; font: 400 1rem/1.4 'Source Serif 4', Georgia, serif; margin-block-end: .7rem; color: var(--va-ink-2); }
& .q-head > span { color: var(--va-muted); }
& .q-note, & .q-key { font-size: .84rem; color: var(--va-ink-2); }
& .va-legend { padding: 0; margin-block: .45rem .3rem; font-size: .84rem; }
& .q-key { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.7rem), 1fr)); column-gap: 1.3rem; margin-block: .25rem; }
& + .va-alt table { table-layout: fixed; font-size: .87rem; }
@media (forced-colors: active) {
  & .q-chart :is(.q-trace, .q-edge, .q-base, .q-outline) { stroke: currentColor; }
  & .q-chart :is(.q-paper, .q-tint, .q-outline) { fill: var(--va-paper); }
  & .q-chart :is(.q-ink, .q-on-mark) { fill: currentColor; }
  & .q-chart .q-bar { fill: none; stroke: currentColor; }
  & .q-chart .q-target:is(:focus-visible, :hover) .q-hit { stroke: currentColor; }
}
` + extra).replaceAll('&', `[data-va-kind="${id}"]`);
}
