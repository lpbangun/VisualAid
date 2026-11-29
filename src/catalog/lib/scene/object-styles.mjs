import { spatialStyles } from '../spatial/styles.mjs';

// Object views keep the full stage width; the key is an aligned part index,
// not a second column that squeezes the drawing at notebook widths.
export function objectStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return spatialStyles(id) + `
${s} .spatial { max-inline-size: 800px; margin-inline: auto; }
${s} .sp-layout { display: grid; gap: 12px; }
${s} .sp-stage { aspect-ratio: 7 / 5; border-color: var(--va-rule); }
${s} .sp-overlay { font: 500 12px/18px 'JetBrains Mono', monospace; min-inline-size: 18px; }
${s} .sp-overlay-leader { border-block-start-color: var(--va-ink-2); }
${s} .sp-kicker { font: 500 12px/1.4 'JetBrains Mono', monospace; letter-spacing: .04em; color: var(--va-hue-ink); }
${s} .sp-index { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 148px), 1fr)); gap: 6px; }
${s} .sp-index :is(button, .sp-passive) { min-block-size: 36px; block-size: 100%; font: 14px/1.35 'Inter Tight', system-ui, sans-serif; }
${s} .sp-controls { gap: 6px 12px; }
${s} :is(.sp-controls, .sp-state-buttons) button { min-block-size: 36px; }
${s} .sp-states { background: var(--va-paper-2); border: 1px solid var(--va-grid); border-inline-start: 3px solid var(--va-hue-mark); padding: 10px; border-radius: 8px; }
${s} :is([data-sp-state-note],[data-sp-detail]) { font: 16px/1.45 'Source Serif 4', Georgia, serif; }
`;
}
