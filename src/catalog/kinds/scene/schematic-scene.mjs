import { identifier, items, list, object, paragraph } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
import { badge, bindNotes, bindParts, bindRelations, box, choice, composition, geometry, key, LIMIT, n, notesField, path, relationAlt, relationsFallback, relationsField, sceneExample, sceneStyles, shapeGroup, svg } from '../../lib/scene/core.mjs';

export const id = 'schematic-scene';
// Boxes are scene coordinates, not measurements. Omit all boxes for a simple keyed arrangement.
const partSchema = object({ entity: identifier, box: box(24, 24), shape: choice('rect', 'ellipse') }, ['entity']);
export const schema = object({ parts: list(partSchema, 1, LIMIT), relations: relationsField, notes: notesField }, ['parts']);

const right = a => a.x + a.width;
const bottom = a => a.y + a.height;
const separate = (a, b) => right(a) < b.x || right(b) < a.x || bottom(a) < b.y || bottom(b) < a.y;
const inside = (a, b) => a.x >= b.x && a.y >= b.y && right(a) <= right(b) && bottom(a) <= bottom(b) && (a.width < b.width || a.height < b.height);
function defaultBox(i, count) {
  const columns = Math.min(count, count > 8 ? 3 : 2), w = 24 / columns, h = count === 1 ? 12 : 5;
  return { x: (i % columns) * w + 1, y: Math.floor(i / columns) * 6 + 1, width: w - 2, height: h - 1 };
}

export function compile({ parts, relations = [], notes }, ctx) {
  const placed = bindParts(parts, ctx).map((p, i) => {
    const at = `/fields/parts/${i}/box`;
    geometry(!!p.box === !!parts[0].box, at, 'Place all parts or let the renderer place all of them.', 'Provide a box for every part, or omit every box.');
    const b = p.box ?? defaultBox(i, parts.length);
    geometry(right(b) <= 24 && bottom(b) <= 24, at, 'The box leaves the scene grid.', 'Keep the right and lower edges within 24 units.');
    return { ...p, box: b, shape: p.shape ?? 'rect' };
  });
  const links = bindRelations(relations, placed, ctx).map((r, i) => {
    const a = r.a.box, b = r.b.box;
    const valid = r.kind === 'inside' ? r.b.shape === 'rect' && inside(a, b) : r.kind === 'above' ? bottom(a) <= b.y : separate(a, b);
    geometry(valid, `/fields/relations/${i}`, 'The drawn arrangement contradicts or obscures the bound relationship.', 'Use complete placement boxes. Fit inner parts within a rectangle; leave a gap for separated parts or connectors.');
    return { id: r.id, kind: r.kind, from: r.from, to: r.to, text: r.text, fromEntity: r.fromEntity, toEntity: r.toEntity };
  });
  const boundNotes = bindNotes(ctx, notes);
  return { spec: { parts: placed, links, notes: boundNotes }, alt: [items(placed.map(p => `${p.label}: ${p.description}`)), ...relationAlt(links), ...boundNotes.map(paragraph)], diagnostics: [] };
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
  const { parts, links, notes } = spec, byId = new Map(parts.map(p => [p.id, p]));
  const height = PAD * 2 + STEP * Math.max(...parts.map(p => bottom(p.box)));
  // Larger enclosures are painted first; keyed labels sit on a free part of their upper edge.
  const nested = parts.map((p, i) => ({ p, i })).sort((a, b) => b.p.box.width * b.p.box.height - a.p.box.width * a.p.box.height);
  const marks = nested.map(({ p, i }) => {
    const { x, y, width, height } = p.box, [cx, cy] = center(p.box);
    const enclosure = links.some(r => r.kind === 'inside' && r.to === p.id);
    const body = p.shape === 'ellipse' ? `<ellipse class="scene-face" cx="${cx}" cy="${cy}" rx="${width * STEP / 2}" ry="${height * STEP / 2}"/>` :
      `<rect class="${enclosure ? 'scene-paper' : 'scene-face'}" x="${PAD + x * STEP}" y="${PAD + y * STEP}" width="${width * STEP}" height="${height * STEP}" rx="${enclosure ? 1 : 4}"/>`;
    return shapeGroup(i, p, body);
  }).join('');
  const connections = links.filter(r => r.kind === 'linked' || r.kind === 'flow').map(r => {
    const a = byId.get(r.from), b = byId.get(r.to), [ax, ay] = center(a.box), [bx, by] = center(b.box);
    const horizontal = right(a.box) < b.box.x || right(b.box) < a.box.x;
    const toward = (p, cx, cy) => terminal(p, { box: { x: cx / STEP - PAD / STEP, y: cy / STEP - PAD / STEP, width: 0, height: 0 } });
    const [sx, sy] = toward(a, horizontal ? bx : ax, horizontal ? ay : by);
    const [ex, ey] = toward(b, horizontal ? ax : bx, horizontal ? by : ay);
    const m = horizontal ? (sx + ex) / 2 : (sy + ey) / 2;
    const d = `M ${sx} ${sy} ${horizontal ? `H ${m} V ${ey} H ${ex}` : `V ${m} H ${ex} V ${ey}`}`;
    const angle = horizontal ? (bx > ax ? 0 : 180) : (by > ay ? 90 : -90);
    return `<g><title>${escape(r.text)}</title>${path(d, r.kind === 'linked' ? 'scene-guide' : 'scene-edge')}${r.kind === 'flow' ? `<g transform="translate(${n(ex)} ${n(ey)}) rotate(${angle})">${path('M -8 -4 L 0 0 -8 4')}</g>` : ''}</g>`;
  }).join('');
  const badges = parts.map((p, i) => {
    const enclosure = links.some(r => r.kind === 'inside' && r.to === p.id);
    const [x, y] = center(p.box), w = p.box.width * STEP, h = p.box.height * STEP;
    const lines = p.label.split(' ').reduce((out, word) => {
      const first = out.at(-1), proposed = first ? `${first} ${word}` : word;
      if (proposed.length * 7.2 < w - 12) out[out.length - 1] = proposed;
      else out.push(word);
      return out;
    }, ['']).filter(Boolean);
    const label = (cx, cy, align = 'middle') => lines.map((text, j) => `<text class="sc-direct" x="${cx}" y="${cy + (j - (lines.length - 1) / 2) * 15}" text-anchor="${align}" dominant-baseline="central">${escape(text)}</text>`).join('');
    if (enclosure) {
      const start = PAD + p.box.x * STEP, top = PAD + p.box.y * STEP;
      const named = lines.length === 1 && p.label.length * 7.2 < w - 36;
      return badge(i, start + 14, top) + (named ? `<rect class="sc-backing" x="${start + 25}" y="${top - 9}" width="${p.label.length * 7.2 + 12}" height="18"/>${label(start + 30, top, 'start')}` : '');
    }
    return lines.length * 17 + 8 <= h && lines.every(s => s.length * 7.2 < w * (p.shape === 'ellipse' ? .82 : 1) - 10) ? label(x, y) : badge(i, x, y);
  }).join('');
  const linksInWords = links.filter(r => ['flow', 'linked'].includes(r.kind)).map(r => `<li><strong><bdi>${escape(byId.get(r.from).label)}</bdi> ${r.kind === 'flow' ? '→' : '—'} <bdi>${escape(byId.get(r.to).label)}</bdi></strong><bdi>${escape(r.text)}</bdi></li>`).join('');
  return composition(svg(336, height, marks + connections + badges), key(parts), notes) + (linksInWords ? `<ul class="sc-transfers" aria-label="Transfers">${linksInWords}</ul>` : '');
}

export const fallback = relationsFallback;
export const styles = sceneStyles(id, `
[data-va-kind="${id}"] .scene-svg { max-inline-size: 780px; border: 1px solid var(--va-grid); border-radius: 8px; background: var(--va-paper-2); }
[data-va-kind="${id}"] .sc-direct { fill: var(--va-ink); font: ${titleFace(14)}; }
[data-va-kind="${id}"] .sc-backing { fill: var(--va-paper-2); }
[data-va-kind="${id}"] .scene-key summary { font: ${titleFace(16)}; }
[data-va-kind="${id}"] .scene-key p { font: ${readingFace(14)}; }
[data-va-kind="${id}"] .sc-transfers { padding: 0; margin: 8px 0; list-style: none; }
[data-va-kind="${id}"] .sc-transfers li { font: ${readingFace(14)}; padding: 5px 7px; border-block-start: 1px solid var(--va-grid); }
[data-va-kind="${id}"] .sc-transfers strong { display: block; color: var(--va-hue-ink); font: ${labelFace()}; }
`);

export const examples = [
  sceneExample(id, 'introductory', {
    caption: 'Where a beaver pond backs up', prompt: 'For a middle-school geography notebook, show how the dam holds a pond and where the downstream channel starts.',
    parts: [['pond', 'Pond', 'Water pools on the upstream side of the dam.'], ['dam', 'Dam', 'The dam slows the stream and holds water back.'], ['channel', 'Downstream channel', 'Water that passes the dam flows into this channel.']],
    links: [['pond-dam', 'linked', 'pond', 'dam', 'The dam holds the pond on its upstream side.'], ['dam-channel', 'flow', 'dam', 'channel', 'Water that passes the dam goes down the channel.']],
    fields: { parts: [{ entity: 'pond', box: { x: 1, y: 1, width: 9, height: 7 }, shape: 'ellipse' }, { entity: 'dam', box: { x: 12, y: 1, width: 2, height: 7 } }, { entity: 'channel', box: { x: 17, y: 3, width: 6, height: 3 } }], relations: ['pond-dam', 'dam-channel'] },
  }),
  sceneExample(id, 'advanced', {
    caption: 'A refracting telescope and its guide scope', prompt: 'For an undergraduate observing lab, distinguish the main optical path inside the tube from the separate guiding instrument.',
    parts: [['tube', 'Main tube', 'The tube holds the objective and the focuser on a common axis.'], ['objective', 'Objective', 'The objective bends incoming light toward the focus.'], ['focuser', 'Focuser', 'The focuser positions the camera at the image plane.'], ['camera', 'Science camera', 'The camera records the focused image.'], ['guide', 'Guide scope', 'A separate small telescope tracks a guide star.']],
    links: [['objective-in', 'inside', 'objective', 'tube', 'The objective sits at the entrance of the main tube.'], ['focuser-in', 'inside', 'focuser', 'tube', 'The focuser sits at the rear of the main tube.'], ['focus-light', 'flow', 'objective', 'focuser', 'Light travels from objective to focuser.'], ['record-light', 'flow', 'focuser', 'camera', 'The camera receives light from the focuser.'], ['guide-above', 'above', 'guide', 'tube', 'The guide scope is mounted above the main tube.']],
    fields: { parts: [{ entity: 'tube', box: { x: 1, y: 6, width: 17, height: 8 } }, { entity: 'objective', shape: 'ellipse', box: { x: 3, y: 7, width: 2, height: 6 } }, { entity: 'focuser', box: { x: 13, y: 8, width: 4, height: 4 } }, { entity: 'camera', box: { x: 20, y: 7, width: 4, height: 6 } }, { entity: 'guide', box: { x: 6, y: 1, width: 8, height: 3 } }], relations: ['objective-in', 'focuser-in', 'focus-light', 'record-light', 'guide-above'] },
  }),
];
