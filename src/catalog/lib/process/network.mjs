import { identifier, list, object, requireAt } from '../../contracts.mjs';
import { directed, distinctNames } from './evidence.mjs';
import { layeredDiagram } from './layered.mjs';

const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
export const nodes = list(object({ entity: identifier, column: integer(0, 3), lane: integer(0, 3) }), 2, 10);
export const routes = list(object({ relation: identifier, bend: { ...integer(-105, 105), description: 'Legacy route hint; routing selects clear orthogonal channels.' },
  label: { ...identifier, description: 'Optional checked claim naming this transfer or trigger briefly.' } }, ['relation']), 1, 20);

export function bindNetwork(nodes, routes, ctx) {
  const ids = nodes.map(n => n.entity), cells = new Set(), seen = new Set();
  nodes.forEach(({ entity, column, lane }, i) => {
    requireAt(!seen.has(entity), `/fields/nodes/${i}/entity`, 'Place each entity once.'); seen.add(entity);
    const cell = `${column}/${lane}`;
    requireAt(!cells.has(cell), `/fields/nodes/${i}`, 'Use an unoccupied column and lane.'); cells.add(cell);
  });
  const entities = distinctNames(ids.map((id, i) => ctx.entity(id, `/fields/nodes/${i}/entity`)), '/fields/nodes');
  const used = new Set(), pairs = new Map();
  const edges = routes.map(({ relation, bend, label }, i) => {
    const at = `/fields/routes/${i}/relation`;
    requireAt(!used.has(relation), at, 'Use each relation once.'); used.add(relation);
    const edge = { ...directed(relation, ctx, at, seen) };
    if (label !== undefined) {
      edge.label = ctx.claim(label, `/fields/routes/${i}/label`);
      requireAt(Array.from(edge.label).length <= 42, `/fields/routes/${i}/label`, 'Use a transfer label of at most 42 characters.');
    }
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

export function network(spec, label) {
  return layeredDiagram({ ...spec, label });
}
