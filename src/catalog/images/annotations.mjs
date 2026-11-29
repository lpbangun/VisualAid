import { createRequire } from 'node:module';
import { exact, isId } from '../../spec.mjs';
import { copyJSON, requireThat } from '../../library/schema.mjs';
import { isBox, isLocation, isPoint, MAX_ANNOTATIONS, plainText } from './contracts.mjs';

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

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const between = (n, a, b) => n >= Math.min(a, b) && n <= Math.max(a, b);
const onSegment = (a, b, p) => cross(a, b, p) === 0 && between(p[0], a[0], b[0]) && between(p[1], a[1], b[1]);
function intersects(a, b, c, d) {
  return onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b) ||
    (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0);
}
function isPolygon(p) {
  if (!exact(p, ['type', 'points']) || p.type !== 'polygon' || !Array.isArray(p.points) ||
      p.points.length < 3 || p.points.length > 32 || !p.points.every(isPoint) ||
      new Set(p.points.map(x => x.join(','))).size !== p.points.length) return false;
  const n = p.points.length, at = i => p.points[i % n];
  let area = 0;
  for (let i = 0; i < n; i++) {
    if (cross(at(i), at(i + 1), at(i + 2)) === 0) return false; // no flat vertices or backtracking
    area += at(i)[0] * at(i + 1)[1] - at(i + 1)[0] * at(i)[1];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (intersects(at(i), at(i + 1), at(j), at(j + 1))) return false;
    }
  }
  return Math.abs(area) > 1e-10;
}
const geometryFits = (type, g) => type === 'pin' ? isLocation(g) && g.type === 'point' :
  type === 'callout' ? isLocation(g) || isPolygon(g) : isBox(g) || isPolygon(g);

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

/** Model locations may supply boxes but not polygons or prose. A point does not
 * justify inventing a region (or its hotspot). Keep original ordinals on loss. */
export function locateAnnotations(bound, parts) {
  const byId = new Map(parts.map(p => [p.id, p.location]));
  const annotations = [], dropped = [];
  for (const m of bound) {
    let geometry = byId.get(m.entity.id);
    if (geometry?.type === 'box' && m.type === 'pin') geometry = {type:'point', at:geometryAnchor(geometry)};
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

// The margin plate is shared by previews and the verification composite. The
// dark/light double line is legible over both bright and dark image details.
export function renderMarginAnnotations(input, width, height) {
  if (input.length > 8) return {svg:renderAnnotationOverlay(input, width, height), fullHeight:height};
  const a = readBound(input).map(m => ({...m, at:geometryAnchor(m.geometry)}));
  if (!a.length) return {svg:'', fullHeight:height};
  const columns = Math.min(a.length, width >= 580 ? 4 : 3), cell = width / columns;
  const maxChars = Math.max(8, Math.floor((cell - 12) / 8.6));
  function wrap(label) {
    const lines = [''];
    for (let word of label.split(/\s+/u)) {
      while (word.length > maxChars) {
        if (lines.at(-1)) lines.push('');
        lines[lines.length - 1] = word.slice(0, maxChars - 1) + '‐';
        lines.push(''); word = word.slice(maxChars - 1);
      }
      if ((lines.at(-1) + ' ' + word).length > maxChars) lines.push(word);
      else lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
    }
    return lines;
  }
  // Put the nearest marks on the nearest edge for crowded plates so labels
  // occupy at most two rows at either edge. Keep horizontal order on each row.
  const sorted = [...a].sort((p,q) => p.at[1] - q.at[1]);
  const upperCount = height > width ? sorted.filter(m => m.at[1] < .5).length : a.length <= columns ? 0 : Math.floor(a.length / 2);
  const top = sorted.slice(0, upperCount), bottom = sorted.slice(upperCount);
  const plan = group => {
    const rows = [];
    [...group].sort((p,q) => p.at[0] - q.at[0]).forEach((m,i) => {
      const row = Math.floor(i / columns);
      (rows[row] ??= []).push({...m, words:wrap(m.entity.label)});
    });
    return rows.map(items => ({items, depth:16 + 18 * Math.max(...items.map(m => m.words.length))}));
  };
  const t = plan(top), b = plan(bottom);
  const margin = rows => rows.reduce((sum,r) => sum + r.depth, 0);
  const offset = margin(t), fullHeight = offset + height + margin(b);
  const inkStroke = (shape, dashed = false) => `${shape(`stroke="${dark}" stroke-width="5"`)}${shape(`stroke="${paper}" stroke-width="3"`)}${shape(`stroke="${ink}" stroke-width="1.25"${dashed ? ` stroke-dasharray="${dash}"` : ''}`)}`;
  let leaders = '';
  const labels = [];
  for (const [rows, before] of [[t,true],[b,false]]) {
    let y = before ? offset : offset + height;
    for (const {items, depth} of rows) {
      const edge = before ? offset : offset + height;
      items.forEach(({at, geometry:g, words, entity, type, number}, i) => {
        const lx = (i + .5) * width / items.length, ly = before ? y - 9 : y + 9;
        const [ax, ay] = [at[0] * width, offset + at[1] * height];
        const d = `M${ax},${ay} L${lx},${edge} V${ly}`;
        leaders += inkStroke(stroke => `<path d="${d}" ${stroke}/>`);
        if (type === 'region' || type === 'hotspot') {
          const shape = g.type === 'box' ? `<rect x="${g.x * width}" y="${offset + g.y * height}" width="${g.width * width}" height="${g.height * height}"` :
            `<polygon points="${g.points.map(([x,y]) => `${x * width},${offset + y * height}`).join(' ')}"`;
          leaders += inkStroke(stroke => `${shape} ${stroke}/>`, type === 'region');
          if (type === 'hotspot') leaders += `${shape} data-hotspot="${number}" class="va-img-hotspot-target"/>`;
        }
        leaders += `<circle data-va-anchor="${entity.id}" cx="${ax}" cy="${ay}" r="3.5" fill="${paper}" stroke="${dark}" stroke-width="1.5"/>`;
        const lineY = before ? ly - 4 - 18 * (words.length - 1) : ly + 14;
        labels[number] = `<g data-entity="${entity.id}"${type === 'hotspot' ? ` data-hotspot="${number}"` : ''}>` +
          (type === 'hotspot' ? `<rect x="${lx-cell/2+2}" y="${lineY-19}" width="${cell-4}" height="${Math.max(26, 18 * words.length + 8)}" opacity="0"/>` : '') +
          `<text x="${lx}" y="${lineY}" fill="${dark}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="650">` +
          words.map((word,j) => `<tspan x="${lx}" dy="${j ? 18 : 0}">${escapeText(word)}</tspan>`).join('') + '</text></g>';
      });
      y += before ? -depth : depth;
    }
  }
  return {offset, fullHeight, svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${fullHeight}" viewBox="0 0 ${width} ${fullHeight}" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">${leaders}${labels.join('')}</svg>`};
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
