import { object, requireAt } from '../../contracts.mjs';
import { lineStyle } from '../../drawing.mjs';
import { bindRelations, entities, keyStyles, nodeKey, relationAlt, relationExample, relationships, relationSymbol, relationType } from '../../lib/structure/relations.mjs';
import { arrow, common, keyLabel, observation, scoped, svg } from '../../lib/structure/presentation.mjs';

export const id = 'concept-graph';
export const schema = object({ relationships, entities }, ['relationships']);
export function compile(fields, ctx) {
  const graph = bindRelations(fields, ctx);
  requireAt(graph.nodes.length <= 8, '/fields', 'Show at most eight concepts in one graph.', { code: 'graph-size' });
  const pairs = new Set();
  graph.edges.forEach(({ from, to }, i) => {
    const pair = [from, to].sort().join(' ');
    requireAt(!pairs.has(pair), `/fields/relationships/${i}`, 'Use one relationship per pair in this graph.', { code: 'graph-parallel-edge' });
    pairs.add(pair);
  });
  return { spec: graph, alt: relationAlt(graph, true), diagnostics: [] };
}

export function render({ nodes, edges }, { hue }) {
  const center = [144, 117], ring = nodes.length - 1;
  const points = nodes.map((_, i) => {
    const angle = -Math.PI / 2 + (i - 1) * 2 * Math.PI / ring;
    return !i ? center : [center[0] + 103 * Math.cos(angle), center[1] + 85 * Math.sin(angle)];
  });
  const index = new Map(nodes.map(({ id }, i) => [id, i]));
  const marks = edges.map(({ from, to, kind }) => {
    const a = index.get(from), b = index.get(to), [x, y] = points[a], [u, v] = points[b];
    const dx = u - x, dy = v - y, length = Math.hypot(dx, dy);
    // Bow near-diameters away from the hub, not towards it. Spokes remain straight.
    const mx = (x + u) / 2, my = (y + v) / 2, nx = -dy / length, ny = dx / length;
    const offset = (center[0] - mx) * nx + (center[1] - my) * ny;
    const bend = a && b && Math.abs(offset) < 28 ? (offset > 0 ? -56 : 56) : 0;
    const cx = mx + nx * bend, cy = my + ny * bend;
    const trim = (px, py) => { const d = Math.hypot(cx - px, cy - py); return [px + 19 * (cx - px) / d, py + 19 * (cy - py) / d]; };
    const [sx, sy] = trim(x, y), [ex, ey] = trim(u, v);
    return `<path d="M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}" class="st-link"${kind !== 'flow' ? ` stroke-dasharray="${lineStyle(hue)}"` : ''}/>${kind === 'flow' ? arrow(ex, ey, ex - cx, ey - cy, 8) : ''}`;
  }).join('');
  const height = Math.min(232, Math.ceil(Math.max(...points.map(([, y]) => y)) + 29));
  const figure = svg(288, height, `${marks}${points.map(([x, y], i) =>
    `<circle class="st-concept${i ? '' : ' st-hub'}" cx="${x}" cy="${y}" r="16"/>${keyLabel(x, y, i + 1)}`).join('')}`);
  const notes = edges.map(({ from, to, kind, text }) => {
    const a = index.get(from), b = index.get(to);
    return observation(`${a + 1} ${relationSymbol(kind)} ${b + 1} · ${relationType[kind]}`, `${nodes[a].label} / ${nodes[b].label}: ${text}`);
  });
  return `<div class="st-graph">${figure}${nodeKey(nodes)}</div><div class="st-edge-key" role="group" aria-label="Connections">${notes.join('')}</div>`;
}
export const fallback = fields => fields;
export const styles = common(id) + keyStyles(id) + scoped(id, `
$ .st-graph { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: .75rem; align-items: center; }
$ .st-svg { max-inline-size: 20rem; }
$ .st-link { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; }
$ .st-concept { fill: var(--va-paper); stroke: var(--va-hue-mark); stroke-width: 1.7; }
$ .st-hub { fill: var(--va-hue-tint); stroke-width: 2.8; }
$ .st-edge-key { display: flex; flex-wrap: wrap; align-items: start; gap: .25rem .5rem; border-block-start: 1px solid var(--va-grid); padding-block-start: .45rem; font-size: .85rem; }
$ .st-edge-key .st-observation { border: 1px solid var(--va-grid); }
@media (forced-colors: active) {
  $ .st-concept { stroke: currentColor; }
}
`);

export const examples = [
  relationExample(id, 'introductory', { caption: 'What is related to a shadow?', prompt: 'Primary science: make the shadow the hub and distinguish the three things needed to see it.',
    parts: [['shadow', 'Shadow', 'A shadow is a region where less light arrives.'], ['lamp', 'Lamp', 'The lit lamp emits light.'], ['toy', 'Toy', 'The toy is opaque.'], ['wall', 'Wall', 'The wall is a surface that can show the shadow.']],
    links: [['shadow', 'lamp', 'linked', 'A shadow needs a source of light.'], ['shadow', 'toy', 'linked', 'The toy blocks some of the light.'], ['shadow', 'wall', 'linked', 'The shadow can be seen where light is blocked on the wall.']], fields: { entities: ['shadow', 'lamp', 'toy', 'wall'] } }),
  relationExample(id, 'advanced', { caption: 'Why a policy rate can affect inflation', prompt: 'Economics, undergraduate: map the demand channel in this simplified model, not a forecast. Keep the two channels in view at once.',
    parts: [['demand', 'Aggregate demand', 'Demand here means total spending on domestic output.'], ['rate', 'Policy rate', 'The central bank chooses this rate.'], ['loans', 'Bank lending rates', 'Banks use the policy rate as one input to loan pricing.'], ['housing', 'Housing demand', 'Mortgage costs matter to homebuyers.'], ['investment', 'Business investment', 'Loan costs matter to firms funding new capital.'], ['prices', 'Inflation pressure', 'The effect depends in part on how readily output can rise.']],
    links: [['rate', 'loans', 'flow', 'A higher policy rate tends to raise lending rates.'], ['loans', 'housing', 'flow', 'Costlier mortgages tend to reduce housing demand.'], ['loans', 'investment', 'flow', 'Costlier borrowing tends to reduce investment.'], ['housing', 'demand', 'flow', 'Weaker housing demand can reduce related spending.'], ['investment', 'demand', 'flow', 'Less investment reduces aggregate demand, other things equal.'], ['demand', 'prices', 'flow', 'Weaker demand can ease inflation pressure.']],
    fields: { entities: ['demand', 'rate', 'loans', 'housing', 'investment', 'prices'] } }),
];
