import { escape, marker } from '../../drawing.mjs';
import { datum, inspectionPlot } from '../inspect.mjs';
import { tokens } from '../../tokens.mjs';

export { mount } from '../inspect.mjs';
export const diagram = (content, label, cls = '') => `<div class="diagram-inspection ${cls}" data-va-inspection data-va-inspect-lane aria-label="${escape(label)}">${content}</div>`;
export const domPlot = 'data-va-plot="dom"';
export const svgPlot = inspectionPlot();
export const link = key => `data-va-link="${escape(key)}"`;
export const part = (shape, key, name, rows, options = {}) => datum(shape, { key, name, rows: rows.filter(([, v]) => v != null && v !== ''), hue: 'blue', series: 0, ...options });
export const palette = (i, count = 2) => tokens.hues[count === 1 ? 0 : i % tokens.hues.length];
export const chip = (hue, label) => `<span class="diagram-chip" data-va-hue="${hue.id}">${escape(label)}</span>`;
export const glyph = hue => `<svg class="diagram-glyph" viewBox="0 0 16 16" aria-hidden="true">${marker(hue, { x: 2, y: 2, size: 12 })}</svg>`;
export const stylesFor = id => {
  const s = `[data-va-kind="${id}"] .diagram-inspection`;
  return `
${s} { margin-inline: auto; font: 15px/1.4 var(--va-sans); font-variant-numeric: lining-nums tabular-nums; }
${s} [data-va-link] { cursor: default; }
${s} [data-va-linked] { text-decoration: underline; text-underline-offset: .2em; text-decoration-thickness: 1.5px; }
${s} [data-va-linked].diagram-key-row { outline: 2px solid var(--va-blue-mark); outline-offset: -2px; background: var(--va-blue-tint); }
${s} .diagram-key { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 4px; grid-template-columns: repeat(auto-fit,minmax(min(100%, 16rem),1fr)); }
${s} .diagram-key-row { display: flex; align-items: baseline; gap: 8px; padding: 5px 7px; min-block-size: 28px; border-radius: 6px; overflow-wrap: anywhere; }
${s} .diagram-key-row bdi { min-inline-size: 0; }
${s} .diagram-key-row strong { font-weight: 650; }
${s} .diagram-glyph { display: inline-block; height: 16px; width: 16px; flex: none; vertical-align: -.16em; }
${s} .diagram-chip { display: inline-grid; place-items: center; min-inline-size: 24px; block-size: 24px; padding-inline: 3px; flex: none; border: 1px solid var(--va-hue-mark); border-radius: 6px; color: var(--va-hue-ink); background: var(--va-hue-tint); font-size: 14px; font-weight: 650; }
@media (max-width:450px) {
  ${s} { font-size: 14px; }
}
@media (forced-colors:active) {
  ${s} :is([data-va-linked], [data-va-focused], .diagram-chip) { outline-color: currentColor; }
}`;
};
