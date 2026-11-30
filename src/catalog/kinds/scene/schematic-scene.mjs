import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
import { badge, bindNotes, bindParts, bindRelations, box, choice, composition, geometry, key, LIMIT, n, notesField, path, point, relationAlt, relationsFallback, relationsField, sceneExample, sceneStyles, shapeGroup, svg } from '../../lib/scene/core.mjs';

import { arrow2d, callouts, labelName, profileNames, sceneDescriptions, symbol2d, symbolStyles } from '../../lib/scene/symbols2d.mjs';

export const id = 'schematic-scene';
// Boxes are scene coordinates, not measurements. Omit all boxes for a simple keyed arrangement.
const location = point(24, 24);
const partSchema = object({ entity: identifier, box: box(24, 24), shape: choice('rect', 'ellipse'), symbol: choice(...profileNames), labelAt: location }, ['entity']);
const trace = object({ relation: identifier, kind: choice('light-ray', 'flow', 'wire'), points: list(location, 2, 12, false) });
export const schema = object({ parts: list(partSchema, 1, LIMIT), relations: relationsField, traces: list(trace, 1, 18), notes: notesField }, ['parts']);

const right = a => a.x + a.width;
const bottom = a => a.y + a.height;
const separate = (a, b) => right(a) < b.x || right(b) < a.x || bottom(a) < b.y || bottom(b) < a.y;
const inside = (a, b) => a.x >= b.x && a.y >= b.y && right(a) <= right(b) && bottom(a) <= bottom(b) && (a.width < b.width || a.height < b.height);
function defaultBox(i, count) {
  const columns = Math.min(count, count > 8 ? 3 : 2), w = 24 / columns, h = count === 1 ? 12 : 5;
  return { x: (i % columns) * w + 1, y: Math.floor(i / columns) * 6 + 1, width: w - 2, height: h - 1 };
}

export function compile({ parts, relations = [], traces = [], notes }, ctx) {
  const placed = bindParts(parts, ctx).map((p, i) => {
    const at = `/fields/parts/${i}/box`;
    geometry(!!p.box === !!parts[0].box, at, 'Place all parts or let the renderer place all of them.', 'Provide a box for every part, or omit every box.');
    const b = p.box ?? defaultBox(i, parts.length);
    geometry(right(b) <= 24 && bottom(b) <= 24, at, 'The box leaves the scene grid.', 'Keep the right and lower edges within 24 units.');
    return { ...p, box: b, shape: p.shape ?? 'rect' };
  });
  const links = bindRelations(relations, placed, ctx).map((r, i) => {
    const a = r.a.box, b = r.b.box;
    const explicitlyTraced = traces.some(t => t.relation === r.id);
    const valid = r.kind === 'inside' ? r.b.shape === 'rect' && inside(a, b) : r.kind === 'above' ? bottom(a) <= b.y : explicitlyTraced || separate(a, b);
    geometry(valid, `/fields/relations/${i}`, 'The drawn arrangement contradicts or obscures the bound relationship.', 'Use complete placement boxes. Fit inner parts within a rectangle; leave a gap for separated parts or connectors.');
    return { id: r.id, kind: r.kind, from: r.from, to: r.to, text: r.text, fromEntity: r.fromEntity, toEntity: r.toEntity };
  });
  const boundNotes = bindNotes(ctx, notes);
  const byId = new Map(placed.map(p => [p.id, p]));
  const paths = traces.map((t, i) => {
    const at = `/fields/traces/${i}`, edge = links.find(r => r.id === t.relation);
    requireAt(edge && edge.kind === (t.kind === 'wire' ? 'linked' : 'flow'), `${at}/relation`, 'Trace a checked relationship with the matching route kind.');
    const points = t.points.map(p => ({ ...p }));
    const entry = ({ box }) => {
      for (const [j, q] of points.slice(1).entries()) {
        const a = points[j];
        // Liang–Barsky intersection against the approved box.
        let low = 0, high = 1;
        for (const [origin, delta, min, max] of [[a.x,q.x-a.x,box.x,right(box)],[a.y,q.y-a.y,box.y,bottom(box)]]) {
          if (delta === 0) { if (origin < min || origin > max) { low = Infinity; break; } }
          else { const t0=(min-origin)/delta, t1=(max-origin)/delta; low=Math.max(low,Math.min(t0,t1)); high=Math.min(high,Math.max(t0,t1)); }
        }
        if (low <= high) return j + low;
      }
      return Infinity;
    };
    const from = entry(byId.get(edge.from)), to = entry(byId.get(edge.to));
    geometry(points.slice(1).every((p,j)=>p.x!==points[j].x || p.y!==points[j].y) && Number.isFinite(from) && Number.isFinite(to) && (t.kind === 'wire' || from < to),
      `${at}/points`, 'A route must touch both bound parts in the correct direction and have distinct consecutive points.', 'Move waypoints through the bound parts in relation order.');
    return { ...t, points, text: edge.text };
  });
  return { spec: { parts: placed, links, paths, notes: boundNotes }, alt: [items(placed.map(p => `${p.label}${p.symbol ? ` (${labelName(p.symbol)})` : ''}: ${p.description}`)), ...relationAlt(links),
    ...(paths.length ? [items(paths.map(t => `${labelName(t.kind)}: ${t.text} Path in diagram coordinates: ${t.points.map(p=>`(${p.x}, ${p.y})`).join(' → ')}`), false)] : []), ...boundNotes.map(paragraph)], diagnostics: [] };
}

const STEP = 13, PAD = 12;
const center = b => [(b.x + b.width / 2) * STEP + PAD, (b.y + b.height / 2) * STEP + PAD];
function terminal(a, b) {
  const [x, y] = center(a.box), [otherX, otherY] = center(b.box);
  const dx = otherX - x, dy = otherY - y, rx = a.box.width * STEP / 2, ry = a.box.height * STEP / 2;
  const t = 1 / (a.shape === 'ellipse' ? Math.hypot(dx / rx, dy / ry) : Math.max(Math.abs(dx / rx), Math.abs(dy / ry)));
  return [x + dx * t, y + dy * t];
}

export function render(spec) {
  const { parts, links, notes, paths = [] } = spec, byId = new Map(parts.map(p => [p.id, p]));
  const xy = p => [PAD + p.x * STEP, PAD + p.y * STEP];
  const height = PAD * 2 + STEP * Math.max(...parts.map(p => Math.max(bottom(p.box) + (p.labelAt ? 0 : 2), p.labelAt?.y ?? 0)), ...paths.flatMap(t => t.points.map(p => p.y)));
  // Larger enclosures are painted first; keyed labels sit on a free part of their upper edge.
  const nested = parts.map((p, i) => ({ p, i })).sort((a, b) => b.p.box.width * b.p.box.height - a.p.box.width * a.p.box.height);
  const marks = nested.map(({ p, i }) => {
    const { x, y, width, height } = p.box, [cx, cy] = center(p.box);
    const enclosure = links.some(r => r.kind === 'inside' && r.to === p.id);
    const body = p.symbol ? symbol2d(p.symbol, ...xy(p.box), width * STEP, height * STEP) : p.shape === 'ellipse' ? `<ellipse class="scene-face" cx="${cx}" cy="${cy}" rx="${width * STEP / 2}" ry="${height * STEP / 2}"/>` :
      `<rect class="${enclosure ? 'scene-paper' : 'scene-face'}" x="${PAD + x * STEP}" y="${PAD + y * STEP}" width="${width * STEP}" height="${height * STEP}" rx="${enclosure ? 1 : 4}"/>`;
    return shapeGroup(i, p, body);
  }).join('');
  const connections = links.filter(r => (r.kind === 'linked' || r.kind === 'flow') && !paths.some(t => t.relation === r.id)).map(r => {
    const a = byId.get(r.from), b = byId.get(r.to), [ax, ay] = center(a.box), [bx, by] = center(b.box);
    if (r.kind === 'linked') {
      const [sx, sy] = terminal(a, b), [ex, ey] = terminal(b, a);
      return `<g><title>${escape(r.text)}</title>${path(`M ${sx} ${sy} L ${ex} ${ey}`, 'scene-guide')}</g>`;
    }
    const horizontal = right(a.box) < b.box.x || right(b.box) < a.box.x;
    const toward = (p, cx, cy) => terminal(p, { box: { x: cx / STEP - PAD / STEP, y: cy / STEP - PAD / STEP, width: 0, height: 0 } });
    const [sx, sy] = toward(a, horizontal ? bx : ax, horizontal ? ay : by);
    const [ex, ey] = toward(b, horizontal ? ax : bx, horizontal ? by : ay);
    const m = horizontal ? (sx + ex) / 2 : (sy + ey) / 2;
    const d = `M ${sx} ${sy} ${horizontal ? `H ${m} V ${ey} H ${ex}` : `V ${m} H ${ex} V ${ey}`}`;
    const angle = horizontal ? (bx > ax ? 0 : 180) : (by > ay ? 90 : -90);
    return `<g><title>${escape(r.text)}</title>${path(d, r.kind === 'linked' ? 'scene-guide' : 'scene-edge')}${r.kind === 'flow' ? `<g transform="translate(${n(ex)} ${n(ey)}) rotate(${angle})">${path('M -8 -4 L 0 0 -8 4')}</g>` : ''}</g>`;
  }).join('');
  const rays = paths.map(t => {
    const pts = t.points.map(xy), cls = t.kind === 'light-ray' ? 's2-ray' : t.kind === 'wire' ? 's2-edge' : 's2-flow';
    const first = t.kind === 'light-ray' && pts.length > 2;
    const arrows = first ? arrow2d(pts[1], pts[0], 6) : t.kind === 'wire' ? '' : arrow2d(pts.at(-1), pts.at(-2), 7);
    return `<g data-scene-trace="${t.kind}"><title>${escape(t.text)}</title>${path(`M${pts.map(p=>p.join(' ')).join('L')}`, cls)}${arrows}</g>`;
  }).join('');
  const width = 336;
  const labels = parts.length > 8 ? { extra:0, markup: parts.map((p,i)=>badge(i,...center(p.box))).join('') } : callouts(parts.map(p => {
    const b = p.box, at = p.labelAt ? xy(p.labelAt) : xy({x:b.x+b.width/2,y:b.y+b.height+1.25});
    const [cx,cy] = center(b), [ax,ay] = at;
    const anchor = [Math.max(PAD+b.x*STEP,Math.min(PAD+right(b)*STEP,ax)),Math.max(PAD+b.y*STEP,Math.min(PAD+bottom(b)*STEP,ay))];
    return { label:p.label, at, anchor: ax===cx && ay===cy ? [cx,cy] : anchor };
  }),width,height);
  const linksInWords = links.filter(r => ['flow', 'linked'].includes(r.kind)).map(r => `<li><strong><bdi>${escape(byId.get(r.from).label)}</bdi> ${r.kind === 'flow' ? '→' : '—'} <bdi>${escape(byId.get(r.to).label)}</bdi></strong><bdi>${escape(r.text)}</bdi></li>`).join('');
  const top = Math.max(0, Math.min(...parts.flatMap(p => [p.box.y, p.labelAt?.y ?? p.box.y]), ...paths.flatMap(t => t.points.map(p => p.y))) * STEP - STEP);
  return composition(svg(width, height + labels.extra - top, `<g transform="translate(0 ${-top})">${connections}${marks}${rays}${labels.markup}</g>`), parts.length > 8 ? key(parts) : sceneDescriptions(parts), notes) + (linksInWords ? `<ul class="sc-transfers" aria-label="Transfers">${linksInWords}</ul>` : '');
}

export const fallback = relationsFallback;
export const styles = symbolStyles(id) + sceneStyles(id, `
[data-va-kind="${id}"] .scene-svg { max-inline-size: 860px; border: 1px solid var(--va-grid); border-radius: 8px; background: var(--va-paper-2); }
[data-va-kind="${id}"] .scene-key summary { font: ${titleFace(16)}; }
[data-va-kind="${id}"] .scene-key p { font: ${readingFace(14)}; }
[data-va-kind="${id}"] .sc-transfers { padding: 0; margin: 8px 0; list-style: none; }
[data-va-kind="${id}"] .sc-transfers li { font: ${readingFace(14)}; padding: 5px 7px; border-block-start: 1px solid var(--va-grid); }
[data-va-kind="${id}"] .sc-transfers strong { display: block; color: var(--va-hue-ink); font: ${labelFace()}; }
`);

const part = (entity,symbol,x,y,width,height,lx,ly) => ({entity,symbol,box:{x,y,width,height},labelAt:{x:lx,y:ly}});
const route = (relation,kind,points) => ({relation,kind,points:points.map(([x,y])=>({x,y}))});
export const examples = [
  sceneExample(id, 'introductory', {
    caption: 'From a tank through a valve', prompt: 'Trace the path from the storage tank through the open valve into an outlet pipe.',
    parts: [['tank', 'Storage tank', 'The vessel holds water above the outlet.'], ['valve', 'Open valve', 'The valve lets water pass from the tank.'], ['pipe', 'Outlet pipe', 'The pipe carries water away from the valve.']],
    links: [['tank-valve', 'flow', 'tank', 'valve', 'Water leaves the tank and reaches the valve.'], ['valve-pipe', 'flow', 'valve', 'pipe', 'The open valve passes water into the outlet pipe.']],
    fields: { parts: [part('tank','tank',1,2,7,8,4,12),part('valve','valve',10,4,5,4,12,2),part('pipe','pipe',16,4,7,4,19,10)], relations: ['tank-valve','valve-pipe'], traces: [route('tank-valve','flow',[[4,6],[9,6],[11,6]]),route('valve-pipe','flow',[[11,6],[17,6],[22,6]])] },
  }),
  sceneExample(id, 'advanced', {
    caption: 'A refracting telescope and its guide scope', prompt: 'For an undergraduate observing lab, distinguish the main optical path inside the tube from the separate guiding instrument.',
    parts: [['tube', 'Main tube', 'The optical barrel holds the objective on the same axis as the detector.'], ['objective', 'Convex objective', 'Parallel on-axis rays bend at the converging lens and meet at a real focus.'], ['camera', 'Sensor at focus', 'The science camera is positioned so its detector is at the focal plane.'], ['guide', 'Guide scope', 'A separate small telescope tracks a guide star.']],
    links: [['objective-in', 'inside', 'objective', 'tube', 'The objective sits at the entrance of the main tube.'], ['focus-light', 'flow', 'objective', 'camera', 'Parallel rays pass through the objective and converge on the camera detector.'], ['guide-above', 'above', 'guide', 'tube', 'The guide scope is mounted above the main tube.']],
    notes: { optical: 'Side cutaway · rays and parts are schematic, not to scale.' },
    fields: { parts: [part('tube','tube',3,6,17,10,12,20),part('objective','convex-lens',4,7,2,8,4,17),part('camera','sensor',19,8,5,6,20,17),part('guide','tube',7,2,10,3,12,1)], relations: ['objective-in','focus-light','guide-above'], notes: ['optical'], traces: [8,11,14].map(y=>route('focus-light','light-ray',[[0,y],[2,y],[5,y],[21,11]])) },
  }),
];
