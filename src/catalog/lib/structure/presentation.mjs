import { escape } from '../../drawing.mjs';

export const text = value => `<bdi>${escape(value)}</bdi>`;
export const svg = (width, height, body, className = '') =>
  `<svg class="st-svg ${className}" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">${body}</svg>`;

// Detail is supplementary, never the only equivalent. Keep the same string in alt.
export const observation = (label, note, { prefix = '', className = '', accessibleLabel = label } = {}) =>
  note ? `<div class="st-observation ${className}" role="group" tabindex="0" aria-label="${escape(`${accessibleLabel}: ${note}`)}"><div class="st-observation-title">${prefix}${text(label)}</div><div class="st-note" aria-hidden="true">${text(note)}</div></div>` :
    `<div class="st-observation ${className}"><div class="st-observation-title">${prefix}${text(label)}</div></div>`;

export const badge = value => `<span class="st-badge" aria-hidden="true">${escape(value)}</span>`;
export const keyLabel = (x, y, value) => `<text x="${x}" y="${y}" class="st-svg-label" text-anchor="middle" dominant-baseline="central">${escape(value)}</text>`;

export function arrow(x, y, dx, dy, size = 7) {
  const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
  const bx = x - ux * size, by = y - uy * size, w = size * .48;
  return `<path class="st-arrow" d="M ${x} ${y} L ${bx - uy * w} ${by + ux * w} L ${bx + uy * w} ${by - ux * w} Z"/>`;
}

export const scoped = (id, css) => css.replaceAll('$', `[data-va-kind="${id}"]`);
export const common = id => scoped(id, `
$ .st-svg { display: block; inline-size: 100%; block-size: auto; margin-inline: auto; color: var(--va-ink); }
$ .st-svg-label { fill: currentColor; font: 700 14px system-ui, sans-serif; }
$ .st-arrow { fill: currentColor; }
$ .st-observation { min-block-size: 24px; padding: .25rem .35rem; border-radius: .18rem; }
$ .st-observation[tabindex]:is(:hover, :focus-visible) { background: var(--va-paper-2); }
$ .st-observation-title { display: flex; gap: .45rem; align-items: baseline; }
$ .st-note { display: none; font-size: .82rem; line-height: 1.4; color: var(--va-ink-3); padding-block: .2rem; }
$ .st-observation:is(:hover, :focus-visible) > .st-note { display: block; }
$ .st-badge { display: inline-grid; flex: none; place-items: center; min-inline-size: 1.55rem; min-block-size: 1.55rem; padding-inline: .15rem; border: 1px solid var(--va-hue-mark); border-radius: .22rem; background: var(--va-hue-tint); color: var(--va-hue-ink); font: 700 .76rem/1 system-ui, sans-serif; font-variant-numeric: tabular-nums; }
@media (forced-colors: active) {
  $ .st-badge { border-color: currentColor; }
}
`);
