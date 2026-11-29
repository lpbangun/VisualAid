import { identifier, list, object, requireAt } from '../../contracts.mjs';
import { directed, distinctNames } from './evidence.mjs';
import { arrow, block, dash, dot, labelLines, path, svg, text, title } from './visual.mjs';

const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
export const nodes = list(object({ entity: identifier, column: integer(0, 3), lane: integer(0, 3) }), 2, 10);
export const routes = list(object({ relation: identifier, bend: { ...integer(-105, 105), description: 'Optional perpendicular curve offset; 0 is straight.' } }, ['relation']), 1, 20);

export function bindNetwork(nodes, routes, ctx) {
  const ids = nodes.map(n => n.entity), cells = new Set(), seen = new Set();
  nodes.forEach(({ entity, column, lane }, i) => {
    requireAt(!seen.has(entity), `/fields/nodes/${i}/entity`, 'Place each entity once.'); seen.add(entity);
    const cell = `${column}/${lane}`;
    requireAt(!cells.has(cell), `/fields/nodes/${i}`, 'Use an unoccupied column and lane.'); cells.add(cell);
  });
  const entities = distinctNames(ids.map((id, i) => ctx.entity(id, `/fields/nodes/${i}/entity`)), '/fields/nodes');
  const used = new Set(), pairs = new Map();
  const edges = routes.map(({ relation, bend }, i) => {
    const at = `/fields/routes/${i}/relation`;
    requireAt(!used.has(relation), at, 'Use each relation once.'); used.add(relation);
    const edge = directed(relation, ctx, at, seen);
    // Parallel triggers share the same drawn edge, but retain separate source notes.
    const key = `${edge.from}/${edge.to}`;
    if (!pairs.has(key)) pairs.set(key, { from: edge.from, to: edge.to, bend, edges: [] });
    const group = pairs.get(key);
    requireAt(group.bend === bend, `/fields/routes/${i}/bend`, 'Triggers with identical endpoints share one bend.');
    group.edges.push(edge);
    return edge;
  });
  const groups = [...pairs.values()].map(({ from, to, bend, edges }, i) => ({ from, to, tag: String.fromCharCode(65 + i),
    bend: bend ?? (pairs.has(`${to}/${from}`) ? 46 : 0), edges }));
  return { nodes: nodes.map(({ column, lane }, i) => ({ ...entities[i], column, lane })), edges, groups };
}

export function network(spec, hue, mode) {
  const state = mode === 'state', cols = Math.max(...spec.nodes.map(n => n.column)) + 1, rows = Math.max(...spec.nodes.map(n => n.lane)) + 1;
  const pitch = state ? 106 : 132, laneHeight = 83;
  const width = Math.max(270, (cols - 1) * pitch + 98), height = 80 + (rows - 1) * laneHeight;
  const half = state ? 18 : 47, vertical = 18;
  const xy = new Map(spec.nodes.map(n => [n.id, [width / 2 + (n.column - (cols - 1) / 2) * pitch, 40 + n.lane * laneHeight]]));
  const edges = spec.groups.map(({ from, to, bend, tag, edges }) => {
    const [x, y] = xy.get(from), [a, b] = xy.get(to);
    const dx = a - x, dy = b - y, len = Math.hypot(dx, dy);
    const qx = Math.max(12, Math.min(width - 12, (x + a) / 2 - dy / len * bend));
    const qy = Math.max(12, Math.min(height - 12, (y + b) / 2 + dx / len * bend));
    const sample = t => [(1 - t) ** 2 * x + 2 * (1 - t) * t * qx + t ** 2 * a, (1 - t) ** 2 * y + 2 * (1 - t) * t * qy + t ** 2 * b];
    const outside = (p, u, v) => state ? Math.hypot(p[0] - u, p[1] - v) >= half + 2 : Math.abs(p[0] - u) >= half + 2 || Math.abs(p[1] - v) >= vertical + 2;
    let start = 0, end = 100;
    while (start < 49 && !outside(sample(start / 100), x, y)) start++;
    while (end > 51 && !outside(sample(end / 100), a, b)) end--;
    const t0 = start / 100, t1 = end / 100;
    const [sx, sy] = sample(t0), [tx, ty] = sample(t1), [mx, my] = sample((t0 + t1) / 2);
    // Trim the quadratic to the part outside the two node outlines.
    const cx = sx + (t1 - t0) * ((1 - t0) * (qx - x) + t0 * (a - qx));
    const cy = sy + (t1 - t0) * ((1 - t0) * (qy - y) + t0 * (b - qy));
    const feedback = !state && a <= x;
    return `<g>${title(edges.map(e => e.text).join(' '))}<g ${feedback ? dash(hue) : ''}>${path(`M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`)}</g>${arrow(tx, ty, tx - cx, ty - cy)}${dot(mx, my, 9, 'p-paper')}${text(mx, my, tag, 'p-small')}</g>`;
  }).join('');
  return svg(width, height, edges + spec.nodes.map((n, i) => {
    const [x, y] = xy.get(n.id);
    const labels = (!state && labelLines(n.label, half * 2 - 8, 14)) || [i + 1];
    return `<g>${title(`${n.label} — ${n.description}`)}${state ? dot(x, y, half) : block(x - half, y - vertical, half * 2, vertical * 2)}${labels.map((label, j) => text(x, y + (j - (labels.length - 1) / 2) * 14, label, state ? 'p-ordinal' : 'p-direct')).join('')}</g>`;
  }).join(''));
}

export const routeKey = spec => spec.groups.map(({ tag, edges }) => ({ tag, label: `${edges[0].fromEntity.label} → ${edges[0].toEntity.label}`, note: edges.map(e => e.text).join(' ') }));
