import { axis, directLabels, escape, linearScale } from '../../drawing.mjs';
import { inspection } from '../presentation.mjs';

export const n = v => Number(v.toFixed(3));
export const short = v => String(Number(v.toPrecision(4))).replace('-', '−');
export const paint = hue => hue ? `var(--va-${hue.id}-mark)` : 'var(--va-hue-mark)';
export const tint = hue => hue ? `var(--va-${hue.id}-tint)` : 'var(--va-hue-tint)';

export function stylesFor(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .space-figure { container-type: inline-size; direction: ltr; }
${s} .space-svg { display: block; inline-size: 100%; block-size: auto; overflow: hidden; color: var(--va-ink); }
${s} :is(.space-narrow, .space-medium) { display: none; }
@container (width < 700px) {
  ${s} .space-wide { display: none; }
  ${s} .space-medium { display: block; }
}
@container (width < 490px) {
  ${s} .space-medium { display: none; }
  ${s} .space-narrow { display: block; }
}
${s} .space-svg text { font: 16px 'Inter Tight', system-ui, sans-serif; fill: var(--va-ink); }
${s} .space-narrow .space-svg text { font-size: 13px; }
${s} .space-svg .va-axis text { font-family: 'JetBrains Mono', ui-monospace, monospace; fill: var(--va-ink-2); font-variant-numeric: tabular-nums; }
${s} .space-svg .space-direct { font-weight: 500; paint-order: stroke; stroke: var(--va-paper); stroke-width: 4; stroke-linejoin: round; }
${s} .space-mark { stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
${s} .space-grid { stroke: var(--va-grid); }
${s} :is(.space-grid,.space-origin,.va-axis path) { shape-rendering: crispEdges; }
${s} .space-meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem 1rem; color: var(--va-ink-3); font-size: .82rem; }
${s} .space-meta b { color: var(--va-ink); }
${s} .space-keys { display: flex; flex-wrap: wrap; gap: .35rem .6rem; margin-block: .35rem 0; }
${s} .space-key { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: .24rem; min-inline-size: 24px; min-block-size: 24px; max-inline-size: 100%; color: var(--va-ink-2); font-size: .83rem; }
${s} .space-key > bdi { grid-column: 2; }
${s} .space-key:is(:hover,:focus-visible) { text-decoration:underline; text-underline-offset:.18em; }
${s} .space-tip { grid-column: 1 / -1; max-inline-size: 24rem; }
${inspection(s, '.space-key', '.space-tip')}
${s} .space-omissions { font-size: .83rem; color: var(--va-ink-3); }
${s} .va-table { font-size: .82rem; }
@media (forced-colors: active) {
  ${s} .space-svg :is(.space-mark, .space-leader, .space-origin) { stroke: currentColor; }
  ${s} .space-svg text, ${s} .space-svg .va-axis text { fill: currentColor; }
  ${s} .space-svg .space-direct { stroke: none; }
}`;
}

export function figure(draw, { before = '', after = '' } = {}) {
  const variant = (w, variant) => {
    const { h, body, key = [], controls = '' } = draw(w);
    return `<div class="space-${variant}"><svg xmlns="http://www.w3.org/2000/svg" class="space-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>${controls}${key.length ? `<p class="space-omissions">${key.map(escape).join(' · ')}</p>` : ''}</div>`;
  };
  return `<div class="space-figure">${before}${variant(960, 'wide')}${variant(560, 'medium')}${variant(288, 'narrow')}${after}</div>`;
}

export const meta = (a, b = '') => `<div class="space-meta"><b>${escape(a)}</b>${b ? `<span>${escape(b)}</span>` : ''}</div>`;
export function detailKeys(entries) {
  return entries.length ? `<div class="space-keys">${entries.map(({ label, detail, icon = '' }) =>
    `<span class="space-key" role="group" tabindex="0" aria-label="${escape(`${label}: ${detail}`)}">${icon}<bdi>${escape(label)}</bdi><span class="space-tip" aria-hidden="true">${escape(detail)}</span></span>`).join('')}</div>` : '';
}

export function padded(values, fraction = .12) {
  const lo = Math.min(...values), hi = Math.max(...values);
  const width = hi - lo || Math.max(1, Math.abs(lo) * .02);
  const pad = width * fraction;
  return [lo - pad, hi + pad];
}

export function ticks([lo, hi], count) {
  const raw = (hi - lo) / count;
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find(v => v * base >= raw * (1 - 1e-12)) ?? 10) * base;
  const start = Math.ceil(lo / step - 1e-10), end = Math.floor(hi / step + 1e-10);
  return Array.from({ length: end - start + 1 }, (_, i) => Number(((start + i) * step).toPrecision(12)));
}

const extend = (d, target) => {
  const diff = (target - (d[1] - d[0])) / 2;
  return diff > 0 ? [d[0] - diff, d[1] + diff] : d;
};

export function plane(w, xDomain, yDomain, { equal = false, fit = false, grid = true, xTitle = '', yTitle = '', h = w < 400 ? 260 : w < 700 ? 345 : 500 } = {}) {
  let l = w < 400 ? 48 : 75, r = w - (w < 400 ? 22 : 30), t = 20, b = h - (xTitle ? 57 : 36);
  if (yTitle) l += 13;
  if (equal) {
    const xSize = xDomain[1] - xDomain[0], ySize = yDomain[1] - yDomain[0];
    const pxUnit = Math.min((r - l) / xSize, (b - t) / ySize);
    if (fit) {
      const offsetX = ((r - l) - xSize * pxUnit) / 2, offsetY = ((b - t) - ySize * pxUnit) / 2;
      l += offsetX; r -= offsetX; t += offsetY; b -= offsetY;
    } else {
      xDomain = extend(xDomain, (r - l) / pxUnit);
      yDomain = extend(yDomain, (b - t) / pxUnit);
    }
  }
  const dx = r - l, dy = b - t;
  const xs = linearScale(xDomain, [l, r]), ys = linearScale(yDomain, [b, t]);
  const x = v => n(Math.max(-1e5, Math.min(1e5, xs(v)))), y = v => n(Math.max(-1e5, Math.min(1e5, ys(v))));
  const pos = (a, b) => [x(a), y(b)];
  const xt = ticks(xDomain, w < 400 ? 4 : 7), yt = ticks(yDomain, w < 400 ? 4 : 6);
  const frame = `<rect x="${l}" y="${t}" width="${dx}" height="${dy}" rx="2" fill="var(--va-paper-2)" stroke="var(--va-grid)"/>` +
    (grid ? `<path class="space-grid" fill="none" d="${xt.map(v => `M${x(v)} ${t}V${b}`).join(' ')} ${yt.map(v => `M${l} ${y(v)}H${r}`).join(' ')}"/>` : '') +
    `<path class="space-origin" fill="none" stroke="var(--va-rule)" stroke-width="1.4" d="${xDomain[0] < 0 && 0 < xDomain[1] ? `M${x(0)} ${t}V${b}` : ''} ${yDomain[0] < 0 && 0 < yDomain[1] ? `M${l} ${y(0)}H${r}` : ''}"/>` +
    `<g transform="translate(${l} ${b})">${axis(v => x(v) - l, xt, { length: dx })}</g>` +
    `<g transform="translate(${l} ${t})">${axis(v => y(v) - t, yt, { orientation: 'left', length: dy })}</g>` +
    (xTitle ? `<text class="space-axis-title" x="${n((l+r)/2)}" y="${h-8}" text-anchor="middle">${escape(xTitle)}</text>` : '') +
    (yTitle ? `<text class="space-axis-title" transform="translate(${fit ? Math.max(15, n(l-45)) : 15} ${n((t+b)/2)}) rotate(-90)" text-anchor="middle">${escape(yTitle)}</text>` : '');
  const clip = body => `<svg x="${l}" y="${t}" width="${dx}" height="${dy}" viewBox="${l} ${t} ${dx} ${dy}" overflow="hidden">${body}</svg>`;
  return { w, h, l, r, t, b, x, y, pos, frame, clip, xDomain, yDomain };
}

export const line = (a, b, stroke = paint(), dash = 'none', width = 2) => `<path class="space-mark" d="M${a.join(' ')}L${b.join(' ')}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
export function arrow(a, b, stroke = paint(), dash = 'none', width = 2, head = 8) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!length) return dot(...a, 2.5, stroke, 'var(--va-paper)');
  const ux = (b[0] - a[0]) / length, uy = (b[1] - a[1]) / length;
  const d = Math.min(head, length * .55), half = d * .49;
  const p = [n(b[0] - d * ux + half * uy), n(b[1] - d * uy - half * ux)];
  const q = [n(b[0] - d * ux - half * uy), n(b[1] - d * uy + half * ux)];
  return `${line(a, b, stroke, dash, width)}<path class="space-mark" d="M${p.join(' ')}L${b.join(' ')}L${q.join(' ')}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
}
export function dot(x, y, r = 4, stroke = paint(), fill = stroke) {
  return `<circle class="space-mark" cx="${x}" cy="${y}" r="${r}" stroke="${stroke}" fill="${fill}" stroke-width="1.6"/>`;
}
export function label(x, y, value, anchor = 'start') {
  return `<text class="space-direct" x="${x}" y="${y}" text-anchor="${anchor}">${escape(value)}</text>`;
}

// Place semantic labels beside their anchors. Keep names and coordinates
// visible below the plot when the direct label cannot fit.
export function labelMarks(entries, w, h, { obstacles = [], gap = 5, padding = 4, underlineLeader = false } = {}) {
  const font = w < 400 ? 13 : 16;
  const full = entries.map(m => ({ ...m, width: [...m.label].length * font * .64 + 4, height: font + 3 }));
  const placed = [];
  const place = entry => {
    // Don't place one label on another mark. Coincident anchors may share space
    // but still receive separate labels where room permits.
    const avoid = entries.filter(other => Math.hypot(other.x - entry.x, other.y - entry.y) > 3)
      .map(m => ({ x: m.x - 3, y: m.y - 3, width: 6, height: 6 }));
    const box = directLabels([entry], { width: w - padding, height: h, gap, clearance: 3, diagonal: true,
      obstacles: [...obstacles, { x: 0, y: 0, width: padding, height: h }, ...avoid, ...placed] }).placed[0];
    if (box) placed.push(box);
    return Boolean(box);
  };
  const omitted = full.filter(m => !place(m));

  const body = placed.map(m => {
    const a = m.anchor, x = Math.max(m.x, Math.min(a[0], m.x + m.width));
    const y = underlineLeader ? m.y + m.height : Math.max(m.y, Math.min(a[1], m.y + m.height));
    return `<path class="space-leader" d="M${a.join(' ')}L${x} ${y}" stroke="var(--va-rule)" fill="none"/>${label(m.x + 1, m.y + font, m.label)}`;
  }).join('');
  const key = omitted.map(m => `${m.label}${m.position ? ` ${m.position}` : ' (see text alternative)'}`);
  return { body, key, boxes: placed };
}

export const tickObstacle = p => [{ x: 0, y: p.t, width: p.l - 4, height: p.b - p.t }, { x: 0, y: p.b + 3, width: p.w, height: p.h - p.b - 3 }];