import { escape } from '../../drawing.mjs';
import { mount } from './object-mount.mjs';

const token = id => `var(--va-${id})`;
const xy = points => points.map(v=>v.slice(0,2).map(n=>n.toFixed(1)).join(' ')).join(' L');
function poster(spec) {
  const w=720,h=480, projection=mount(null,spec), {yaw,elevation}=projection.defaults;
  const cam=projection.camera(w,h,yaw,elevation), all=spec.solids.length>8;
  const texts=spec.solids.map((p,i)=>all ? String(i+1) : p.label);
  const dims=texts.map(t=>[Math.min(350,17+t.length*8.1),26]);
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

export function renderObject(spec,{tokens}) {
  const palette={...tokens.ink,...tokens.surfaces};
  const glyphs={};
  for (const h of tokens.hues) {
    for (const step of ['mark','ink','tint']) palette[`${h.id}-${step}`]=h[step];
    glyphs[h.id]=h.glyph;
  }
  const {solids,states,assembly}=spec, esc=escape;
  const statesHTML=!states.length ? '' : `<div class="va3-states"><div role="group" aria-label="Operating state" class="va3-switch" hidden>${states.map((s,i)=>`<button type="button" data-va3-state aria-pressed="${i===0}">${esc(s.label)}</button>`).join('')}</div><p data-sp-state-note aria-live="polite">${esc(states[0].note)}</p><p class="va3-sr" data-va3-status aria-live="polite">${esc(states[0].summary)}</p></div>`;
  const options=solids.map((p,i)=>`<option value="${i}">${solids.length>8 ? `${i+1}. ` : ''}${esc(p.label)}</option>`).join('');
  const primary=assembly ? '' : `${poster(spec)}`;
  const staticParts=assembly ? '' : `<div data-va3-static><ul>${solids.map((p,i)=>`<li>${solids.length>8 ? `${i+1}. ` : ''}<strong>${esc(p.label)}</strong> — ${esc(p.description)}</li>`).join('')}</ul></div>`;
  return `<div class="va3"${assembly?' hidden':''} data-palette="${esc(JSON.stringify(palette))}" data-glyphs="${esc(JSON.stringify(glyphs))}">
    <div class="va3-state-wrap"${states.length ? ' data-va3-states' : ' hidden'}>${statesHTML}</div>
    <div class="sp-stage">${primary}</div>
    <div class="va3-tools" data-va3-controls hidden>
      <div class="va3-toolbar"><button type="button" data-va3-reset>Reset view</button>${states.length ? '<button type="button" data-va3-pause aria-pressed="false">Pause motion</button>' : ''}
        ${assembly ? '<label class="va3-range">Separate parts <input type="range" min="0" max="100" value="76" aria-valuetext="76% separated" data-va3-slider></label>' : ''}
        <label class="va3-select">Part <select data-va3-parts><option value="">All parts</option>${options}</select></label></div>
      ${states.length ? '<p class="va3-legend" data-va3-motion-note></p>' : ''}
      <p class="va3-detail" data-sp-detail aria-live="polite">Select a label to isolate its part.</p>
      <p class="va3-help">Drag or use arrows to rotate · Shift + drag / arrows to pan · Scroll, pinch or + / − to zoom</p>
    </div>${staticParts}</div>`;
}

export function objectStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return `
${s} { container-type: inline-size; }
${s} .va3 { max-width: 1060px; margin-inline: auto; font: .875rem/1.4 system-ui, sans-serif; }
${s} .va3 [hidden], ${s} [hidden] { display:none !important; }
${s} .va3 .sp-stage { position:relative; isolation:isolate; aspect-ratio:1.62; background:var(--va-paper-3); border:1px solid var(--va-grid); border-radius:.65rem; overflow:hidden; }
${s} .va3 :is(.sp-static,.va3-canvas,.va3-leaders,.va3-labels) { position:absolute; inset:0; width:100%; height:100%; }
${s} .va3-canvas { touch-action:none; cursor:grab; }
${s} .va3-canvas:active { cursor:grabbing; }
${s} .va3-canvas:focus-visible { outline:2px solid var(--va-ink); outline-offset:-4px; }
${s} .va3-leaders, ${s} .va3-labels { pointer-events:none; }
${s} .va3-leader { fill:none; stroke:var(--va-ink-3); stroke-width:1.25; vector-effect:non-scaling-stroke; }
${s} .va3-dot { fill:var(--va-paper); stroke:var(--va-ink-2); stroke-width:1.2; vector-effect:non-scaling-stroke; }
${s} :is(.va3-direction,.va3-arrow-halo) { fill:none; stroke-linejoin:round; stroke-linecap:round; vector-effect:non-scaling-stroke; }
${s} .va3-direction { stroke:var(--va-ink); stroke-width:1.75; }
${s} .va3-arrow-halo { stroke:var(--va-paper); stroke-width:3.4; }
${s} .va3-face { stroke-width:.57; stroke-linejoin:round; }
${s} .va3-tag { fill:var(--va-paper); stroke:var(--va-rule); }
${s} .va3-text { font:650 15px system-ui,sans-serif; fill:var(--va-ink); }
${s} .va3 button.va3-label { position:absolute; top:0; left:0; display:flex; gap:.34rem; align-items:center; min-width:25px; min-height:26px; padding:.14rem .38rem; pointer-events:auto; text-align:start; border:1px solid var(--va-rule); border-radius:.28rem; font:630 .79rem/1.15 system-ui,sans-serif; color:var(--va-ink); background:var(--va-paper); overflow-wrap:anywhere; }
${s} .va3 button.va3-label:hover { border-color:var(--va-ink); }
${s} .va3 button.va3-label[aria-pressed="true"] { z-index:1; border-color:var(--va-ink); outline:2px solid var(--va-ink); text-decoration:underline; }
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
${s} .va3-switch button { min-height:34px; padding:.25rem .8rem; border-radius:.32rem; background:var(--va-paper); overflow-wrap:anywhere; }
${s} .va3-switch button[aria-pressed="true"] { background:var(--va-ink-2); border-color:var(--va-ink-2); color:var(--va-paper); text-decoration:underline; text-underline-offset:.17em; }
${s} .va3-states p { margin:.45rem 0 0; color:var(--va-ink-2); }
${s} .va3-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
${s} .va3-tools { margin-block-start:.7rem; }
${s} .va3-toolbar button, ${s} .va3-toolbar select { font:inherit; font-weight:600; color:var(--va-ink); background:var(--va-paper); border:1px solid var(--va-rule); border-radius:.3rem; padding:.3rem .5rem; min-height:32px; }
${s} .va3-toolbar button:hover { border-color:var(--va-ink); }
${s} .va3-select { margin-inline-start:auto; display:flex; gap:.4rem; align-items:center; }
${s} .va3-toolbar select { max-width:min(42cqw,230px); }
${s} .va3-range { display:flex; align-items:center; gap:.4rem; flex:1 1 220px; }
${s} .va3-range input { flex:1 1 7rem; min-width:0; max-width:16rem; min-height:28px; accent-color:var(--va-ink-2); }
${s} .va3-range input:focus-visible, ${s} .va3-toolbar select:focus-visible { outline:2px solid var(--va-ink); outline-offset:2px; }
${s} .va3-detail { margin:.55rem 0 0; padding:.55rem .65rem; border-inline-start:3px solid var(--va-rule); background:var(--va-paper-2); min-height:1.3em; }
${s} .va3-help { margin:.45rem 0 0; color:var(--va-ink-3); font-size:.76rem; }
${s} .va3-legend { font-size:.79rem; color:var(--va-ink-3); margin:.38rem 0 0; }
${s} .va3-toolbar button:disabled { display:none; }
${s} .va3 [data-va3-static] ul { display:grid; gap:.3rem 1.2rem; grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr)); padding-inline-start:1.2rem; }
@container (max-width:560px) {
  ${s} .va3 .sp-stage { aspect-ratio:1 / 1.12; }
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
