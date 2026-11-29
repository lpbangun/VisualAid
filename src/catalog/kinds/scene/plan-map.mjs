import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { badge, bindNotes, bindParts, bindRelations, box, choice, composition, geometry, key, line, LIMIT, notesField, path, point, relationAlt, relationsFallback, relationsField, sceneExample, sceneStyles, shapeGroup, svg, title } from '../../lib/scene/core.mjs';

import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';

import { callouts, sceneDescriptions, symbol2d, symbolStyles } from '../../lib/scene/symbols2d.mjs';

export const id = 'plan-map';
const X = 16, Y = 10, gridPoint = point(X, Y), STEP = 18, PAD = 20;
const area = ['building', 'area', 'water'];
const route = ['path', 'road', 'river', 'contour'];
const mark = object({ entity: identifier, kind: choice(...area, ...route, 'point', 'tree'), box: box(X, Y), at: gridPoint, waypoints: list(gridPoint, 2, 9), badge: gridPoint }, ['entity', 'kind']);
export const schema = object({ marks: list(mark, 2, LIMIT), relations: relationsField, north: identifier,
  scale: { ...identifier, description: 'Checked claim of the distance represented by four grid units, such as “20 m”. Omit for a not-to-scale plan.' }, notes: notesField }, ['marks', 'relations']);
const same = (a, b) => a.x === b.x && a.y === b.y;
const xy = ({ x, y }) => [PAD + x * STEP, PAD + y * STEP];
const coords = p => `(${p.x}, ${p.y})`;
const scaleText = 'Plan view · not to scale';

export function compile({ marks, relations, north, scale, notes }, ctx) {
  const placed = bindParts(marks, ctx, 'marks').map((p, i) => {
    const at = `/fields/marks/${i}`;
    const geometryKey = area.includes(p.kind) ? 'box' : route.includes(p.kind) ? 'waypoints' : 'at';
    geometry(p[geometryKey] && ['box', 'waypoints', 'at'].filter(k => p[k]).length === 1, at, `A ${p.kind} uses ${geometryKey} only.`, 'Use one geometry field matching the mark kind.');
    if (p.box) geometry(p.box.x + p.box.width <= X && p.box.y + p.box.height <= Y, `${at}/box`, 'This area leaves the map.', 'Keep the box inside the map grid.');
    const middle = p.waypoints?.[Math.floor((p.waypoints.length - 1) / 2)];
    const near = p.badge && p.waypoints ? p.waypoints.reduce((a,b)=>Math.hypot(a.x-p.badge.x,a.y-p.badge.y)<=Math.hypot(b.x-p.badge.x,b.y-p.badge.y)?a:b) : middle;
    const anchor = p.at ?? near ?? { x: p.box.x + p.box.width / 2, y: p.box.y + p.box.height / 2 };
    return { ...p, anchor, keyAt: p.badge ?? anchor };
  });
  placed.forEach((p, i) => {
    const { keyAt: a } = p;
    geometry(placed.slice(0, i).every(({ keyAt: b }) => Math.abs(a.x - b.x) >= 1.3 || Math.abs(a.y - b.y) >= 1.5), `/fields/marks/${i}/badge`, 'Two map labels would overlap.', 'Set a badge position clear of other labels.');
    const within = p.box && a.x >= p.box.x && a.x <= p.box.x+p.box.width && a.y >= p.box.y && a.y <= p.box.y+p.box.height;
    geometry(!p.badge || within || Math.hypot(a.x - p.anchor.x, a.y - p.anchor.y) <= 4, `/fields/marks/${i}/badge`, 'The label is too far from its mark.', 'Keep an offset badge within four layout units of its anchor.');
  });
  const links = bindRelations(relations, placed, ctx);
  links.forEach((r, i) => {
    if (r.kind !== 'inside') return;
    const b = r.b.box;
    const points = r.a.waypoints ?? (r.a.box ? [r.a.box, { x: r.a.box.x + r.a.box.width, y: r.a.box.y + r.a.box.height }] : [r.a.at]);
    geometry(b && points.every(p => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height), `/fields/relations/${i}`,
      'The mapped feature must be within the bounds of its enclosing area.', 'Adjust the positions to match the bound containment relationship.');
  });
  const orientation = north ? ctx.claim(north, '/fields/north') : null;
  const distance = scale ? ctx.claim(scale, '/fields/scale') : null;
  requireAt(!distance || (/^(?:[0-9]{1,6})(?:\.[0-9]{1,3})? (?:mm|cm|m|km|ft|mi)$/.test(distance) && parseFloat(distance) > 0), '/fields/scale', 'Use a checked positive distance with a unit for four grid units.');
  const boundNotes = bindNotes(ctx, notes);
  const rows = placed.map((p, i) => [String(i + 1), p.label, `${p.kind}: ${p.waypoints ? p.waypoints.map(coords).join(' → ') : p.at ? coords(p.at) : `${coords(p.box)} to ${coords({ x: p.box.x + p.box.width, y: p.box.y + p.box.height })}`}`, p.description]);
  return { spec: { placed, orientation, distance, notes: boundNotes }, alt: [paragraph(`${distance ? `Scale: four layout units represent ${distance}` : scaleText}. ${orientation ? `North is up. ${orientation} ` : ''}Layout coordinates increase to the right and downward from the top left.`),
    table(['Key', 'Feature', 'Plan position', 'Detail'], rows), ...relationAlt(links), ...boundNotes.map(paragraph)], diagnostics: [] };
}

export function render({ placed, orientation, distance, notes }) {
  const mapWidth = X * STEP + 2 * PAD, height = Y * STEP + 2 * PAD, width = mapWidth + 20;
  const map = `<rect class="scene-bound" x="${PAD}" y="${PAD}" width="${X * STEP}" height="${Y * STEP}" rx="2"/>`;
  const compass = orientation ? `<g transform="translate(${mapWidth + 2} 29)">${title(0, 0, 'N', 'middle')}${path('M 0 8 V 31 M -4 16 L 0 8 4 16', 'scene-edge')}</g>` : '';
  const scale = distance ? `<g transform="translate(${mapWidth - 4*STEP - 20} ${height - 2})"><text x="0" y="15" class="s2-meta">0</text><text x="${4*STEP}" y="15" class="s2-meta" text-anchor="end">${distance}</text>${path(`M0 -6 V0 H${4*STEP} V-6 M${2*STEP} 0V-4`, 'scene-edge')}</g>` : `<text class="s2-meta" text-anchor="end" x="${mapWidth-20}" y="${height-4}">Not to scale</text>`;
  const features = placed.map((p, i) => {
    let z = 2, body;
    if (p.box) {
      const [x, y] = xy(p.box), width = p.box.width * STEP, height = p.box.height * STEP;
      const cls = { water: 'scene-water', building: 'scene-face', area: 'scene-region' }[p.kind];
      z = p.kind === 'building' ? 2 : 0;
      body = `<rect class="${cls}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${p.kind === 'water' ? 7 : 1}"/>`;
      if (p.kind === 'water') for (let v = 7; v < height - 4; v += 10) {
        const s = Math.min(5, (width - 8) / 4);
        body += path(`M ${x + 4} ${y + v} q ${s} -4 ${s * 2} 0 t ${s * 2} 0`, 'scene-leader');
      }
      if (p.kind === 'building') body += line(x + 3, y + height - 4, x + width - 3, y + height - 4, 'scene-edge');
    } else if (p.waypoints) {
      const d = `M ${p.waypoints.map(p => xy(p).join(' ')).join(' L ')}`;
      body = p.kind === 'river' ? path(d, 'scene-river-bank') + path(d, 'scene-river') : path(d, {road:'scene-road',contour:'scene-contour',path:'scene-trail'}[p.kind]) + (p.kind === 'road' ? path(d, 'scene-road-center') : '');
      z = 1;
    } else {
      const [x, y] = xy(p.at);
      body = p.kind === 'tree' ? symbol2d('tree',x-11,y-13,22,22) : path(`M ${x} ${y - 5} l 5 5 -5 5 -5 -5 Z`, 'scene-face');
    }
    return { z, body: shapeGroup(i, p, body) };
  }).sort((a, b) => a.z - b.z);
  const records = placed.map(p => {
    const at = xy(p.keyAt), b = p.box;
    const inside = b && p.keyAt.x > b.x && p.keyAt.x < b.x+b.width && p.keyAt.y > b.y && p.keyAt.y < b.y+b.height;
    const anchor = inside ? at : xy(p.anchor);
    if (same(p.keyAt,p.anchor) && !inside) at[1] -= 18;
    return { label:p.label, at, anchor };
  });
  const labels = placed.length > 8 ? {extra:0, markup:records.map(({at,anchor},i)=>line(...anchor,...at)+badge(i,...at)).join('')} :
    callouts(records,width,height+18,[{x:mapWidth-12,y:12,w:28,h:54},{x:mapWidth-120,y:height-21,w:120,h:28},
      ...placed.filter(p=>p.at).map(p=>{const [x,y]=xy(p.at);return {x:x-8,y:y-8,w:16,h:16};})], {size:18});
  const tag = { building: 'Building', area: 'Area', water: 'Water', road: 'Road', river: 'River', contour: 'Contour', tree: 'Tree', path: 'Path', point: 'Site' };
  return composition(svg(width,height+18+labels.extra,map + features.map(f=>f.body).join('') + labels.markup + compass + scale), placed.length > 8 ? key(placed,{ format:p=>({tag:tag[p.kind],description:p.description}) }) : sceneDescriptions(placed,{heading:'Feature notes'}), [...(orientation ? [orientation] : []), ...notes]);
}

export const fallback = relationsFallback;
export const styles = symbolStyles(id) + sceneStyles(id, `
[data-va-kind="${id}"] .scene-svg { max-inline-size: 760px; border: 1px solid var(--va-grid); background: var(--va-paper-2); border-radius: 8px; }
[data-va-kind="${id}"] .s2-name { font: ${titleFace(18)}; }
[data-va-kind="${id}"] .scene-key summary { font: ${titleFace(17)}; border: 1px solid var(--va-grid); border-radius: 4px; }
[data-va-kind="${id}"] .scene-key small, [data-va-kind="${id}"] .scene-badge text { font: ${labelFace()}; }
[data-va-kind="${id}"] :is(.scene-note,.scene-key p) { font: ${readingFace(15)}; }
[data-va-kind="${id}"] .scene-bound { fill: var(--va-paper-2); stroke: var(--va-rule); }
[data-va-kind="${id}"] .scene-water { fill: var(--va-paper); stroke: var(--va-ink-2); stroke-width: 1.5; }
[data-va-kind="${id}"] .scene-region { fill: var(--va-paper-3); stroke: var(--va-hue-ink); stroke-dasharray: 5 3; stroke-width: 1.5; }
[data-va-kind="${id}"] .scene-trail { fill: none; stroke: var(--va-ink-2); stroke-width: 2.5; stroke-dasharray: 2 4; stroke-linecap: round; }
[data-va-kind="${id}"] .scene-road, [data-va-kind="${id}"] .scene-road-center { fill: none; stroke-linecap: round; stroke-linejoin: round; }
[data-va-kind="${id}"] :is(.scene-river-bank,.scene-river,.scene-contour) { fill:none; stroke-linecap:round; stroke-linejoin:round; }
[data-va-kind="${id}"] .scene-river-bank { stroke:var(--va-teal-ink); stroke-width:15; }
[data-va-kind="${id}"] .scene-river { stroke:var(--va-teal-tint); stroke-width:11; }
[data-va-kind="${id}"] .scene-contour { stroke:var(--va-hue-ink); stroke-dasharray:5 3; }
[data-va-kind="${id}"] .scene-road { stroke: var(--va-ink-2); stroke-width: 6; }
[data-va-kind="${id}"] .scene-road-center { stroke: var(--va-paper); stroke-width: 2; }
@media (forced-colors: active) {
  [data-va-kind="${id}"] :is(.scene-bound, .scene-water, .scene-region, .scene-trail, .scene-road, .scene-river-bank, .scene-contour) { stroke: currentColor; }
}`);

const p = (x, y) => ({ x, y });
const region = (entity, kind, x, y, width, height) => ({ entity, kind, box: { x, y, width, height } });
const routeMark = (entity, kind, list, badgeAt) => ({ entity, kind, waypoints: list.map(([x, y]) => p(x, y)), badge: p(...badgeAt) });
function mapExample(level, caption, prompt, parts, links, marks, scale) {
  return sceneExample(id, level, { caption, prompt, parts, links, notes: { north: 'The source plan is oriented north-up.', scale }, fields: { marks, relations: links.map(r => r[0]), north: 'north', scale: 'scale' } });
}
export const examples = [
  mapExample('introductory', 'Finding the hall in a medieval castle ward', 'For a school history notebook, locate the hall and well after entering through the south gate.', [
    ['ward', 'Inner ward', 'The enclosed yard lies north of the gate.'], ['hall', 'Great hall', 'The hall stands along the eastern edge of the yard.'], ['well', 'Well', 'The well is in the northwest part of the yard.'], ['gate', 'South gate', 'The gate opens into the inner ward.'],
  ], [['hall-in', 'inside', 'hall', 'ward', 'The hall is inside the inner ward.'], ['well-in', 'inside', 'well', 'ward', 'The well is inside the inner ward.'], ['gate-access', 'linked', 'gate', 'ward', 'The south gate gives access to the ward.']], [
    { ...region('ward', 'area', 1, 1, 14, 7), badge: p(7, 2) }, { ...region('hall', 'building', 11, 2, 3, 4), badge:p(12,1) }, { entity: 'well', kind: 'point', at: p(4, 3), badge: p(3, 2) }, { ...region('gate', 'building', 7, 7, 2, 2), badge:p(8,10) },
  ], '20 m'),
  mapExample('advanced', 'Access routes around a salt-marsh survey', 'For an undergraduate field methods notebook, distinguish the public road from the survey path and locate both sampling stations relative to the tidal creek.', [
    ['marsh', 'Salt marsh', 'The survey zone occupies most of the low ground west of the creek.'], ['creek', 'Tidal creek', 'The creek runs along the eastern edge of the survey.'], ['road', 'Coast road', 'The public road skirts the marsh on its western side.'], ['footpath', 'Survey path', 'The field team follows the path east from the coast road, then turns south.'], ['station-a', 'Station A', 'The northern stop lies at the turn in the survey path.'], ['station-b', 'Station B', 'The southern stop looks across the creek.'], ['hut', 'Field hut', 'Field equipment is stored west of the road.'],
  ], [['road-path', 'linked', 'road', 'footpath', 'The survey path leaves the coast road.'], ['path-a', 'linked', 'footpath', 'station-a', 'Station A is at the turn in the survey path.'], ['path-b', 'linked', 'footpath', 'station-b', 'Station B is at the southeast end of the survey path.'], ['a-in', 'inside', 'station-a', 'marsh', 'Station A is in the marsh.'], ['b-in', 'inside', 'station-b', 'marsh', 'Station B is on the marsh edge.']], [
    { ...region('marsh', 'area', 5, 1, 9, 8), badge: p(7, 2) }, routeMark('creek', 'river', [[15,0],[15,2],[14,4],[15,6],[14,8],[15,10]], [12,0]), routeMark('road', 'road', [[4, 0], [4, 3], [3, 7], [3, 10]], [1, 2]),
    routeMark('footpath', 'path', [[4, 3], [8, 4], [11, 4], [11, 7], [14, 8]], [8, 6]), { entity: 'station-a', kind: 'point', at: p(11, 4), badge: p(12, 2) }, { entity: 'station-b', kind: 'point', at: p(14, 8), badge: p(11, 9) }, {...region('hut', 'building', 0, 5, 2, 2),badge:p(1,8)},
  ], '40 m'),
];
