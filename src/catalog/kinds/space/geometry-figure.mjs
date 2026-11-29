import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { bindEdge, componentPair, edgeField, pairedPlane, pointIndex, pointsAlt, tuple } from '../../lib/space/data.mjs';
import { dot, figure, labelMarks, line, meta, n, padded, paint, plane, short, stylesFor, tint } from '../../lib/space/figure.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';
import { checkPolygon } from './coordinate-plane.mjs';

const angleField = object({ from: identifier, vertex: identifier, to: identifier });
export const id = 'geometry-figure';
export const schema = object({ datasets: componentPair, boundary: list(identifier, 3, 10), constructions: list(edgeField, 1, 10), lengths: list(edgeField, 1, 8), angles: list(angleField, 1, 6) }, ['datasets', 'boundary']);
export const styles = stylesFor(id);

export function compile({ datasets, boundary, constructions = [], lengths = [], angles = [] }, ctx) {
  const data = pairedPlane(datasets, ctx), { points } = data;
  const ends = boundary.map((id, i) => pointIndex(points, id, `/fields/boundary/${i}`));
  checkPolygon(ends.map(i => points[i]), '/fields/boundary');
  const edges = constructions.map((e, i) => bindEdge(e, points, ctx, `/fields/constructions/${i}`));
  const dimensions = lengths.map((e, i) => {
    const edge = bindEdge(e, points, ctx, `/fields/lengths/${i}`), a = points[edge.from], b = points[edge.to];
    return { ...edge, value: Math.hypot(b.x - a.x, b.y - a.y) };
  });
  const arcs = angles.map((a, i) => {
    const at = `/fields/angles/${i}`;
    const [from, vertex, to] = ['from', 'vertex', 'to'].map(k => pointIndex(points, a[k], `${at}/${k}`));
    const A = points[from], V = points[vertex], B = points[to];
    const ux = A.x - V.x, uy = A.y - V.y, vx = B.x - V.x, vy = B.y - V.y;
    const cross = ux * vy - uy * vx, dot = ux * vx + uy * vy;
    requireAt(cross !== 0, at, 'An angle mark needs two non-collinear rays.');
    return { from, vertex, to, right: dot === 0, value: Math.atan2(Math.abs(cross), dot) * 180 / Math.PI };
  });
  const name = i => points[i].label;
  const edgeName = e => `${name(e.from)}–${name(e.to)}`;
  const alt = [paragraph(`Closed boundary: ${ends.map(name).join(' → ')}.`), pointsAlt(data)];
  if (edges.length) alt.push(table(['Construction', 'Note'], edges.map(e => [edgeName(e), e.note || 'Dashed construction segment'])));
  if (dimensions.length) alt.push(table(['Segment', 'Length', 'Note'], dimensions.map(e => [edgeName(e), formatValue(e.value, data.x.unit), e.note || '—'])));
  if (arcs.length) alt.push(table(['Angle', 'Degrees'], arcs.map(a => [`${name(a.from)}–${name(a.vertex)}–${name(a.to)}`, String(a.value)])));
  return { spec: { ...data, ends, edges, dimensions, arcs }, alt, diagnostics: [] };
}

export function render({ x, points, ends, edges, dimensions, arcs }) {
  return figure(w => {
    const p = plane(w, padded(points.map(o => o.x), .20), padded(points.map(o => o.y), .10), { equal: true, h: w < 400 ? 210 : 288 });
    const ps = points.map(o => p.pos(o.x, o.y));
    const marks = points.map((o, i) => ({ x: ps[i][0], y: ps[i][1], label: o.label, position: tuple(o.x, o.y) }));
    const shape = `<polygon class="space-mark" points="${ends.map(i => ps[i].join(',')).join(' ')}" fill="${tint()}" stroke="${paint()}" stroke-width="2.4"/>`;
    const constructions = edges.map(e => {
      const a = ps[e.from], b = ps[e.to];
      if (e.note) marks.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, label: e.note, position: `${points[e.from].label}–${points[e.to].label}` });
      return line(a, b, 'var(--va-ink-3)', '5 4', 1.5);
    }).join('');
    const measures = dimensions.map(e => {
      const a = ps[e.from], b = ps[e.to], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const nx = d ? (b[1] - a[1]) * 4 / d : 0, ny = d ? (a[0] - b[0]) * 4 / d : 0;
      marks.push({ x: mid[0], y: mid[1], label: formatValue(short(e.value), x.unit), position: `${points[e.from].label}–${points[e.to].label}` });
      return line([n(mid[0] - nx), n(mid[1] - ny)], [n(mid[0] + nx), n(mid[1] + ny)], 'var(--va-ink-3)', 'none', 1.3);
    }).join('');
    const angles = arcs.map(({ from, vertex, to, value, right }) => {
      const [x, y] = ps[vertex], a = ps[from], b = ps[to];
      const u = Math.atan2(a[1] - y, a[0] - x), v = Math.atan2(b[1] - y, b[0] - x);
      const turn = Math.atan2(Math.sin(v - u), Math.cos(v - u)), radius = Math.min(20, Math.hypot(a[0] - x, a[1] - y) / 3, Math.hypot(b[0] - x, b[1] - y) / 3);
      const local = (angle, r = radius) => [n(x + Math.cos(angle) * r), n(y + Math.sin(angle) * r)];
      const U = local(u), V = local(v), M = local(u + turn / 2, radius + 8);
      if (!right) marks.push({ x: M[0], y: M[1], label: `${short(value)}°`, position: `at ${points[vertex].label}` });
      const path = right ? `L${n(U[0] + V[0] - x)} ${n(U[1] + V[1] - y)}L${V.join(' ')}` : `A${n(radius)} ${n(radius)} 0 0 ${turn > 0 ? 1 : 0} ${V.join(' ')}`;
      return `<path class="space-mark" d="M${U.join(' ')}${path}" fill="none" stroke="var(--va-ink-3)" stroke-width="1.5"/>`;
    }).join('');
    const labels = labelMarks(marks, w, p.h, { gap: 8 });
    return { h: p.h, key: labels.key, body: shape + constructions + measures + angles + ps.map(([x,y]) => dot(x, y, 3)).join('') + labels.body };
  }, { before: meta('Construction', x.unit === '1' ? 'Unitless' : `Lengths in ${x.unit}`) });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'The square corner of a 3–4–5 triangle', prompt: 'For middle-school geometry, put the right-angle mark where the two legs meet and the lengths directly beside the legs and diagonal.',
    passage: 'A (0,0), B (4,0), C (0,3) are triangle vertices in centimetres. Measure AB, AC, BC and the angle BAC.',
    names: [['A', 'Corner where the legs meet'], ['B', 'End of the four-centimetre leg'], ['C', 'End of the three-centimetre leg']], unit: 'cm',
    components: [['x', 'Horizontal', [0, 4, 0]], ['y', 'Vertical', [0, 0, 3]]],
    fields: { datasets: ['x', 'y'], boundary: ['point-1', 'point-2', 'point-3'], lengths: [{ from: 'point-1', to: 'point-2' }, { from: 'point-1', to: 'point-3' }, { from: 'point-2', to: 'point-3' }], angles: [{ from: 'point-2', vertex: 'point-1', to: 'point-3' }] } }),
  spaceExample(id, 'advanced', { caption: 'A brace triangulates a roof truss', prompt: 'For an engineering statics tutorial, identify the brace and compare the angles it meets at the ridge and sill.',
    passage: 'The truss in metres follows A (0,0), B (8,0), C (6,2), D (2,4), back to A. The brace joins B to D. Mark the brace length and angles DBA and BDC.',
    names: [['A', 'Left sill'], ['B', 'Right sill'], ['C', 'Eave joint'], ['D', 'Ridge joint']], unit: 'm', claims: { brace: 'Brace' },
    components: [['x', 'Horizontal', [0, 8, 6, 2]], ['y', 'Vertical', [0, 0, 2, 4]]],
    fields: { datasets: ['x', 'y'], boundary: ['point-1', 'point-2', 'point-3', 'point-4'], constructions: [{ from: 'point-2', to: 'point-4', claim: 'brace' }],
      lengths: [{ from: 'point-1', to: 'point-2' }, { from: 'point-2', to: 'point-4' }], angles: [{ from: 'point-4', vertex: 'point-2', to: 'point-1' }, { from: 'point-2', vertex: 'point-4', to: 'point-3' }] } }),
];
