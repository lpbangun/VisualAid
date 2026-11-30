export { mount } from '../../lib/process/inspection.mjs';
import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence, describe, edgeText, lesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { bindNetwork, network, nodes, routes } from '../../lib/process/network.mjs';
import { layeredStyles, rankGraph } from '../../lib/process/layered.mjs';

export const id = 'pipeline';
export const schema = object({ nodes, routes, spine: { ...sequenceSchema, description: 'Start at spine.sequence[0]. Every node must be reachable forward from it using only the selected directed routes. Include every spine link in routes. Independent entries that only merge downstream are not reachable.' }, stageNames: { ...list(identifier, 1, 10), description:'Optional checked names, one for each computed rank in flow order.' } }, ['nodes','routes','spine']);
export function compile(fields, ctx) {
  const spec = bindNetwork(fields.nodes, fields.routes, ctx);
  const { sequence, links } = fields.spine;
  checkSequence(fields.spine, ctx, '/fields/spine');
  links.forEach((id, i) => requireAt(spec.edges.some(e => e.id === id), `/fields/spine/links/${i}`, 'A spine link must be drawn in the pipeline.'));
  const reached = new Set([sequence[0]]);
  for (let i = 0; i < spec.nodes.length; i++) for (const e of spec.edges) if (reached.has(e.from)) reached.add(e.to);
  requireAt(reached.size === spec.nodes.length, '/fields/nodes', 'Every pipeline node needs a path from the first spine step.');
  requireAt(spec.groups.length > links.length, '/fields/routes', 'Use a branch, merge or feedback edge in addition to the main path.');
  const names = (fields.stageNames ?? []).map((id,i)=>ctx.claim(id,`/fields/stageNames/${i}`));
  const { ranks } = rankGraph(spec.nodes,spec.groups,undefined,sequence);
  requireAt(!fields.stageNames || names.length===ranks.length && names.every(n=>[...n].length<=30),'/fields/stageNames','Supply one name of up to 30 characters per computed stage.');
  const labels = new Map(spec.nodes.map(n=>[n.id,n.label]));
  return { spec: { ...spec, spine: sequence, stageNames:names }, alt: [...names.map((name,i)=>paragraph(`${name}: ${ranks[i].map(id=>labels.get(id)).join(', ')}.`)), items(spec.nodes.map(describe), false), items(spec.edges.map(e => `${e.label ? `${e.label} — ` : ''}${edgeText(e)}`), false)], diagnostics: [] };
}
export const fallback = ({ spine }) => spine;
export const render = spec => network(spec, 'Stage');
export const styles = layeredStyles(id);

function example(level, caption, prompt, parts, links, layout, spine, labels) {
  const extra = Object.fromEntries(links.map(([relation], i) => [`${relation}-label`, labels[i]]));
  return lesson(id, level, { caption, prompt, parts, links, extra, fields: {
    nodes: Object.keys(parts).map((entity, i) => ({ entity, column: layout[i][0], lane: layout[i][1] })),
    routes: links.map(([relation]) => ({ relation, label: `${relation}-label` })),
    spine: sequenceOf(spine, spine.slice(1).map((to, i) => links.find(([, from, end]) => from === spine[i] && end === to))),
  } });
}
export const examples = [
  example('introductory', 'Where household recycling branches', 'Show how a material recovery facility separates containers from paper.', {
    intake: ['Intake', 'Mixed recyclables arrive.'], sort: ['Sort', 'Screens separate flat paper from containers.'],
    paper: ['Paper', 'Paper goes to a fibre bale.'], cans: ['Cans & bottles', 'Containers continue to material-specific sorting.'],
  }, [['feed', 'intake', 'sort', 'Feed mixed recyclables into the screens.'], ['fibre', 'sort', 'paper', 'Route flat paper to the fibre bale.'],
    ['containers', 'sort', 'cans', 'Route containers to further sorting.']], [[0,0],[1,0],[2,0],[2,1]], ['intake','sort','paper'], ['Mixed feed', 'Flat paper', 'Containers']),
  example('advanced', 'Batch treatment with a retest loop', 'Trace the main route and distinguish the retest loop from the bypass used before analysis.', {
    buffer: ['Buffer', 'The buffer accepts new and returned water.'], dose: ['Dose', 'A metering pump adds treatment solution.'],
    assay: ['Assay', 'The sampler checks the treated batch.'], store: ['Storage', 'Only cleared batches enter storage.'],
    bypass: ['Bypass', 'Already treated feed can bypass the pump.'], return: ['Return', 'The batch is held for another pass.'],
  }, [['meter', 'buffer', 'dose', 'Untreated feed is sent to the metering pump.'], ['sample', 'dose', 'assay', 'Sample the batch after dosing.'],
    ['clear', 'assay', 'store', 'An in-range result clears the batch for storage.'], ['skip', 'buffer', 'bypass', 'Previously treated feed can take the bypass.'],
    ['join', 'bypass', 'assay', 'Test bypassed feed at the same assay station.'], ['fail', 'assay', 'return', 'An out-of-range result sends the batch to the return line.'],
    ['redo', 'return', 'buffer', 'Return the held batch to the buffer for another pass.']], [[0,1],[1,1],[2,1],[3,1],[1,0],[1,2]], ['buffer','dose','assay','store'],
  ['Untreated feed', 'Dosed batch', 'In range', 'Previously treated feed', 'Bypassed feed', 'Out of range', 'Retest loop']),
];
