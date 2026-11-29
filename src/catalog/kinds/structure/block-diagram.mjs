export { mount } from '../../lib/process/inspection.mjs';
import { identifier, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { bindRelations, relationAlt, relationExample, relationships } from '../../lib/structure/relations.mjs';
import { layeredDiagram, layeredStyles } from '../../lib/process/layered.mjs';

export const id = 'block-diagram';
export const schema = object({ relationships: { ...relationships, maxItems: 12, description: 'Checked flow IDs between adjacent stages.' },
  stages: { ...list(list(identifier, 1, 3), 2, 4), description: 'Entity IDs grouped into consecutive stages; order within a stage positions the components.' },
  stageNames: { ...list(identifier, 2, 4), description: 'Optional checked claims naming every stage, in stage order.' } }, ['relationships','stages']);
export function compile({ stages, relationships, stageNames }, ctx) {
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
  requireAt(!stageNames || stageNames.length === stages.length, '/fields/stageNames', 'Supply one name for each stage.');
  const names = (stageNames ?? []).map((id,i)=>ctx.claim(id,`/fields/stageNames/${i}`));
  requireAt(names.every(name=>[...name].length <= 30), '/fields/stageNames', 'Use stage names with at most 30 characters.');
  const labels = new Map(graph.nodes.map(n=>[n.id,n.label]));
  const alt = [...names.map((name,i)=>paragraph(`${name}: ${stages[i].map(e=>labels.get(e)).join(', ')}.`)), ...relationAlt(graph,true)];
  return { spec: { ...graph, stages, stageNames:names }, alt, diagnostics: [] };
}

export const render = spec => layeredDiagram({ ...spec, label: 'Stage' });
export const fallback = ({ relationships, stages }) => ({ relationships, entities: stages.flat() });
export const styles = layeredStyles(id);

export const examples = [
  relationExample(id, 'introductory', { caption: 'From a voice to a loudspeaker', prompt: 'School physics: show what travels between parts of a simple sound system, distinguishing sound from the electrical signal.',
    parts: [['mic', 'Microphone', 'A microphone converts sound to an electrical signal.'], ['amp', 'Amplifier', 'The amplifier makes the signal strong enough to drive a speaker.'], ['speaker', 'Loudspeaker', 'A loudspeaker converts electrical input back into sound.']],
    links: [['mic', 'amp', 'flow', 'A small electrical audio signal goes from microphone to amplifier.'], ['amp', 'speaker', 'flow', 'An amplified electrical audio signal drives the loudspeaker.']], fields: { stages: [['mic'], ['amp'], ['speaker']] } }),
  relationExample(id, 'advanced', { caption: 'One attention head: from tokens to weighted values', prompt: 'Use a worked shape example, not a specific model configuration: 16 tokens, embedding width 512 and one attention head of width 64. Trace where the token-by-token matrix is formed and where values enter.',
    parts: [['input', 'Input sequence', '16 tokens × 512 embedding features.'],
      ['query', 'Query projection', 'XWq. Each token produces one 64-feature query.'], ['key', 'Key projection', 'XWk. Each token produces one 64-feature key.'], ['value', 'Value projection', 'XWv. These vectors carry the content to be mixed.'],
      ['weights', 'Attention weights', 'Compute QKᵀ / √64, mask future positions, then apply row-wise softmax.'], ['bypass', 'Values, unchanged', 'The value matrix does not go through softmax.'],
      ['output', 'Weighted output', 'Multiply weights by V. Each token gets a weighted sum of value vectors.']],
    links: [['input', 'query', 'flow', 'X · 16 × 512'], ['input', 'key', 'flow', 'X · 16 × 512'], ['input', 'value', 'flow', 'X · 16 × 512'],
      ['query', 'weights', 'flow', 'Q · 16 × 64'], ['key', 'weights', 'flow', 'K · 16 × 64'], ['value', 'bypass', 'flow', 'V · 16 × 64'],
      ['weights', 'output', 'flow', 'Weights · 16 × 16'], ['bypass', 'output', 'flow', 'V · 16 × 64']], fields: { stages: [['input'], ['query', 'key', 'value'], ['weights', 'bypass'], ['output']] } }),
];
