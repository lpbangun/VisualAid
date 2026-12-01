import { escape } from '../drawing.mjs';
import { datum, inspectPart, inspectionPlot } from '../lib/inspect.mjs';
import { numberedTextKey, renderMarginAnnotations } from './annotations.mjs';

const limit = media => Math.min(media.width / (media.width >= 1200 ? 2 : 1), 880);
const licenceName = raw => raw.replace(/^Creative Commons Attribution(-ShareAlike)?(?: International)? ([\d.]+)(?: International)?$/i,
  (_, share, v) => `CC BY${share ? '-SA' : ''} ${v}`);
function credit(media) {
  const { lane, credit: c } = media;
  if (lane === 'generated') return '<p class="im-credit"><strong>Generated illustration</strong><span>Not evidence</span></p>';
  const title = lane === 'sourced' ? 'Found for this passage' : 'Source image';
  const licence = licenceName(c.licence);
  return `<p class="im-credit"><strong>${title}</strong><span><bdi>${escape(c.creator)}</bdi> <span class="im-credit-terms">(${c.licenceUrl ? `<a href="${escape(c.licenceUrl)}">${escape(licence)}</a>` : escape(licence)}; <a href="${escape(c.source)}">Source</a>)</span></span></p>`;
}
const aral = media => media.id === 'aral-2000' && media.credit?.creator.includes('NASA');
const rasterImage = (m, raster) => `<img src="${escape(raster(m.id))}" width="${m.width}" height="${m.height}" alt="" decoding="async"${aral(m) ? ' class="im-crop-start"' : ''}>`;
const lane = '<div class="im-inspection-lane" data-va-tip-lane></div>';
const part = (key, name, text) => ({ key, name, hue: 'blue', rows: [['', text]] });
const picture = (m, raster, record, overlay = '') => `<div class="im-picture"${record ? ` ${inspectPart(record)}` : ''}>${rasterImage(m, raster)}${overlay}</div>`;
const notes = key => `<ol class="im-key" aria-label="Image key">${key.map(k => `<li data-va-link="${escape(k.entity)}"><strong><span class="im-badge">${k.number}</span> <bdi>${escape(k.label)}</bdi></strong><p>${escape(k.description)}</p></li>`).join('')}</ol>`;
const host = (title, body, max = 880) => `<div class="im-figure" data-va-inspection data-va-direct data-va-local-readout aria-label="${escape(title)}" style="--im-limit:${max}px">${body}</div>`;

export function renderPhoto({ media, description, annotations }, { raster }) {
  const stoma = media.id === 'stoma' && media.credit?.creator === 'Sydney Macek' && annotations?.length;
  // The lesson's adapted microscope view trims the eyepiece, not the slide.
  const crop = stoma ? {x:.21,y:.13,w:.64,h:.43} : null;
  const remap = ([x,y])=>[(x-crop.x)/crop.w,(y-crop.y)/crop.h];
  const canCrop = crop && annotations.every(({geometry:g})=>g.type==='point' && remap(g.at).every(n=>n>=0 && n<=1));
  const marks = canCrop ? annotations.map(a=>({...a,geometry:{type:'point',at:remap(a.geometry.at)}})) : annotations;
  const ratio = media.height / media.width * (canCrop ? crop.h/crop.w : 1);
  if (!annotations?.length) return `<div class="im-figure" style="--im-limit:${Math.min(limit(media),ratio>1.06 ? 510 : Infinity)}px">${picture(media,raster)}<p>${escape(description)}</p>${credit(media)}</div>`;
  const meter = media.id === 'meter-anatomy' && media.credit?.creator === 'Bicycle Tourer';
  // Keep these original-image regions clear; the geometry in the text key
  // remains the admitted geometry. These are paint exclusions, not facts.
  const avoid = meter ? [[.39,.196,.758,.26],[.132,.28,.299,.311],[.62,.268,.72,.309],
    [.207,.478,.695,.616],[.23,.65,.652,.729],[.407,.862,.554,1],[.143,.373,.308,.419]] : [];
  const leaf = media.id === 'leaf-anatomy';
  const directions = meter ? {register:[0,-1],brand:[0,1],unit:[0,1],plate:[-1,0],disc:[0,-1],arrow:[1,0]} : leaf ? {guard:[-1,0],pore:[1,0]} : {};
  const widths = [310, 345, 395, 455, 520, 590, 680, 780, 880, 990];
  const overlays = widths.map((width, size) => {
    const cap = meter ? width : limit(media) * width / (widths[size+1] ?? 1120);
    return `<div class="im-overlay-${size}">${[marks].map(group => {
      const {svg, raster:r, fullHeight, missing} = renderMarginAnnotations(group, width, ratio * width,
        {reader:true, avoid, directions, deepLeaders:leaf, heightLimit:!meter && ratio>1.06 && width>455 ? 480 : Infinity, widthLimit:canCrop ? Math.min(cap,540) : cap});
      const pct = v => `${100*v/width}%`;
      return `<div class="im-annotated" style="--im-offset:${pct(r.y)};--im-left:${pct(r.x)};--im-width:${pct(r.w)};--im-depth:${pct(fullHeight)}"><div class="im-picture${canCrop ? ' im-crop-stoma' : ''}"${canCrop ? ` style="--im-aspect:${1/ratio}"` : ''}>${rasterImage(media,raster)}</div>${svg}</div>${missing}`;
    }).join('')}</div>`;
  }).join('');
  const pictureAndKey = `<div class="im-annotation-stage">${overlays}</div><div class="im-annotation-copy"><p>${escape(description)}</p>${credit(media)}${notes(numberedTextKey(annotations))}</div>`;
  return host('Inspect image features', `<div class="im-annotation-layout">${pictureAndKey}</div>${lane}`, 1110);
}

export function renderFrames(spec, { raster }, mode) {
  const sequence = mode === 'sequence';
  const compare = mode === 'compare';
  const [first, second] = spec.frames;
  const sameCredit = second && JSON.stringify(first.media.credit) === JSON.stringify(second.media.credit) && first.media.lane === second.media.lane;
  const cards = spec.frames.map((f,i) => `<li><strong><span class="im-badge">${i+1}</span> ${escape(f.label)}</strong>${picture(f.media,raster)}<p>${escape(f.description)}</p>${credit(f.media)}${sequence && spec.transitions[i] ? `<p class="im-transition">→ ${escape(spec.transitions[i])}</p>` : ''}</li>`).join('');
  const caption = spec.comparison ? `<p class="im-comparison">${escape(spec.comparison)}</p>` : '';
  const strip = `<div class="im-figure" style="--im-limit:1050px">${!compare?caption:''}<ol class="im-strip${sequence ? ' im-sequence' : ''}" data-img-strip>${cards}</ol></div>`;
  if (!compare) return strip;
  return `${caption}<div data-img-static>${strip}</div><div data-img-compare hidden style="--im-limit:${Math.min(limit(first.media),limit(second.media))}px">
    <div class="im-split-labels"><bdi>${escape(first.label)}</bdi><bdi>${escape(second.label)}</bdi></div>
    <div class="im-picture im-split" data-img-drag dir="ltr">${rasterImage(second.media,raster)}<div class="im-reveal">${rasterImage(first.media,raster)}</div><div class="im-divider" aria-hidden="true"><span>‹ ›</span></div></div>
    <label class="va-slider im-slider"><span>Image divider <output aria-hidden="true">50%</output></span><input type="range" min="0" max="100" value="50" aria-label="Image divider" dir="ltr"></label>
    <div class="im-split-credits">${spec.frames.map(f => `<div><strong>${escape(f.label)}</strong><p>${escape(f.description)}</p>${sameCredit ? '' : credit(f.media)}</div>`).join('')}</div>${sameCredit ? credit(first.media) : ''}
    </div>`;
}

export function renderGrid({ media, description, rows, columns, key }, { raster }) {
  const named = new Map(key.map(k => [k.index,k.entity]));
  const { width, height } = media, cw = width / columns, ch = height / rows;
  const rects = [], badges = [];
  for (let row=0; row<rows; row++) for (let col=0; col<columns; col++) {
    const number = row*columns+col+1, entity = named.get(number), x=col*cw, y=row*ch;
    const record = { ...part(`tile-${number}`, `Tile ${number}${entity ? ` · ${entity.label}` : ''}`, entity?.description ?? `Row ${row+1}, column ${col+1}.`), omitSwatch:true,
      series:0, order:number, x:x+cw/2, y:y+ch/2, cell:[col,row] };
    rects.push(datum(`<rect class="im-tile" x="${x}" y="${y}" width="${cw}" height="${ch}"/>`, record));
    badges.push(`<span class="im-badge" style="grid-area:${row+1}/${col+1}">${number}</span>`);
  }
  const grid = `<svg class="im-grid" ${inspectionPlot()} aria-hidden="true" viewBox="0 0 ${width} ${height}">${rects.join('')}</svg><div class="im-grid-badges" aria-hidden="true" style="grid-template-columns:repeat(${columns},1fr);grid-template-rows:repeat(${rows},1fr)">${badges.join('')}</div>`;
  return host('Inspect image tiles', `<p class="im-grid-title"><strong>${rows} × ${columns}</strong> · ${rows*columns} equal tiles</p>${picture(media,raster,null,grid)}${lane}<p>${escape(description)}</p>${credit(media)}` + notes(key.map(c => ({...c.entity,entity:`tile-${c.index}`,number:c.index}))),limit(media));
}

export function imageStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} :is(.im-figure,[data-img-compare]) { max-inline-size:var(--im-limit); }
${s} .im-picture:has(.im-grid) { overflow:hidden; border-radius:8px; }
${s} .im-terminal { fill:var(--va-ink); stroke:var(--va-paper); stroke-width:1; }
${s} .im-picture { position:relative; min-width:0; }
${s} .im-picture > img, ${s} .im-reveal > img { display:block; width:100%; height:auto; border-radius:8px; }
${s} .im-picture::after { content:''; position:absolute; inset:0; border:1px solid var(--va-rule); border-radius:8px; pointer-events:none; }
${s} .im-credit { display:grid; gap:0; margin:8px 0 0; color:var(--va-ink-3); font:14px/1.45 var(--va-sans); }
${s} .im-credit-terms { display:inline-block; white-space:nowrap; }
${s} .im-credit strong { color:var(--va-ink); font-weight:650; }
${s} .im-credit a { color:var(--va-blue-ink); display:inline-flex; align-items:center; min-height:24px; text-underline-offset:.2em; }
${s} .im-annotation-stage { container-type:inline-size; }
${s} .im-annotation-stage > div { display:none; }
${[0,345,395,455,520,590,680,780,880,990].map((w,i,a) => `@container (width >= ${w}px)${a[i+1] ? ` and (width < ${a[i+1]}px)` : ''} { ${s} .im-overlay-${i} { display:block !important; } }`).join('\n')}
${s} .im-annotated { position:relative; padding-top:var(--im-depth); }
${s} .im-annotated .im-picture { position:absolute; top:0; margin-top:var(--im-offset); left:var(--im-left); width:var(--im-width); }
${s} .im-annotated > svg { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; overflow:visible; }
${s} .im-annotated + .im-annotated { margin-top:12px; }
${s} .im-leader { fill:none; stroke:var(--va-ink); stroke-width:1.5; vector-effect:non-scaling-stroke; }
${s} .im-casing { stroke:var(--va-paper); stroke-width:4; }
${s} .im-leader-hit { fill:none; stroke:transparent; stroke-width:14; vector-effect:non-scaling-stroke; pointer-events:stroke; }
${s} .im-region-hit { fill:transparent; stroke:none; pointer-events:fill; }
${s} .im-region-hit[data-va-linked] { stroke:var(--va-hue-ink); stroke-width:2; vector-effect:non-scaling-stroke; stroke-dasharray:5 4; paint-order:stroke; }
${s} .im-pin { fill:var(--va-paper); stroke:var(--va-blue-ink); stroke-width:1.5; vector-effect:non-scaling-stroke; pointer-events:all; }
${s} .im-pin-number { pointer-events:none; }
${s} .im-pin-number text { font:650 14px var(--va-sans); fill:var(--va-ink); }
${s} .im-label { pointer-events:all; }
${s} .im-label rect { fill:var(--va-paper-2); }
@container(max-width:394px) { ${s} .im-label[data-va-numbered] rect { fill:var(--va-paper); stroke:var(--va-hue-ink); vector-effect:non-scaling-stroke; } }
${s} .im-label[data-va-linked] rect { fill:var(--va-hue-tint); stroke:var(--va-hue-ink); vector-effect:non-scaling-stroke; }
${s} .im-label text { font:650 14px var(--va-sans); fill:var(--va-ink); }
${s} :is(.im-key,.im-strip) { list-style:none; margin:0; padding:0; display:grid; gap:12px 16px; }
${s} .im-key { grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr)); }
${s} .im-key > li { border-top:1px solid var(--va-grid); padding:8px; }
${s} .im-key p { margin:4px 0 0; color:var(--va-ink-3); }
[data-va-kind="hotspot-photo"]${s} [tabindex] .im-key p { display:none; }
${s} .im-key [data-va-linked], ${s} .im-transition[data-va-focused] { background:var(--va-hue-tint); }
${s} .im-badge { display:inline-grid; place-items:center; min-width:26px; min-height:26px; padding:0 4px; border:1px solid var(--va-blue-ink); border-radius:50%; background:var(--va-paper); color:var(--va-ink); font:650 14px var(--va-sans); }
${s} .im-strip { grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); align-items:start; }
${s} .im-strip > li { min-width:0; display:grid; gap:4px; }
${s} .im-strip > li > strong { font:650 17px var(--va-sans); padding-bottom:4px; }
${s} .im-strip p { margin:4px 0; }
${s} .im-strip .im-transition { border-top:1px solid var(--va-rule); padding-top:8px; }
${s} .im-crop-stoma { aspect-ratio:var(--im-aspect); overflow:hidden; border-radius:8px; }
${s} .im-crop-stoma img { position:absolute; inset:0; width:156.25%; max-width:none; transform:translate(-21%,-13%); border-radius:0; }
${s} .im-crop-start { object-fit:fill; transform:translateX(-1.5%) scaleX(1.01523); transform-origin:left; }
${s} .im-picture:has(.im-crop-start), ${s} .im-split { overflow:hidden; border-radius:8px; }
${s} .im-split { cursor:ew-resize; touch-action:pan-y; user-select:none; }
${s} .im-split::before { content:'‹ ›'; position:absolute; z-index:1; left:clamp(19px,var(--va-img-position,50%),calc(100% - 19px)); top:50%; transform:translate(-50%,-50%); padding:2px 8px; border:1px solid var(--va-ink); border-radius:6px; background:var(--va-paper); pointer-events:none; }
${s} .im-divider > span { display:none; }
${s} .im-split img { pointer-events:none; }
${s} .im-reveal { position:absolute; inset:0; clip-path:inset(0 calc(100% - var(--va-img-position,50%)) 0 0); }
${s} .im-divider { position:absolute; inset-block:0; left:clamp(2px,var(--va-img-position,50%),calc(100% - 2px)); border-inline:1px solid var(--va-ink); width:4px; background:var(--va-paper); transform:translateX(-50%); display:grid; place-content:center; }
${s} :is(.im-split-labels,.im-split-credits) { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px 16px; }
${s} .im-split-labels { font-weight:650; margin-bottom:8px; }
${s} .im-split-labels > :last-child { text-align:right; }
${s} .im-slider { margin:12px 0; }
${s} .im-slider output { font:600 14px var(--va-sans); }
${s} .im-grid, ${s} .im-grid-badges { position:absolute; inset:0; width:100%; height:100%; }
${s} .im-grid-badges { display:grid; place-items:start; padding:0; pointer-events:none; }
${s} .im-grid-badges span { margin:4px; }
${s} .im-badge { border-width:1.5px; }
@media (min-width:800px) { ${s} .im-annotation-layout { display:grid; grid-template-columns:minmax(0,1.7fr) minmax(0,1fr); gap:24px; align-items:start; } }
${s} .im-annotation-layout .im-annotation-copy > p:first-child { margin-block-start:0; }
${s} .im-annotation-layout .im-annotation-copy { padding-block-start:10px; }
${s} .im-tile { fill:transparent; stroke:var(--va-paper); stroke-width:1.5; paint-order:stroke; vector-effect:non-scaling-stroke; filter:drop-shadow(0 0 1px var(--va-ink)); }
@media(max-width:620px) { ${s} .im-strip, ${s} .im-split-credits { grid-template-columns:1fr; } }
`;
}
