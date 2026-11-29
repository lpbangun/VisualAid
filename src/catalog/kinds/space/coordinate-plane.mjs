import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { bindEdge, componentPair, edgeField, numericPlane, pairedPlane, pointIndex, pointsAlt, textOf, tuple } from '../../lib/space/data.mjs';
import { line, paint, stylesFor, tint } from '../../lib/space/figure.mjs';
import { plotPoints } from '../../lib/space/points.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

const polygon = object({ vertices: list(identifier, 3, 10), claim: identifier });
export const id = 'coordinate-plane';
export const schema = object({ dataset: identifier, datasets: componentPair, segments: list(edgeField, 1, 16), polygons: list(polygon, 1, 3) }, []);
export const fallback = ({ dataset, datasets }) => ({ datasets: datasets ?? [dataset] });
export const styles = stylesFor(id);

export function compile({ dataset, datasets, segments = [], polygons = [] }, ctx) {
  requireAt(Boolean(dataset) !== Boolean(datasets), '/fields', 'Choose one numeric dataset or two categorical component datasets.');
  const data = dataset ? numericPlane(dataset, ctx, '/fields/dataset') : pairedPlane(datasets, ctx);
  const { points } = data;
  const edges = segments.map((edge, i) => bindEdge(edge, points, ctx, `/fields/segments/${i}`));
  const faces = polygons.map(({ vertices, claim }, i) => {
    const at = `/fields/polygons/${i}`;
    const ends = vertices.map((key, j) => pointIndex(points, key, `${at}/vertices/${j}`));
    checkPolygon(ends.map(j => points[j]), `${at}/vertices`);
    return { ends, text: ctx.claim(claim, `${at}/claim`) };
  });
  const name = i => textOf(points[i], i);
  return { spec: { ...data, edges, faces }, alt: [...data.titles.map(paragraph), pointsAlt(data),
    ...(edges.length ? [table(['Segment', 'Note'], edges.map(e => [`${name(e.from)} — ${name(e.to)}`, e.note || '—']))] : []),
    ...(faces.length ? [table(['Shape', 'Boundary (closed)'], faces.map(p => [p.text, p.ends.map(name).join(' → ')]))] : []),
  ], diagnostics: [] };
}

export function checkPolygon(points, at) {
  const pointsWithEnd = [...points, points[0]], edges = points.map((a, i) => [a, pointsWithEnd[i + 1]]);
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const on = (a, b, c) => c.x >= Math.min(a.x, b.x) && c.x <= Math.max(a.x, b.x) && c.y >= Math.min(a.y, b.y) && c.y <= Math.max(a.y, b.y);
  const hit = ([a, b], [c, d]) => {
    const [k, l, m, n] = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)];
    return (k * l < 0 && m * n < 0) || (k === 0 && on(a, b, c)) || (l === 0 && on(a, b, d)) || (m === 0 && on(c, d, a)) || (n === 0 && on(c, d, b));
  };
  requireAt(new Set(points.map(p => tuple(p.x, p.y))).size === points.length && edges.reduce((v, [a, b]) => v + cross(points[0], a, b), 0) !== 0 &&
    edges.every((edge, i) => !edges.some((other, j) => j > i + 1 && !(i === 0 && j === edges.length - 1) && hit(edge, other))), at,
  'A filled shape needs distinct positions in simple boundary order and nonzero area.');
}

export function render(spec) {
  return plotPoints(spec, {
    title: spec.titles[0], equal: spec.x.unit === spec.y.unit,
    back: (_, ps) => spec.faces.map(({ ends }) => `<polygon class="space-mark" points="${ends.map(i => ps[i].join(',')).join(' ')}" fill="${tint()}" stroke="${paint()}" stroke-width="2"/>`).join('') +
      spec.edges.map(e => line(ps[e.from], ps[e.to], 'var(--va-ink-3)', '5 4')).join(''),
    keys: [...spec.faces.map(p => ({ label: p.text, detail: `Boundary: ${p.ends.map(i => textOf(spec.points[i], i)).join(' → ')}` })),
      ...spec.edges.filter(e => e.note).map(e => ({ label: `${textOf(spec.points[e.from], e.from)}–${textOf(spec.points[e.to], e.to)}`, detail: e.note }))],
  });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'The corners of the school garden', prompt: 'For a geography class reading map coordinates for the first time, mark where the garden ends and which way the path cuts across it.',
    passage: 'In metres east and north, the four stake locations are A (0,0), B (8,0), C (8,5), D (0,5), in fence order. The path joins A to C.',
    names: [['A', 'Southwest stake'], ['B', 'Southeast stake'], ['C', 'Northeast stake'], ['D', 'Northwest stake']], unit: 'm',
    claims: { garden: 'Garden fence', path: 'Diagonal footpath' }, components: [['east', 'East', [0, 8, 8, 0]], ['north', 'North', [0, 0, 5, 5]]],
    fields: { datasets: ['east', 'north'], polygons: [{ vertices: ['point-1', 'point-2', 'point-3', 'point-4'], claim: 'garden' }], segments: [{ from: 'point-1', to: 'point-3', claim: 'path' }] } }),
  spaceExample(id, 'advanced', { caption: 'Control cage for a glyph outline', prompt: 'In a computer graphics course, distinguish the straight control cage from the chord used to split it.',
    passage: 'Glyph cage goes through A (0,0), B (4,0), C (7,5), D (5,8), E (1,7), F (−1,3) in order. The split chord is B–E. These are grid coordinates, not curve samples.',
    names: [['A', 'First cage vertex'], ['B', 'Chord start'], ['C', 'Rightmost vertex'], ['D', 'Highest vertex'], ['E', 'Chord end'], ['F', 'Leftmost vertex']],
    claims: { cage: 'Control cage', chord: 'Split chord' }, components: [['x', 'Glyph x', [0, 4, 7, 5, 1, -1]], ['y', 'Glyph y', [0, 0, 5, 8, 7, 3]]],
    fields: { datasets: ['x', 'y'], polygons: [{ vertices: ['point-1', 'point-2', 'point-3', 'point-4', 'point-5', 'point-6'], claim: 'cage' }], segments: [{ from: 'point-2', to: 'point-5', claim: 'chord' }] } }),
];
