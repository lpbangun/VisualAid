import { escape } from '../../drawing.mjs';
import { mount } from './object-mount.mjs';

const token = id => `var(--va-${id})`;
const xy = points => points.map(v=>v.slice(0,2).map(n=>n.toFixed(1)).join(' ')).join(' L');
function poster(spec) {
  const w=400,h=300, projection=mount(null,spec), {yaw,elevation}=projection.defaults;
  const cam=projection.camera(w,h,yaw,elevation);
  const texts=spec.solids.map(({label})=>label);
  const dims=texts.map(label=>[Math.min(w-12,label.length*8+12),24]);
  const labels=projection.placement(cam,w,h,dims,0,false);
  const triangles=projection.polygons(cam,0);
  const paint=triangles.map(({projected,tone,paint})=>{
    const d=`M${xy(projected)}Z`, color=token(paint);
    return `<path class="va3-face" d="${d}" fill="${color}" stroke="${color}" opacity="${Math.min(1,tone+.16).toFixed(2)}"/>`;
  }).join('');
  const arrows=projection.arrows(cam,spec.states[0]?.live ?? []);
  const bars=arrows.map(a=>`M${xy(a)}`).join(' ');
  const tags=labels.map(({q:[x,y,bw,bh],b,target},i) => `<path class="va3-leader" d="M${xy([b,target])}"/><circle class="va3-dot" cx="${target[0]}" cy="${target[1]}" r="3"/><rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" class="va3-tag"/><text x="${x+bw/2}" y="${y+18}" class="va3-text" text-anchor="middle">${escape(texts[i])}</text>`).join('');
  return `<svg class="sp-static" viewBox="0 0 ${w} ${h}" aria-hidden="true">${paint}<path class="va3-arrow-halo" d="${bars}"/><path class="va3-direction" d="${bars}"/>${tags}</svg>`;
}

import { tickStrip } from '../presentation.mjs';

export function renderObject(spec,{tokens}) {
  const palette={...tokens.ink,...tokens.surfaces};
  const glyphs={};
  for (const h of tokens.hues) {
    for (const step of ['mark','ink','tint']) palette[`${h.id}-${step}`]=h[step];
    glyphs[h.id]=h.glyph;
  }
  const {solids,states,assembly}=spec, esc=escape;
  const statesHTML=!states.length ? '' : `<div class="va3-states"><div role="group" aria-label="Operating state" class="va3-switch va-segmented" hidden>${states.map((s,i)=>`<button type="button" data-va3-state aria-pressed="${i===0}">${esc(s.label)}</button>`).join('')}</div><p data-sp-state-note aria-live="polite">${esc(states[0].note)}</p><p class="va3-sr" data-va3-status aria-live="polite">${esc(states[0].summary)}</p></div>`;
  const options=solids.map((p,i)=>`<button type="button" data-part-choice="${i}" aria-pressed="false">${solids.length>8 ? `${i+1}. ` : ''}${esc(p.label)}</button>`).join('');
  const primary=assembly ? '' : `${poster(spec)}`;
  const staticParts=assembly ? '' : `<div data-va3-static><ul>${solids.map((p,i)=>`<li>${solids.length>8 ? `${i+1}. ` : ''}<strong>${esc(p.label)}</strong> — ${esc(p.description)}</li>`).join('')}</ul></div>`;
  return `<div class="va3" data-va-inspection data-va-part-inspection data-va-local-readout${assembly?' hidden':''} data-palette="${esc(JSON.stringify(palette))}" data-glyphs="${esc(JSON.stringify(glyphs))}">
    <div class="va3-state-wrap"${states.length ? ' data-va3-states' : ' hidden'}>${statesHTML}</div>
    <div class="sp-stage">${primary}</div>
    <div data-va-tip-lane></div>
    <ul class="va3-live-key" aria-label="Model parts" hidden></ul><p class="va3-occlusion-note" hidden>Dashed leaders indicate parts hidden behind the visible assembly.</p>
    <div class="va3-tools" data-va3-controls hidden>
      <div class="va3-toolbar"><button type="button" data-va3-reset>Reset view</button>${states.length ? '<button type="button" data-va3-pause aria-pressed="false">Pause motion</button>' : ''}
        <details class="va-picker" data-va3-parts><summary>Part: <span data-part-current>All parts</span></summary><div role="group" aria-label="Choose a part"><button type="button" data-part-choice="" aria-pressed="true">All parts</button>${options}</div></details></div>
      ${assembly ? `<label class="va-slider va3-range"><span>Separate parts <output>76%</output></span><input type="range" min="0" max="100" value="76" aria-label="Separate parts" aria-valuetext="76% separated" data-va3-slider>${tickStrip(['0%', '50%', '100%'])}</label>` : ''}
      ${states.length ? '<p class="va3-legend" data-va3-motion-note></p>' : ''}
      <p class="va3-detail" data-sp-detail aria-live="polite">Select a label to isolate its part.</p>
      <p class="va3-help">Drag or use Shift + arrows to orbit. Use + / − to zoom.</p>
    </div>${staticParts}</div>`;
}

export function objectStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return `
${s} { container-type: inline-size; }
${s} .va3.spatial { max-inline-size:none; }
${s} .va3 .va-tick::before { display:none; }
${s} .va3 .va3-symbol { inline-size:10px; block-size:10px; flex:none; background:var(--va-hue-mark); }
${s} .va3 .va3-symbol[data-va-hue="neutral"] { background:var(--va-ink-3); }
${s} .va3-occlusion-note { font-size:14px; color:var(--va-ink-3); }
${s} .va3 { font: .875rem/1.4 'Inter Tight', system-ui, sans-serif; font-variant-numeric:tabular-nums lining-nums; }
${s} .va3-live-key {display:flex;flex-wrap:wrap;gap:5px 12px;list-style:none;padding:0;margin:8px 0;}
${s} .va3-live-key > li {min-height:25px;padding-inline:5px;display:inline-flex;align-items:center;gap:6px;}
${s} .va3-live-key [data-va-key-focused] {text-decoration:none;}
${s} .va3-live-key [data-running="inactive"] {color:var(--va-ink-3);}
${s} .va3-live-key [data-running]::after {content:'Live';border:1px solid var(--va-rule);border-radius:6px;padding:0 4px;inline-size:7ch;text-align:center;}
${s} .va3-live-key [data-running="inactive"]::after {content:'Inactive';border-style:dashed;}
${s} .va3 .va3-badge {font:650 15px var(--va-sans);fill:var(--va-ink);}
${s} .va3 [data-va-key-focused] > .va3-tag {stroke:var(--va-blue-mark);stroke-width:2;}
${s} .va3 [hidden], ${s} [hidden] { display:none !important; }
${s} .va3 .sp-stage { position:relative; inline-size:100%; isolation:isolate; aspect-ratio:1.85; max-block-size:470px; overflow:hidden; }
${s} .va3-dot[data-unlabelled] { opacity:0; }
${s} .va3 [data-va-tip-lane] { margin-block-end:6px; }
${s} .va3 .va3-badge[data-va-key-focused] { fill:var(--va-blue-ink); }
${s} .va3 .va3-leader[data-occluded] { stroke-dasharray:3 3; }
${s} .va3 .va3-dot[data-occluded] { opacity:0; }
${s} .va3 :is(.sp-static,.va3-canvas,.va3-leaders,.va3-labels) { position:absolute; inset:0; width:100%; height:100%; }
${s} .va3-canvas { touch-action:none; cursor:grab; }
${s} .va3-canvas:active { cursor:grabbing; }
${s} .va3-canvas:focus-visible { outline:2px solid var(--va-blue-mark); outline-offset:-4px; }
${s} .va3-leaders, ${s} .va3-labels { pointer-events:none; }
${s} .va3 [data-va-callout-layer] [data-va-inspect-key] { pointer-events:visiblePainted; cursor:pointer; }
${s} .va3-leader { fill:none; stroke:var(--va-ink-3); stroke-width:1.25; vector-effect:non-scaling-stroke; }
${s} .va3-dot { fill:var(--va-paper); stroke:var(--va-ink-2); stroke-width:1.2; vector-effect:non-scaling-stroke; }
${s} :is(.va3-direction,.va3-arrow-halo) { fill:none; stroke-linejoin:round; stroke-linecap:round; vector-effect:non-scaling-stroke; }
${s} .va3-direction { stroke:var(--va-ink); stroke-width:1.75; }
${s} .va3-arrow-halo { stroke:var(--va-paper); stroke-width:3.4; }
${s} .va3-face { stroke-width:.57; stroke-linejoin:round; }
${s} .va3-tag { fill:var(--va-paper); stroke:var(--va-rule); }
${s} .va3-text { font:650 16px 'Inter Tight',system-ui,sans-serif; fill:var(--va-ink); }
${s} .va3 button.va3-label { position:absolute; top:0; left:0; display:flex; gap:.34rem; align-items:center; min-width:25px; min-height:26px; padding:.14rem .38rem; pointer-events:auto; text-align:start; border:1px solid var(--va-rule); border-radius:.28rem; font:630 .79rem/1.15 system-ui,sans-serif; color:var(--va-ink); background:var(--va-paper); overflow-wrap:anywhere; }
${s} .va3 button.va3-label:hover { border-color:var(--va-ink); }
${s} .va3 button.va3-label[aria-pressed="true"] { z-index:1; border-color:var(--va-blue-mark); outline:2px solid var(--va-blue-mark); }
${s} .va3 button.va3-label[data-running="inactive"] { border-style:dashed; }
${s} .va3-symbol { color:var(--va-ink-3); font-size:.89rem; line-height:1; }
${s} .va3-symbol.va3-blue { color:var(--va-blue-ink); }
${s} .va3-symbol.va3-green { color:var(--va-green-ink); }
${s} .va3-symbol.va3-violet { color:var(--va-violet-ink); }
${s} .va3-symbol.va3-amber { color:var(--va-amber-ink); }
${s} .va3-symbol.va3-magenta { color:var(--va-magenta-ink); }
${s} .va3-symbol.va3-orange { color:var(--va-orange-ink); }
${s} .va3-symbol.va3-teal { color:var(--va-teal-ink); }
${s} .va3-symbol.va3-red { color:var(--va-red-ink); }
${s} .va3-states { margin-block-end:.6rem; }
${s} .va3-switch, ${s} .va3-toolbar { display:flex; flex-wrap:wrap; gap:.4rem; align-items:center; }
${s} .va3-states p { margin:.45rem 0 0; color:var(--va-ink-2); }
${s} .va3-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
${s} .va3-tools { margin-block-start:.7rem; }
${s} .va3-toolbar { align-items:start; }
${s} .va3-toolbar [data-va3-parts] { flex:1 0 100%; min-inline-size:0; }
${s} .va3-toolbar [data-va3-parts] > summary { inline-size:fit-content; max-inline-size:100%; }
${s} .va3-toolbar [data-va3-parts] > [role="group"] { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr)); gap:4px; margin-block-start:4px; padding:6px; background:var(--va-paper); border:1px solid var(--va-rule); border-radius:6px; }
${s} .va3-toolbar [data-va3-parts] button { text-align:start; }
${s} .va3-range output { font:600 14px var(--va-sans); }
${s} .va3-range { inline-size:100%; margin-block-start:.6rem; }
${s} .va3-switch button { font-weight:650; }
${s} .va3-detail { margin:.55rem 0 0; padding:.35rem .65rem; border-inline-start:3px solid var(--va-rule); max-block-size:calc(3lh + .7rem); overflow:auto; }
${s} .va3-states [data-sp-state-note] { block-size:2lh; overflow:auto; }
${s} .va3-help { margin:.45rem 0 0; color:var(--va-ink-3); font-size:14px; }
${s} .va3-legend { font-size:14px; color:var(--va-ink-3); margin:.38rem 0 0; }
${s} .va3-toolbar button:disabled { display:none; }
${s} .va3 [data-va3-static] ul { display:grid; gap:.3rem 1.2rem; grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr)); padding-inline-start:1.2rem; }
@container (max-width:560px) {
  ${s} .va3 .sp-stage { aspect-ratio:1 / 1.05; }
  ${s} .va3 .va3-badge { font-size:13px; }
  ${s} .va3-states [data-sp-state-note] { block-size:calc(3lh + .7rem); }
  ${s} .va3 button.va3-label { font-size:.74rem; }
  ${s} .va3-states p:not(.va3-sr) { min-height:2.8em; }
}
@media (forced-colors:active) {
  ${s} .va3-face { fill:var(--va-paper); stroke:currentColor; stroke-width:.38; }
  ${s} .va3-switch button[aria-pressed="true"] { outline:2px solid currentColor; }
  ${s} .va3 :is(.va3-leader,.va3-dot,.va3-direction,.va3-tag) { stroke:currentColor; }
  ${s} .va3-text { fill:currentColor; }
}`;
}
