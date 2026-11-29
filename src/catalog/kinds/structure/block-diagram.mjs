import { identifier, list, object, requireAt } from '../../contracts.mjs';
import { bindRelations, relationAlt, relationExample, relationships } from '../../lib/structure/relations.mjs';
import { arrow, badge, common, observation, scoped } from '../../lib/structure/presentation.mjs';

export const id = 'block-diagram';
export const schema = object({ relationships: { ...relationships, maxItems: 12, description: 'Checked flow IDs between adjacent stages.' },
  stages: { ...list(list(identifier, 1, 3), 2, 4), description: 'Entity IDs grouped into consecutive stages; order within a stage positions the components.' } });
export function compile({ stages, relationships }, ctx) {
  const entities = stages.flat();
  const slot = new Map();
  stages.forEach((stage, i) => stage.forEach((entity, j) => {
    requireAt(!slot.has(entity), `/fields/stages/${i}/${j}`, 'Place each component only once.', { code: 'block-duplicate' });
    slot.set(entity, i);
  }));
  const graph = bindRelations({ entities, relationships }, ctx);
  const joined = new Set(), pairs = new Set();
  graph.edges.forEach(({ from, to, kind }, i) => {
    const at = `/fields/relationships/${i}`;
    requireAt(kind === 'flow' && slot.has(from) && slot.get(to) === slot.get(from) + 1, at,
      'Use a checked flow from one component to a component in the next stage.', { code: 'block-route' });
    const pair = `${from} ${to}`;
    requireAt(!pairs.has(pair), at, 'Describe transfers between the same two components in one checked relationship.', { code: 'block-parallel-edge' });
    pairs.add(pair);
    joined.add(from).add(to);
  });
  requireAt(entities.every(entity => joined.has(entity)), '/fields/stages', 'Each component must participate in a transfer.', { code: 'block-disconnected' });
  return { spec: { ...graph, stages }, alt: relationAlt(graph, true), diagnostics: [] };
}

export function render({ nodes, edges, stages }) {
  const width = 360;
  const index = new Map(nodes.map(({ id }, i) => [id, i]));
  const stageViews = stages.map((stage, i) => {
    const blocks = stage.map(entity => {
      const j = index.get(entity), { label, description } = nodes[j];
      return `<div class="st-slot">${observation(label, description, { prefix: badge(j + 1), className: 'st-block' })}</div>`;
    });
    const row = `<div class="st-stage" role="group" aria-label="Stage ${i + 1}">${blocks.join('')}</div>`;
    if (!i) return row;
    const previous = stages[i - 1], routes = edges.filter(r => stage.includes(r.to));
    const height = 25 + (routes.length - 1) * 6;
    const port = (row, field, entity, route, other) => {
      const ordered = routes.filter(r => r[field] === entity).sort((a, b) => index.get(a[other]) - index.get(b[other]));
      return width * (row.indexOf(entity) + 0.5) / row.length + (ordered.indexOf(route) - (ordered.length - 1) / 2) * 10;
    };
    const paths = routes.map((route, j) => {
      const x = port(previous, 'from', route.from, route, 'to'), u = port(stage, 'to', route.to, route, 'from');
      const turn = 7 + j * 6, tip = height - 1;
      return `<path class="st-route" d="M ${x} 0 V ${turn} H ${u} V ${tip}"/>${arrow(u, tip, 0, 1)}`;
    }).join('');
    return `<svg class="st-stage-links" viewBox="0 0 ${width} ${height}" height="${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths}</svg>${row}`;
  });
  const transfers = edges.map(({ from, to, text }) => {
    const a = index.get(from), b = index.get(to);
    return observation(`${a + 1} → ${b + 1}`, text, { accessibleLabel: `${a + 1}. ${nodes[a].label} to ${b + 1}. ${nodes[b].label}` });
  });
  return `<div class="st-system" role="group" aria-label="System components">${stageViews.join('')}</div>
    <div class="st-transfers" role="group" aria-label="Transfers"><span>Transfers</span>${transfers.join('')}</div>`;
}
export const fallback = ({ relationships, stages }) => ({ relationships, entities: stages.flat() });
export const styles = common(id) + scoped(id, `
$ .st-system { max-inline-size: 32rem; margin: 0 auto .8rem; }
$ .st-stage { display: flex; text-align: center; }
$ .st-slot { flex: 1 1 0; min-inline-size: 0; padding-inline: .2rem; }
$ .st-block { block-size: 100%; max-inline-size: 11rem; margin-inline: auto; border: 1.5px solid var(--va-hue-mark); background: var(--va-hue-tint); font-size: .87rem; font-weight: 650; padding: .35rem; }
$ .st-block .st-observation-title { display: grid; grid-template-columns: auto minmax(0, auto); justify-content: center; align-items: center; text-align: start; gap: .3rem; }
$ .st-block .st-note { font-weight: 400; }
$ .st-stage-links { display: block; inline-size: 100%; color: var(--va-ink); }
$ .st-route { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
$ .st-transfers { border-block-start: 1px solid var(--va-grid); padding-block-start: .45rem; font-size: .84rem; display: flex; flex-wrap: wrap; align-items: start; gap: .2rem .4rem; }
$ .st-transfers > span { padding: .3rem .35rem .3rem 0; font-weight: 650; }
$ .st-transfers .st-observation { border: 1px solid var(--va-grid); font-variant-numeric: tabular-nums; }
@media (forced-colors: active) { $ .st-block { border-color: currentColor; } }
`);

export const examples = [
  relationExample(id, 'introductory', { caption: 'From a voice to a loudspeaker', prompt: 'School physics: show what travels between parts of a simple sound system, distinguishing sound from the electrical signal.',
    parts: [['mic', 'Microphone', 'A microphone converts sound to an electrical signal.'], ['amp', 'Amplifier', 'The amplifier makes the signal strong enough to drive a speaker.'], ['speaker', 'Loudspeaker', 'A loudspeaker converts electrical input back into sound.']],
    links: [['mic', 'amp', 'flow', 'A small electrical audio signal goes from microphone to amplifier.'], ['amp', 'speaker', 'flow', 'An amplified electrical audio signal drives the loudspeaker.']], fields: { stages: [['mic'], ['amp'], ['speaker']] } }),
  relationExample(id, 'advanced', { caption: 'A remote-sensing data chain', prompt: 'University geography: trace the two image inputs into the composite and distinguish the two outputs. Draw processing components, not a timeline.',
    parts: [['red', 'Red-band image', 'This raster holds red reflectance.'], ['nir', 'Near-infrared image', 'This raster holds near-infrared reflectance.'], ['align', 'Coregistration', 'Registration puts both rasters on the same grid.'], ['index', 'Index calculator', 'It derives an index from the registered bands.'], ['map', 'Index map', 'The map retains a value at each pixel.'], ['bins', 'Class summary', 'The summary aggregates by index class.']],
    links: [['red', 'align', 'flow', 'Red reflectance samples go to registration.'], ['nir', 'align', 'flow', 'Near-infrared reflectance samples go to registration.'], ['align', 'index', 'flow', 'A pair of aligned reflectance rasters goes to the calculator.'], ['index', 'map', 'flow', 'The per-pixel index raster goes to the map.'], ['index', 'bins', 'flow', 'The per-pixel values go to the class summary.']], fields: { stages: [['red', 'nir'], ['align'], ['index'], ['map', 'bins']] } }),
];
