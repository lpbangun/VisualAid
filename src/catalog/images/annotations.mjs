import { datum, inspectionPlot } from '../lib/inspect.mjs';
import { gutterLayout } from './label-layout.mjs';
import { createRequire } from 'node:module';
import { exact, isId } from '../../spec.mjs';
import { copyJSON, requireThat } from '../../library/schema.mjs';
import { isLocation, MAX_ANNOTATIONS, plainText } from './contracts.mjs';

/** @typedef {'pin'|'region'|'callout'|'hotspot'} MarkType */
/** @typedef {{type:MarkType, entity:string}} AnnotationIntent Evaluated image; no writer-supplied positions. */
/** @typedef {{type:'polygon', points:import('./contracts.mjs').Point[]}} Polygon */
/** @typedef {AnnotationIntent & {geometry:import('./contracts.mjs').Location|Polygon}} ApprovedAnnotation */
/** @typedef {{id:string,label:string,description:string}} BoundEntity Resolve from checked lesson evidence, never from the model. */

const marks = Object.freeze(['pin', 'region', 'callout', 'hotspot']);
const entity = Object.freeze({type:'string', pattern:'^[a-z][a-z0-9-]{0,63}$'});
export const annotationIntentSchema = Object.freeze({ type:'array', maxItems:MAX_ANNOTATIONS,
  items:Object.freeze({type:'object', required:Object.freeze(['type', 'entity']), additionalProperties:false,
    properties:Object.freeze({type:Object.freeze({enum:marks}), entity})}) });

const fractionSchema = {type:'number', minimum:0, maximum:1};
const pointSchema = {type:'array', minItems:2, maxItems:2, items:fractionSchema};
const geometrySchemas = {
  point:{type:'object', required:['type', 'at'], additionalProperties:false,
    properties:{type:{const:'point'}, at:pointSchema}},
  box:{type:'object', required:['type', 'x', 'y', 'width', 'height'], additionalProperties:false,
    properties:{type:{const:'box'}, x:fractionSchema, y:fractionSchema, width:{...fractionSchema, exclusiveMinimum:0}, height:{...fractionSchema, exclusiveMinimum:0}}},
  polygon:{type:'object', required:['type', 'points'], additionalProperties:false,
    properties:{type:{const:'polygon'}, points:{type:'array', items:pointSchema, minItems:3, maxItems:32, uniqueItems:true}}},
};
/** Structural schema for approved asset marks. Runtime also checks bounds,
 * polygon simplicity and uniqueness of entity bindings. */
export const approvedAnnotationSchema = {type:'array', maxItems:MAX_ANNOTATIONS, items:{oneOf:marks.map(type => ({
  type:'object', required:['type', 'entity', 'geometry'], additionalProperties:false,
  properties:{type:{const:type}, entity, geometry:type === 'pin' ? geometrySchemas.point :
    {oneOf:(type === 'callout' ? ['point','box','polygon'] : ['box','polygon']).map(g => geometrySchemas[g])}},
}))}};

const geometryFits = (type, g) => isLocation(g) && (type === 'callout' || (type === 'pin' ? g.type === 'point' : g.type !== 'point'));

function validateMarks(value, approved) {
  const a = copyJSON(value);
  requireThat(Array.isArray(a) && a.length <= MAX_ANNOTATIONS && a.every(m => exact(m, approved ? ['type', 'entity', 'geometry'] : ['type', 'entity']) &&
    marks.includes(m.type) && isId(m.entity) && (!approved || geometryFits(m.type, m.geometry))) &&
    new Set(a.map(m => m.entity)).size === a.length, 'Expected up to twelve annotations with unique entity bindings and valid mark geometry.');
  return a;
}
export const validateAnnotationIntents = x => validateMarks(x, false);
export const validateApprovedAnnotations = x => validateMarks(x, true);

/** @returns {import('./contracts.mjs').Point} A point on the mark (on the first edge for a polygon). */
export function geometryAnchor(g) {
  if (g.type === 'point') return [...g.at];
  if (g.type === 'box') return [g.x + g.width / 2, g.y + g.height / 2];
  return [(g.points[0][0] + g.points[1][0]) / 2, (g.points[0][1] + g.points[1][1]) / 2];
}
export function bindAnnotations(intents, bindEntity) {
  if (intents.length) requireThat(typeof bindEntity === 'function', 'A host entity binder is required.');
  return intents.map(({type, entity}, i) => {
    const bound = copyJSON(bindEntity(entity));
    requireThat(exact(bound, ['id', 'label', 'description']) && bound.id === entity &&
      plainText(bound.label, 120) && plainText(bound.description, 600), 'Annotation did not resolve to checked entity text.');
    return {type, entity:bound, number:i + 1};
  });
}
export function compileApprovedAnnotations(value, bindEntity) {
  const approved = validateApprovedAnnotations(value);
  return bindAnnotations(approved, bindEntity).map((m, i) => ({...m, geometry:approved[i].geometry}));
}

/** Model locations may supply outlines but not prose. A point does not
 * justify inventing a region (or its hotspot). Keep original ordinals on loss. */
export function locateAnnotations(bound, parts) {
  const byId = new Map(parts.map(p => [p.id, p.location]));
  const annotations = [], dropped = [];
  for (const m of bound) {
    let geometry = byId.get(m.entity.id);
    if (geometry && geometry.type !== 'point' && m.type === 'pin') geometry = {type:'point', at:geometryAnchor(geometry)};
    if (geometry && geometryFits(m.type, geometry)) annotations.push({...m, geometry});
    else dropped.push(m);
  }
  return {annotations, dropped};
}

function readBound(input) {
  const a = copyJSON(input);
  requireThat(Array.isArray(a) && a.length <= MAX_ANNOTATIONS && a.every(m => exact(m, ['type', 'entity', 'number', 'geometry']) &&
    marks.includes(m.type) && geometryFits(m.type, m.geometry) && exact(m.entity, ['id', 'label', 'description']) &&
    isId(m.entity.id) && plainText(m.entity.label, 120) && plainText(m.entity.description, 600) &&
    Number.isInteger(m.number) && m.number >= 1 && m.number <= MAX_ANNOTATIONS) &&
    new Set(a.map(m => m.number)).size === a.length && new Set(a.map(m => m.entity.id)).size === a.length, 'Invalid bound annotations.');
  return a;
}

const badgeRadius = 13, pitch = 2 * badgeRadius + 4;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/** Width and height are the displayed raster rectangle in CSS pixels. Keep
 * badges in a bounded lattice and off all anchors. No overlapping last resort. */
export function layoutAnnotations(input, width, height) {
  requireThat([width, height].every(n => Number.isFinite(n) && n > 0 && n <= 8192), 'Invalid overlay viewport.');
  const a = readBound(input), inset = badgeRadius + 3;
  const anchors = a.map(m => geometryAnchor(m.geometry).map((n, i) => n * (i ? height : width)));
  const occupied = [];
  return a.map((m, i) => {
    const anchor = anchors[i];
    let badge = null;
    if (width >= 2 * inset && height >= 2 * inset) {
      const fits = p => occupied.every(q => distance(p, q) >= pitch) && anchors.every(q => distance(p, q) >= badgeRadius + 6);
      const candidates = [];
      // Search near the part first, with extra radial candidates for edge pins.
      for (const r of [23, 38, 55]) for (const [x, y] of [[0,-1],[1,0],[0,1],[-1,0],[.707,-.707],[.707,.707],[-.707,.707],[-.707,-.707]]) {
        candidates.push([clamp(anchor[0] + x * r, inset, width - inset), clamp(anchor[1] + y * r, inset, height - inset)]);
      }
      for (let y = inset; y <= height - inset; y += pitch) for (let x = inset; x <= width - inset; x += pitch) candidates.push([x,y]);
      let best = Infinity;
      for (const p of candidates) {
        const d = distance(p, anchor);
        if (d < best && fits(p)) { badge = p; best = d; }
      }
      if (badge) occupied.push(badge);
    }
    return {...m, anchor, badge};
  });
}

const where = ([x,y]) => `${Math.round(x * 100)}% from the left and ${Math.round(y * 100)}% from the top`;
export function numberedTextKey(input) {
  return readBound(input).map(({number, type, entity, geometry}) => ({number, type, entity:entity.id,
    label:entity.label, description:entity.description, location:geometry,
    position:geometry.type === 'box' ? `Box from ${where([geometry.x,geometry.y])} to ${where([geometry.x + geometry.width, geometry.y + geometry.height])}.` :
      geometry.type === 'polygon' ? `Region with vertices at ${geometry.points.map(where).join('; ')}.` : `Point at ${where(geometry.at)}.`}));
}

const catalog = createRequire(import.meta.url)('../catalog.v1.json');
const {mark, ink, tint, dash} = catalog.hues.find(h => h.id === catalog.families.find(f => f.id === 'image').hue);
const paper = catalog.surfaces.paper;
const dark = catalog.ink.ink;
const escapeText = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** Static overlay for a host-positioned raster, paired with the visible text key.
 * No URLs, raw markup, or event handlers are taken from its input. */
export function renderAnnotationOverlay(input, width, height) {
  const layout = layoutAnnotations(input, width, height);
  const stroke = (svg, dashed) => svg('none', `stroke="${dark}" stroke-width="6"`) +
    svg('none', `stroke="${paper}" stroke-width="4"`) +
    svg('none', `stroke="${mark}" stroke-width="2"${dashed ? ` stroke-dasharray="${dash}"` : ''}`);
  let shapes = '', badges = '', regions = '';
  for (const {type, entity, number, geometry:g, anchor:[x, y], badge} of layout) {
    const shape = (tag, pos) => (fill, s) => `<${tag} ${pos} fill="${fill}" ${s}/>`;
    const outline = g.type === 'box' ? shape('rect', `x="${g.x * width}" y="${g.y * height}" width="${g.width * width}" height="${g.height * height}"`) :
      g.type === 'polygon' ? shape('polygon', `points="${g.points.map(([px, py]) => `${px * width},${py * height}`).join(' ')}"`) : null;
    if (outline) shapes += stroke(outline, type !== 'hotspot');
    else shapes += `<circle cx="${x}" cy="${y}" r="4" fill="${paper}" stroke="${dark}" stroke-width="2"/>`;
    if (!badge) continue;
    const [bx, by] = badge;
    // End at the badge (which covers the last segment).
    shapes += stroke(shape('line', `x1="${x}" y1="${y}" x2="${bx}" y2="${by}"`), false);
    if (type === 'hotspot') regions += outline('none', `data-hotspot="${number}"`);
    badges += `<g data-entity="${entity.id}"${type === 'hotspot' ? ` data-hotspot="${number}"` : ''}>` +
      `<rect x="${bx-badgeRadius}" y="${by-badgeRadius}" width="26" height="26" rx="${type === 'pin' ? 13 : 3}" fill="${tint}" stroke="${paper}" stroke-width="5"/>` +
      `<rect x="${bx-badgeRadius}" y="${by-badgeRadius}" width="26" height="26" rx="${type === 'pin' ? 13 : 3}" fill="${tint}" stroke="${ink}" stroke-width="2"/>` +
      `<text x="${bx}" y="${by}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="14" fill="${dark}">${number}</text></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false" style="forced-color-adjust:none;pointer-events:none" stroke-linejoin="round" stroke-linecap="round">${shapes}${regions}${badges}</svg>`;
}

// Keep every numeral off its evidence. Connect all badges to their
// admitted location with the same cased leader and terminal.
function renderNumberedPlate(input,width,height,options) {
  const w=Math.min(width,options.widthLimit ?? width,(options.heightLimit ?? Infinity)*width/height);
  const h=height*w/width, x0=0, r=12;
  const used=[], leaders=[], pins=[], regions=[];
  const clamp=(v,lo,hi)=>Math.min(Math.max(v,lo),hi);
  const marks=readBound(input);
  const keepClear=(options.avoid??[]).map(([x,y,u,v])=>[x*w,y*h,u*w,v*h]);
  const anchorFor = ({entity,geometry:g}) => {
    const [x,y]=geometryAnchor(g), [dx,dy]=options.directions?.[entity.id]??[0,0];
    return [x+(g.type==='box'?dx*g.width/2:0), y+(g.type==='box'?dy*g.height/2:0)];
  };
  const targets=marks.map(m=>{const [u,v]=anchorFor(m); return [u*w,v*h];});
  const distance = (x,y,[l,t,r,b]) => Math.hypot(x-clamp(x,l,r),y-clamp(y,t,b));
  for (const [i,{entity,number,geometry:g}] of marks.entries()) {
    const [ax,ay]=targets[i], link=`data-va-link="${entity.id}"`;
    const direction=options.directions?.[entity.id];
    let pick, best=Infinity;
    for (const radius of [34,38,42,47,52,56,...(options.deepLeaders ? [62,70] : [])]) for (let step=0;step<64;step++) {
      const a=step*Math.PI/32, x=clamp(ax+radius*Math.cos(a),x0+r+1,x0+w-r-1), y=clamp(ay+radius*Math.sin(a),r+1,h-r-1);
      const d=Math.hypot(x-ax,y-ay);
      if (d<r+20 || used.some(([u,v])=>Math.hypot(u-x,v-y)<2*r+6) || targets.some(([u,v])=>Math.hypot(u-x,v-y)<r+6)) continue;
      if (keepClear.some(box=>distance(x,y,box)<r+4 || Array.from({length:24},(_,j)=>(j+1)/24)
        .some(t=>distance(ax+t*(x-ax),ay+t*(y-ay),box)<2))) continue;
      const box=g.type==='box' ? [g.x*w,g.y*h,(g.x+g.width)*w,(g.y+g.height)*h] : null;
      const covers=box && distance(x,y,box)<r+3;
      const otherFeature=options.deepLeaders && /^(guard|pore)$/.test(entity.id) && marks.some(({entity:other,geometry:g})=>
        other.id!==entity.id && /^(guard|pore)$/.test(other.id) && (g.type==='box' ?
          distance(x,y,[g.x*w,g.y*h,(g.x+g.width)*w,(g.y+g.height)*h])<r+3 :
          Math.hypot(x-geometryAnchor(g)[0]*w,y-geometryAnchor(g)[1]*h)<r+8));
      const score=d+(covers||otherFeature?180:0)+(direction ? (options.deepLeaders?65:18)*(1-(direction[0]*(x-ax)+direction[1]*(y-ay))/d) : 0);
      if(score>=best) continue;
      pick=[x,y]; best=score;
    }
    const [x,y]=pick ?? [clamp(ax,x0+r+1,x0+w-r-1),clamp(ay,r+1,h-r-1)];
    used.push([x,y]);
    if (pick) {
      const d=`M${ax} ${ay}L${x} ${y}`;
      leaders.push(`<path class="im-leader im-casing" d="${d}"/><path class="im-leader" d="${d}"/><circle class="im-terminal" cx="${ax}" cy="${ay}" r="1.8"/><path class="im-leader-hit" ${link} d="${d}"/>`);
    }
    if (g.type==='box') regions.push(`<rect class="im-region-hit" ${link} x="${x0+g.x*w}" y="${g.y*h}" width="${g.width*w}" height="${g.height*h}"/>`);
    if (g.type==='polygon') regions.push(`<polygon class="im-region-hit" ${link} points="${g.points.map(([u,v])=>`${x0+u*w},${v*h}`).join(' ')}"/>`);
    const feature = geometryAnchor(g).map((n,j)=>n*(j ? h : w));
    const glyph=datum(`<circle class="im-pin" cx="${x}" cy="${y}" r="${r}"/>`,{key:entity.id,x,y,feature,featureRadius:options.deepLeaders && /^(guard|pore)$/.test(entity.id) ? 5 : 18,order:number,series:0,name:entity.label,hue:'blue',rows:[['',entity.description]],readoutOnly:true});
    pins.push(`${glyph}<g class="im-pin-number"><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${number}</text></g>`);
  }
  return {raster:{x:x0,y:0,w,h},fullHeight:h,missing:'',svg:`<svg ${inspectionPlot()} data-va-proximity width="${width}" height="${h}" viewBox="0 0 ${width} ${h}" aria-hidden="true" focusable="false">${regions.join('')}${leaders.join('')}${pins.join('')}</svg>`};
}

// The judge composite retains its own gutter labels for review.
export function renderMarginAnnotations(input, width, height, options = {}) {
  if (options.reader) return renderNumberedPlate(input,width,height,options);
  const a = readBound(input).map(m => ({...m, at:geometryAnchor(m.geometry), label:m.entity.label, preferred:options.preferred?.[m.entity.id]}));
  const layout = gutterLayout(a, width, height/width, options.heightLimit, options.widthLimit);
  const {raster:r, placed, skipped, viewportY:top, viewportHeight:fullHeight} = layout;
  const inkStroke = (shape, dashed = false) => shape(`stroke="${dark}" stroke-width="4"`) + shape(`stroke="${paper}" stroke-width="2.5"`) +
    shape(`stroke="${ink}" stroke-width="1.2"${dashed ? ` stroke-dasharray="${dash}"` : ''}`);
  const layers = [], targets = [], labels = [];
  for (const {type, entity, number, geometry:g, segment, box, lines} of placed) {
    const [[ax,ay],[ex,ey]] = segment;
    const shape = g.type === 'box' ? `<rect x="${r.x+g.x*r.w}" y="${r.y+g.y*r.h}" width="${g.width*r.w}" height="${g.height*r.h}"` :
      g.type === 'polygon' ? `<polygon points="${g.points.map(([x,y])=>`${r.x+x*r.w},${r.y+y*r.h}`).join(' ')}"` : null;
    const data = `data-va-part="${entity.id}"`;
    const outline = shape && type !== 'pin' && g.type !== 'point' && (type !== 'callout' || options.outlines);
    const stroke = inkStroke(extra => `<path d="M${ax} ${ay} L${ex} ${ey}" ${extra}/>`);
    const region = outline ? `<g class="va-img-outline">${inkStroke(extra=>`${shape} ${extra}/>`, type !== 'hotspot')}</g>` : '';
    layers.push(`<g ${data} class="va-img-mark">${region}${stroke}<circle data-va-anchor="${entity.id}" cx="${ax}" cy="${ay}" r="3.2" fill="${paper}" stroke="${dark}" stroke-width="1.5"/></g>`);
    if (type === 'hotspot' && outline) {
      const area = g.type === 'box' ? g.width*g.height : Math.abs(g.points.reduce((sum,[x,y],i)=>{
        const [nx,ny] = g.points[(i+1)%g.points.length]; return sum+x*ny-y*nx;
      },0)) / 2;
      targets.push({area, svg:`${shape} ${data} data-hotspot="${number}" class="va-img-hotspot-target" opacity="0"/>`});
    }
    const x = box.x+box.w/2, y = box.y+box.h/2-17*(lines.length-1)/2;
    labels.push(`<g data-entity="${entity.id}" ${data} class="va-img-gutter-label"${type === 'hotspot' ? ` data-hotspot="${number}"` : ''}>` +
      `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="3" fill="${paper}"/>` +
      `<text x="${x}" y="${y}" fill="${dark}" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="14" font-weight="650">` +
      lines.map((line,i)=>`<tspan x="${x}" dy="${i?17:0}">${escapeText(line)}</tspan>`).join('') + '</text></g>');
  }
  // Numbered groups keep their stable source order, independent of which gutter they use.
  const missing = skipped.length ? `<ul class="va-img-unplotted">${skipped.map(m=>`<li>${escapeText(m.entity.label)} (see part notes)</li>`).join('')}</ul>` : '';
  const regions = targets.sort((a,b)=>b.area-a.area).map(t=>t.svg).join('');
  return {layout, raster:{...r,y:r.y-top}, missing, fullHeight, svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${fullHeight}" viewBox="0 ${top} ${width} ${fullHeight}" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">${layers.join('')}${regions}${labels.join('')}</svg>`};
}

/** The native disclosure is the keyboard-operable counterpart to each hotspot.
 * Use a per-image group ID (unique in the document) for exclusive disclosure. */
export function renderAnnotationKey(input, groupId, {showPositions = true} = {}) {
  requireThat(isId(groupId), 'Supply a unique key group ID.');
  const items = numberedTextKey(input).map(k => {
    const label = `${k.number}. ${escapeText(k.label)}`, note = escapeText(k.description + (showPositions ? ` ${k.position}` : ''));
    return `<li value="${k.number}">${k.type === 'hotspot' ?
      `<details name="${groupId}" data-hotspot-note="${k.number}"><summary style="min-height:24px;min-width:24px;outline-offset:2px">${label}</summary><p>${note}</p></details>` :
      `<p>${label} — ${note}</p>`}</li>`;
  });
  return `<ol aria-label="Image annotation key" style="list-style:none;padding-inline-start:0">${items.join('')}</ol>`;
}
