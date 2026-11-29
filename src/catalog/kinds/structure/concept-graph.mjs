export { mount } from '../../lib/process/inspection.mjs';
import { object, requireAt } from '../../contracts.mjs';
import { bindRelations, entities, relationAlt, relationExample, relationships } from '../../lib/structure/relations.mjs';
import { layeredDiagram, layeredStyles } from '../../lib/process/layered.mjs';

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

export const render = spec => layeredDiagram({ ...spec, label: 'Group' });
export const fallback = fields => fields;
export const styles = layeredStyles(id);

export const examples = [
  relationExample(id, 'introductory', { caption: 'What is related to a shadow?', prompt: 'Primary science: make the shadow the hub and distinguish the three things needed to see it.',
    parts: [['shadow', 'Shadow', 'A shadow is a region where less light arrives.'], ['lamp', 'Lamp', 'The lit lamp emits light.'], ['toy', 'Toy', 'The toy is opaque.'], ['wall', 'Wall', 'The wall is a surface that can show the shadow.']],
    links: [['shadow', 'lamp', 'linked', 'A shadow needs a source of light.'], ['shadow', 'toy', 'linked', 'The toy blocks some of the light.'], ['shadow', 'wall', 'linked', 'The shadow can be seen where light is blocked on the wall.']], fields: { entities: ['shadow', 'lamp', 'toy', 'wall'] } }),
  relationExample(id, 'advanced', { caption: 'Why a policy rate can affect inflation', prompt: 'Economics, undergraduate: map the demand channel in this simplified model, not a forecast. Keep the two channels in view at once.',
    parts: [['demand', 'Aggregate demand', 'Demand here means total spending on domestic output.'], ['rate', 'Policy rate', 'The central bank chooses this rate.'], ['loans', 'Bank lending rates', 'Banks use the policy rate as one input to loan pricing.'], ['housing', 'Housing demand', 'Mortgage costs matter to homebuyers.'], ['investment', 'Business investment', 'Loan costs matter to firms funding new capital.'], ['prices', 'Inflation pressure', 'The effect depends in part on how readily output can rise.']],
    links: [['rate', 'loans', 'flow', 'A higher policy rate tends to raise lending rates.'], ['loans', 'housing', 'flow', 'Costlier mortgages tend to reduce housing demand.'], ['loans', 'investment', 'flow', 'Costlier borrowing tends to reduce investment.'], ['housing', 'demand', 'flow', 'Weaker housing demand can reduce related spending.'], ['investment', 'demand', 'flow', 'Less investment reduces aggregate demand, other things equal.'], ['demand', 'prices', 'flow', 'Weaker demand can ease inflation pressure.']],
    fields: { entities: ['demand', 'rate', 'loans', 'housing', 'investment', 'prices'] } }),
];
