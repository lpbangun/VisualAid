import { hueById, tokens } from './tokens.mjs';

export const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const formatValue = (value, unit = '1') => `${Object.is(value, -0) ? 0 : value}${unit === '1' || unit === '' ? '' : unit === '%' ? '%' : ` ${unit}`}`;
export const axisName = ({ label, unit }) => unit && unit !== '1' ? `${label} (${unit})` : label;

export function seriesHues(familyHue, count, { scatter = false } = {}) {
  const start = tokens.hues.findIndex(h => h.id === familyHue);
  if (start < 0 || !Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('Use a family hue and one to four series.');
  const checked = scatter && count > 1 ? tokens.allPairsSets[Math.max(count, 3)] : null;
  const offset = checked?.includes(familyHue) ? checked.indexOf(familyHue) : 0;
  return Array.from({ length: count }, (_, i) => checked ? hueById[checked[(offset + i) % checked.length]] : tokens.hues[(start + i) % tokens.hues.length]);
}
export const lineStyle = hue => hue.dash === 'solid' ? 'none' : hue.dash;

const shapes = {
  square: '<rect x="2" y="2" width="12" height="12" rx="1"/>',
  chevron: '<path d="M 4 2 L 13 8 L 4 14 L 6 8 Z"/>',
  diamond: '<path d="M 8 1 L 15 8 L 8 15 L 1 8 Z"/>',
  frame: '<rect x="2.5" y="2.5" width="11" height="11" fill="none" stroke-width="2.5"/>',
  bar: '<rect x="2" y="5.5" width="12" height="5" rx="1"/>',
  hexagon: '<path d="M 4 2 L 12 2 L 15 8 L 12 14 L 4 14 L 1 8 Z"/>',
  circle: '<circle cx="8" cy="8" r="6"/>',
  triangle: '<path d="M 8 1.5 L 15 14 L 1 14 Z"/>',
};
export function marker(hue, { size = 16, x = 0, y = 0 } = {}) {
  if (!hue || hueById[hue.id] !== hue || ![size, x, y].every(Number.isFinite) || size <= 0) throw new TypeError('Use a catalog hue and finite marker geometry.');
  return `<svg class="va-marker" aria-hidden="true" focusable="false" data-va-hue="${hue.id}" width="${size}" height="${size}" x="${x}" y="${y}" viewBox="0 0 16 16">${shapes[hue.glyph]}</svg>`;
}
export function legend(entries) {
  return `<ul class="va-legend" aria-label="Series key">${entries.map(({ hue, label }) => `<li>${marker(hue)} <bdi>${escape(label)}</bdi></li>`).join('')}</ul>`;
}

export function zeroDomain(values) {
  if (!values.length || !values.every(Number.isFinite)) throw new TypeError('Use finite values.');
  const min = Math.min(0, ...values), max = Math.max(0, ...values);
  return [min, max || (min === 0 ? 1 : 0)];
}
export function linearScale([min, max], [start, end]) {
  if (![min, max, start, end].every(Number.isFinite) || !(min < max) || !Number.isFinite(max - min)) throw new RangeError('Use an increasing, finite domain and a finite range.');
  return x => start + (x - min) / (max - min) * (end - start);
}

// SVG axes take explicitly chosen ticks. Tick labels need space outside `length`.
export function axis(scale, ticks, { orientation = 'bottom', length, unit = '1', tickSize = 5, labelOffset = 20 } = {}) {
  if (!['bottom', 'left'].includes(orientation) || !Number.isFinite(length) || length <= 0 || !ticks.every(Number.isFinite)) throw new TypeError('Invalid axis.');
  const bottom = orientation === 'bottom';
  return `<g class="va-axis"><path d="M 0 0 ${bottom ? 'H' : 'V'} ${length}"/>${ticks.map(value => {
    const pos = scale(value);
    return `<g transform="translate(${bottom ? `${pos} 0` : `0 ${pos}`})"><path d="M 0 0 ${bottom ? `V ${tickSize}` : `H ${-tickSize}`}"/><text ${bottom ? `y="${labelOffset}" text-anchor="middle"` : `x="${-tickSize - 3}" dy=".32em" text-anchor="end"`}>${escape(formatValue(value, unit))}</text></g>`;
  }).join('')}</g>`;
}

// Deterministic placement given caller-supplied label boxes (pixels or SVG units).
// Priority is input order. Returned omissions must go in a visible key or note.
export function directLabels(labels, { width, height, gap = 5, clearance = gap, obstacles = [], diagonal = false }) {
  const placed = [], omitted = [];
  const hits = (a, b) => a.x < b.x + b.width + clearance && b.x < a.x + a.width + clearance && a.y < b.y + b.height + clearance && b.y < a.y + a.height + clearance;
  for (const label of labels) {
    const { x, y, width: w, height: h } = label;
    const slots = [[x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y - gap - h], [x - w / 2, y + gap]];
    if (diagonal) slots.push([x+gap,y-gap-h], [x-gap-w,y-gap-h], [x+gap,y+gap], [x-gap-w,y+gap]);
    const slot = slots.map(([x, y]) => ({ x, y, width: w, height: h })).find(a => a.x >= 0 && a.y >= 0 &&
      a.x + w <= width && a.y + h <= height && ![...placed, ...obstacles].some(b => hits(a, b)));
    if (slot) placed.push({ ...label, ...slot, anchor: [x, y] });
    else omitted.push(label);
  }
  return { placed, omitted };
}
