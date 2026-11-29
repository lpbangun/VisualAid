import { escape, lineStyle, marker } from '../../drawing.mjs';

export const bdi = value => `<bdi>${escape(value)}</bdi>`;
export const svg = (width, height, content, stretch = false) => `<svg class="p-figure" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"${stretch ? ' preserveAspectRatio="none"' : ''} aria-hidden="true" focusable="false">${content}</svg>`;
export const text = (x, y, value, cls = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="middle" dominant-baseline="central">${escape(value)}</text>`;
export const line = (x, y, a, b, cls = 'p-line') => `<path class="${cls}" d="M ${x} ${y} L ${a} ${b}"/>`;
export const path = (d, cls = 'p-line') => `<path class="${cls}" d="${d}"/>`;
export const dot = (x, y, r, cls = 'p-node') => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
export const title = value => `<title>${escape(value)}</title>`;
export const flag = (x, y, hue, size = 14) => marker(hue, { size, x: x - size / 2, y: y - size / 2 });
export const dash = hue => `stroke-dasharray="${lineStyle(hue)}"`;
export const block = (x, y, w, h, cls = 'p-node', r = 5) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
export const arrow = (x, y, dx, dy, cls = 'p-tip') => {
  const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
  const bx = x - 9 * ux, by = y - 9 * uy;
  return `<path class="${cls}" d="M ${x} ${y} L ${bx + 4 * uy} ${by - 4 * ux} L ${bx - 4 * uy} ${by + 4 * ux} Z"/>`;
};

// Conservative for system fonts; long or complex labels retain their full text in the key.
export const fits = (label, width, size = 17) => !/[\p{Default_Ignorable_Code_Point}\r\n]/u.test(label) &&
  [...label].reduce((w, c) => w + (/[ilI1 .',:;]/.test(c) ? .45 : /[MW@%]/.test(c) ? 1.04 : /[\x20-\x7e]/.test(c) ? .78 : 1.35), 0) * size <= width;

export function labelLines(label, width, size) {
  if (fits(label, width, size)) return [label];
  const words = label.split(' ');
  for (let split = 1; split < words.length; split++) {
    const lines = [words.slice(0, split).join(' '), words.slice(split).join(' ')];
    if (lines.every(line => fits(line, width, size))) return lines;
  }
  return null;
}

export const key = (entries, label = 'Figure key') => `<div role="group" aria-label="${escape(label)}" class="p-key">${entries.map(({ tag, label, note }) =>
  `<div class="p-key-item" tabindex="0"><span class="p-index">${escape(tag)}</span><span>${bdi(label)}</span><span class="p-detail">${bdi(note)}</span></div>`).join('')}</div>`;
export const numbered = parts => parts.map(({ label, description }, i) => ({ tag: i + 1, label, note: description }));

export function visualStyles(id, extra = '') {
  const s = `[data-va-kind="${id}"]`;
  return `${s} .p-figure { display: block; inline-size: 100%; max-inline-size: 34rem; block-size: auto; margin-inline: auto; overflow: visible; direction: ltr; }
${s} .p-figure text { fill: var(--va-ink); font: 600 16px system-ui, sans-serif; }
${s} .p-figure .p-small { font-size: 13px; }
${s} .p-figure .p-direct { font-size: 14px; }
${s} .p-figure .p-ordinal { font-size: 15px; font-variant-numeric: tabular-nums; }
${s} .p-line, ${s} .p-quiet { fill: none; stroke: var(--va-hue-mark); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
${s} .p-quiet { stroke: var(--va-rule); stroke-width: 1.4; }
${s} .p-tip { fill: var(--va-hue-mark); }
${s} .p-node, ${s} .p-paper { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.6; }
${s} .p-paper { fill: var(--va-paper); stroke: var(--va-rule); }
${s} .p-key { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr)); gap: .3rem .8rem; margin-block: .65rem 0; }
${s} .p-key-item { display: grid; grid-template-columns: auto 1fr; align-content: start; align-items: baseline; min-block-size: 24px; gap: .1rem .45rem; position: relative; font-size: .875rem; }
${s} .p-index { display: inline-grid; place-items: center; min-inline-size: 1.4em; font-weight: 700; color: var(--va-hue-ink); }
${s} .p-detail { display: none; grid-column: 1 / -1; color: var(--va-ink); border-inline-start: 2px solid var(--va-rule); padding-inline-start: .45rem; overflow-wrap: anywhere; }
${s} .p-key-item:is(:hover, :focus) .p-detail { display: block; }
${s} label.p-control { display: flex; flex-wrap: wrap; gap: .35rem .75rem; align-items: center; font-weight: 650; font-size: .9rem; margin-block: 0 .65rem; }
${s} select { font: inherit; min-block-size: 32px; min-inline-size: 24px; max-inline-size: 100%; color: var(--va-ink); background: var(--va-paper-2); border: 1px solid var(--va-rule); border-radius: .25rem; padding-inline: .35rem; }
${s} select:focus-visible { outline: 2px solid var(--va-ink); outline-offset: 2px; }
@media (forced-colors: active) {
  ${s} .p-line, ${s} .p-quiet, ${s} .p-node, ${s} .p-paper { stroke: currentColor; }
  ${s} .p-node, ${s} .p-paper { fill: var(--va-paper); }
  ${s} .p-figure text, ${s} .p-tip { fill: currentColor; }
  ${s} .p-detail, ${s} select { border-color: currentColor; }
}
${extra.replaceAll('&', s)}`;
}
