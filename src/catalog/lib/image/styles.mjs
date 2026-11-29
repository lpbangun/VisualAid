import { focusRing, keyRadius } from '../presentation.mjs';

// The classes are private to this family. Scope every selector to its kind.
export function imageStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .va-img-plate { max-inline-size: min(100%, var(--va-img-limit, 47rem)); margin-inline: auto; }
${s} .va-img-canvas, ${s} .va-img-split { position: relative; isolation: isolate; background: var(--va-paper-2); }
${s} :is(.va-img-canvas,.va-img-split) { max-inline-size: var(--va-img-limit); margin-inline: auto; }
${s} .va-img-annotation-stage { container-type: inline-size; position: relative; }
${s} .va-img-annotated { position: relative; padding-top: var(--va-img-depth); }
${s} .va-img-annotated > img { position: absolute; top: 0; left: var(--va-img-x); margin-block-start: var(--va-img-offset); width: var(--va-img-width); height: auto; }
${s} .va-img-annotated > svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; forced-color-adjust: none; }
${s} .va-img-annotation-stage > [class^="va-img-overlay-"] { display: none; }
${[0,345,420,500,585,690,815,975,1100].map((w,i,a) => `@container (width >= ${w}px)${a[i+1] ? ` and (width < ${a[i+1]}px)` : ''} { ${s} .va-img-annotation-stage > .va-img-overlay-${i} { display:block; } }`).join('\n')}
${s}[data-va-parts-mounted] .va-img-gutter-label { pointer-events: all; cursor: pointer; }
${s} .va-img-gutter-label[data-va-active] rect { fill: var(--va-hue-tint); stroke: var(--va-hue-ink); stroke-width: 1.5; }
${s} .va-img-mark[data-va-active] circle { stroke-width: 3.5; r: 5px; }
${s} .va-img-mark[data-va-active] .va-img-outline > :first-child { stroke-width: 6; }
${s} .va-img-mark[data-va-active] .va-img-outline > :last-child { stroke-width: 2.2; }
${s} [data-va-note][data-va-active] { background: var(--va-hue-tint); }
${s} .va-img-key ul { list-style:none; margin:0; padding: .65rem 0 0; border-block-start:1px solid var(--va-grid); display:grid; gap:.5rem .75rem; grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr)); }
${s} .va-img-key [data-va-note] { padding:.25rem .45rem; }
${s} .va-img-key strong { display:inline-flex; align-items:center; min-height:24px; }
${s} .va-img-key strong:focus-visible { ${focusRing} }
${s} .va-img-part-detail { position:absolute; z-index:1; pointer-events:none; box-sizing:border-box; max-width:min(17rem, 92%); border:1px solid var(--va-hue-ink); border-inline-start:3px solid var(--va-hue-mark); background:var(--va-paper); color:var(--va-ink); padding:.45rem .6rem; font-size:.875rem; }
${s} .va-img-panel-label { margin:.7rem 0 .2rem; padding-block-start:.45rem; border-block-start:1px solid var(--va-grid); color:var(--va-hue-ink); font-size:.8rem; font-weight:650; }
${s} .va-img-unplotted { margin:.25rem 0; color:var(--va-muted); font-size:.85rem; }
${s} .va-img-canvas::after, ${s} .va-img-split::after { content: ''; position: absolute; inset: 0; border: 1px solid var(--va-rule); pointer-events: none; }
${s} .va-img-canvas > img, ${s} .va-img-split img { display: block; width: 100%; height: auto; }
${s} .va-img-canvas > svg, ${s} .va-img-tiles { position: absolute; inset: 0; width: 100%; height: 100%; }
${s} .va-img-credit { display: grid; gap: .06rem; padding-block: .55rem .25rem; color: var(--va-muted); font-size: .8rem; overflow-wrap:anywhere; }
${s} .va-img-credit > span { min-width: 0; }
${s} .va-img-lane { font-weight: 700; color: var(--va-hue-ink); }
${s} a { color: var(--va-hue-ink); outline-offset: 2px; display: inline-block; min-height: 24px; min-width: 24px; }
${s} a:focus-visible { ${focusRing} }
${s} .va-img-description { color: var(--va-ink-2); font-size: 1rem; margin-block: .65rem 1rem; }
${s} :is(.va-img-numbered, .va-img-key ol, .va-img-strip) { list-style: none; padding: 0; margin: 0; }
${s} :is(.va-img-numbered, .va-img-key ol) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: .45rem 1rem; border-block-start: 1px solid var(--va-grid); padding-block-start: .5rem; }
${s} .va-img-numbered strong { display: flex; gap: .5rem; align-items: baseline; }
${s} .va-img-numbered strong span, ${s} .va-img-tiles span, ${s} .va-img-frame-head span { background: var(--va-hue-tint); color: var(--va-hue-ink); border: 1px solid var(--va-hue-mark); border-radius: ${keyRadius}; font: 700 .75rem/1.25 system-ui, sans-serif; font-variant-numeric: tabular-nums; padding: .19rem .38rem; }
${s} :is(.va-img-numbered, .va-img-key, .va-img-strip, .va-img-split-credits) p { margin-block: .2rem .4rem; font-size: .86rem; color: var(--va-ink-2); }
${s} .va-img-key summary { cursor: pointer; padding: .35rem .5rem; font-weight: 650; }
${s} .va-img-key summary:focus-visible { ${focusRing} }
${s} .va-img-key summary:hover, ${s} .va-img-key details[open] summary { background: var(--va-hue-tint); color: var(--va-hue-ink); }
${s} .va-img-strip { display: grid; gap: .9rem .65rem; }
${s} .va-img-sequence { grid-template-columns: repeat(auto-fit,minmax(min(100%,11.5rem),1fr)); }
${s} .va-img-pair { grid-template-columns: repeat(2,minmax(0,1fr)); }
${s} .va-img-strip > li { min-width: 0; display: grid; grid-template-rows: auto auto auto 1fr auto; }
${s} .va-img-strip .va-img-canvas { align-self: start; }
${s} .va-img-frame-head { display: flex; gap: .45rem; align-items: center; margin-block-end: .25rem; min-height: 2rem; }
${s} .va-img-frame-head span { flex: none; white-space: nowrap; }
${s} .va-img-pair > li { grid-row: span 4; grid-template-rows: subgrid; row-gap: .2rem; }
${s} .va-img-next { padding-block-start: .35rem; border-block-start: 2px dashed var(--va-hue-mark); }
${s} :is(.va-img-split-labels,.va-img-split-credits) { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .75rem; }
${s} .va-img-split-labels { font-weight: 700; margin-block-end: .3rem; }
${s} .va-img-split-labels > :last-child { text-align: end; }
${s} .va-img-reveal { position: absolute; inset: 0; clip-path: inset(0 calc(100% - var(--va-img-position,50%)) 0 0); }
${s} .va-img-divider { position: absolute; inset-block: 0; left: clamp(2px, var(--va-img-position,50%), calc(100% - 2px)); width: 4px; transform: translateX(-50%); background: var(--va-paper); border-inline: 1px solid var(--va-ink); }
${s} .va-img-slider { display: grid; grid-template-columns: auto minmax(0,1fr) 5ch; align-items: center; gap: .5rem; font-size: .82rem; padding-block: .3rem; }
${s} .va-img-slider input { margin: 0; width: 100%; min-width: 24px; min-height: 28px; accent-color: var(--va-hue-ink); }
${s} .va-img-slider input:focus-visible { ${focusRing} }
${s} .va-img-slider output { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
${s} .va-img-grid-head { display: flex; align-items: baseline; gap: .6rem; padding-block-end: .35rem; }
${s} .va-img-grid-head strong { font-size: 1.05rem; color: var(--va-hue-ink); }
${s} .va-img-grid-head span { color: var(--va-ink-2); }
${s} .va-img-gridlines path { fill: none; stroke: var(--va-ink); stroke-width: 4; vector-effect: non-scaling-stroke; }
${s} .va-img-gridlines path + path { stroke: var(--va-paper); stroke-width: 2; }
${s} .va-img-tiles { display: grid; place-items: center; }
@media (forced-colors: active) {
  ${s} .va-img-gridlines, ${s} .va-img-divider { forced-color-adjust: none; }
  ${s} :is(.va-img-lane, .va-img-key summary) { text-decoration: underline; }
}
`;
}
