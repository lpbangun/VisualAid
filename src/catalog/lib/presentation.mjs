import { escape } from '../drawing.mjs';

export function segments(label, options) {
  return `<div class="va-segmented" role="group" aria-label="${escape(label)}">${options.map(([value, text], i) => `<label class="va-option"><input type="radio" name="choice" value="${escape(value)}"${i === 0 ? ' checked' : ''}><span>${escape(text)}</span></label>`).join('')}</div>`;
}

export const tickStrip = labels => `<span class="va-ticks" aria-hidden="true">${labels.map(value => `<span>${escape(value)}</span>`).join('')}</span>`;

// Catalog families share neutral readouts and the frame's sizes. Figures may
// position their targets differently, but details should never obscure marks.
export const keyRadius = '.2rem';
export const tickFont = '12px system-ui, sans-serif';
export const focusRing = 'outline: 2px solid var(--va-ink); outline-offset: 2px;';

export const rangeStyles = scope => `
${scope} input[type="range"] { appearance: none; background: transparent; cursor: pointer; min-block-size: 32px; inline-size: 100%; min-inline-size: 0; margin: 0; }
${scope} input[type="range"]:focus-visible { outline:2px solid var(--va-blue-mark); outline-offset:-2px; border-radius:6px; }
${scope} input[type="range"]:focus-visible::-webkit-slider-thumb { box-shadow:0 0 0 2px var(--va-blue-mark); }
${scope} input[type="range"]:focus-visible::-moz-range-thumb { box-shadow:0 0 0 2px var(--va-blue-mark); }
${scope} input[type="range"]::-webkit-slider-runnable-track { background: var(--va-hue-tint); border: 1px solid var(--va-rule); border-radius: 20px; height: 6px; }
${scope} input[type="range"]::-webkit-slider-thumb { appearance: none; background: var(--va-hue-ink); border: 2px solid var(--va-paper); border-radius: 50%; height: 20px; width: 20px; margin-block-start: -8px; }
${scope} input[type="range"]::-moz-range-track { background: var(--va-hue-tint); border: 1px solid var(--va-rule); border-radius: 20px; height: 4px; }
${scope} input[type="range"]::-moz-range-thumb { background: var(--va-hue-ink); border: 2px solid var(--va-paper); border-radius: 50%; height: 16px; width: 16px; }
@media (forced-colors: active) { ${scope} input[type="range"] { appearance: auto; } }
`;

export function inspection(scope, target, detail) {
  return `
${scope} ${detail} { display: none; min-inline-size: 0; padding: .25rem .45rem; border-inline-start: 2px solid var(--va-rule); background: var(--va-paper-2); color: var(--va-ink-2); font-size: .82rem; line-height: 1.4; overflow-wrap: anywhere; }
${scope} ${target}:is(:hover, :focus-visible) ${detail} { display: block; }
@media (forced-colors: active) { ${scope} ${detail} { border-color: currentColor; } }
`;
}
