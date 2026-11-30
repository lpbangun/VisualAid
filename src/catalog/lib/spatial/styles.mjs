import { keyRadius } from '../presentation.mjs';

export const spatialStyles = id => `
[data-va-kind="${id}"] .spatial {
  max-inline-size:780px; margin-inline:auto;
  font-size: 14px;
  line-height: 1.4;
}
[data-va-kind="${id}"] .sp-layout {
  display: flex; flex-wrap: wrap; align-items: flex-start; gap: .75rem;
}
[data-va-kind="${id}"] .sp-canvas-column { flex: 4 1 23rem; min-inline-size: 0; }
[data-va-kind="${id}"] .sp-stage {
  position: relative; inline-size: 100%; aspect-ratio: 7 / 5;
  isolation: isolate; border-radius: .45rem; background: var(--va-paper-2);
}
[data-va-kind="${id}"] :is(.sp-static, .sp-canvas, .sp-labels, .sp-inspection) {
  display: block; inline-size: 100%; block-size: 100%; position: absolute; inset: 0; border-radius: inherit;
}
[data-va-kind="${id}"] .sp-canvas { touch-action: none; cursor: grab; }
[data-va-kind="${id}"] .sp-canvas:active { cursor: grabbing; }
[data-va-kind="${id}"] :is(.sp-labels,.sp-inspection) { pointer-events: none; overflow: hidden; }
[data-va-kind="${id}"] .sp-inspection [hidden] { display:none; }
[data-va-kind="${id}"] .sp-layout { display:block; }
[data-va-kind="${id}"] .sp-index { margin-block:6px; }
[data-va-kind="${id}"] [data-va-key-focused] { text-decoration:underline; }
[data-va-kind="${id}"] .sp-overlay {
  position: absolute; font-size: 14px; line-height: 20px; min-inline-size: 1rem;
  text-align: center; white-space: nowrap; color: var(--va-ink); background: var(--va-paper-2);
}
[data-va-kind="${id}"] .sp-index li { padding-inline:4px; }
[data-va-kind="${id}"] .sp-overlay-leader {
  position: absolute; border-block-start: 1px solid var(--va-ink-3); transform-origin: left top;
}
[data-va-kind="${id}"] .sp-key-label { border: 1px solid var(--va-rule); border-radius: 1em; }
[data-va-kind="${id}"] .sp-highlight { outline: 2px solid var(--va-hue-ink); font-weight: 750; }
[data-va-kind="${id}"] .sp-axis-label { font-weight: 750; }
[data-va-kind="${id}"] .sp-axis-text {
  font-size: 14px; fill: var(--va-ink); stroke: var(--va-paper-2); stroke-width: 2px; paint-order: stroke;
}
[data-va-kind="${id}"] .sp-point-text { font-size:14px; fill:var(--va-ink); stroke:var(--va-paper-2); stroke-width:3px; paint-order:stroke; }
[data-va-kind="${id}"] .sp-point-label { font-size:14px; pointer-events:auto; }
[data-va-kind="${id}"] .sp-compact-key { display:none; }
[data-va-kind="${id}"] [data-sp-numbered] .sp-compact-key { display:inline-block; }
[data-va-kind="${id}"] [data-sp-numbered] .sp-point-label { font-size:13px; border:1px solid var(--va-rule); min-inline-size:20px; border-radius:5px; }
[data-va-kind="${id}"] [data-sp-numbered] .sp-stage { aspect-ratio:1; }
[data-va-kind="${id}"] .sp-key-reading { font-variant-numeric:tabular-nums lining-nums; color:var(--va-ink-3); white-space:nowrap; }
[data-va-kind="${id}"] [data-sp-numbered] .sp-index { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); margin-block-start:12px; }
[data-va-kind="${id}"] [data-sp-numbered] .sp-index .sp-passive { display:grid; grid-template-columns:1.3em 16px minmax(0,1fr); align-items:center; }
[data-va-kind="${id}"] [data-sp-numbered] .sp-key-reading { grid-column:3; font-size:13px; }
[data-va-kind="${id}"] .sp-index li { overflow-wrap:anywhere; }
[data-va-kind="${id}"] .sp-key-text { font-size: 14px; font-weight: 700; fill: var(--va-ink); }
[data-va-kind="${id}"] :is(.sp-axis, .sp-route, .sp-contour, .sp-leader, .sp-badge) { vector-effect: non-scaling-stroke; }
[data-va-kind="${id}"] .sp-key { flex: 1 1 8.5rem; min-inline-size: 0; }
[data-va-kind="${id}"] [data-sp-dense] .sp-canvas-column { flex-basis: 21rem; }
[data-va-kind="${id}"] [data-sp-dense] .sp-key { flex-basis: 16rem; }
[data-va-kind="${id}"] [data-sp-dense] .sp-index li { flex-basis: 7.5rem; }
[data-va-kind="${id}"] [data-sp-dense] .sp-index :is(button,.sp-passive) { gap: .2rem; }
[data-va-kind="${id}"] .sp-kicker { display:none;
  color: var(--va-ink-3); font-size: .72rem; font-weight: 750; text-transform: uppercase; letter-spacing: .08em;
  margin: 0 0 .35rem;
}
[data-va-kind="${id}"] .sp-index {
  list-style: none; display: flex; flex-wrap: wrap; gap: .28rem; margin: 0; padding: 0;
}
[data-va-kind="${id}"] .sp-index li { flex: 1 1 8rem; min-inline-size: 0; }
[data-va-kind="${id}"] .sp-index :is(button,.sp-passive) {
  inline-size: 100%; display: flex; align-items: center; gap: .35rem;
  text-align: start; padding: .28rem .4rem; border-radius: ${keyRadius};
}
[data-va-kind="${id}"] .sp-index .sp-passive { background: var(--va-paper-2); }
[data-va-kind="${id}"] .sp-ordinal {
  flex: none; min-inline-size: 1.3em; text-align: center; font-variant-numeric: tabular-nums;
  font-weight: 750; color: var(--va-hue-ink);
}
[data-va-kind="${id}"] .sp-index svg { flex: none; }
[data-va-kind="${id}"] :is(.sp-controls,.sp-state-buttons,.sp-route-key,.sp-axes-key,.sp-group-key) {
  display: flex; flex-wrap: wrap; gap: .4rem .8rem; align-items: center;
}
[data-va-kind="${id}"] .sp-controls { margin-block-start: .55rem; color: var(--va-ink-3); }
[data-va-kind="${id}"] .sp-controls span { flex: 1 1 12rem; font-size: 14px; }
[data-va-kind="${id}"] .sp-index .sp-passive { font-size:14px; }
[data-va-kind="${id}"] .sp-states { margin-block-end: .8rem; border-block-end: 1px solid var(--va-grid); }
[data-va-kind="${id}"] :is(.sp-state-buttons,.sp-index) button[aria-pressed="true"] {
  border-color: var(--va-hue-ink); background: var(--va-hue-tint);
}
[data-va-kind="${id}"] :is(.sp-axes-key,.sp-group-key,.sp-route-key) { font-size: 14px; color: var(--va-ink-3); }
[data-va-kind="${id}"] .sp-axes-key b { margin-inline-end: .2rem; }
[data-va-kind="${id}"] .sp-group-key span { display: inline-flex; gap: .24rem; align-items: center; }
[data-va-kind="${id}"] .sp-formula {
  margin: 0 0 .5rem; padding: .32rem .55rem;
  color: var(--va-ink); font-family:'Source Serif 4',serif; font-size:22px;
}
@media (forced-colors: active) {
  /* Apply the static view immediately; the matchMedia handler updates mount
     state and moves focus on the next event. */
  [data-va-kind="${id}"] .sp-static[hidden] { display: block !important; }
  [data-va-kind="${id}"] .sp-passive[hidden] { display: flex !important; }
  [data-va-kind="${id}"] :is(.sp-canvas,.sp-labels,.sp-controls,.sp-state-buttons,[data-sp-part],[data-sp-detail],[data-sp-state-note]) { display: none !important; }
  [data-va-kind="${id}"] :is(.sp-face,.sp-shade) { fill: none; stroke: currentColor; stroke-width: .65; }
  [data-va-kind="${id}"] .sp-face:not(.sp-surface) { fill: var(--va-paper); }
  [data-va-kind="${id}"] :is(.sp-axis,.sp-route,.sp-contour,.sp-leader,.sp-badge) { stroke: currentColor; }
  [data-va-kind="${id}"] :is(.sp-glyph,.sp-axis-text,.sp-key-text) { fill: currentColor; }
  [data-va-kind="${id}"] .sp-grid { visibility: hidden; }
}
`;
