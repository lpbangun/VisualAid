import { identifier, items, object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence, directed, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { layeredDiagram, layeredStyles } from '../../lib/process/layered.mjs';
import { ringDiagram, ringStyles } from '../../lib/process/ring.mjs';
export { mount } from '../../lib/process/inspection.mjs';

export const id = 'cycle';
export const schema = object({ ...sequenceSchema.properties, restart: identifier });
export function compile({ sequence, links, restart }, ctx) {
  const { spec } = checkSequence({ sequence, links }, ctx);
  const end = directed(restart, ctx, '/fields/restart');
  requireAt(end.from === sequence.at(-1) && end.to === sequence[0], '/fields/restart', 'The restart must go from the last step back to the first.', { code: 'cycle-open' });
  const edges = [...spec.edges, end.text];
  return { spec: { steps: spec.steps, edges }, alt: [items(spec.steps.map(({ label, description }, i) =>
    `${label} — ${description} ${i === edges.length - 1 ? `Back to ${spec.steps[0].label}: ` : ''}${edges[i]}`))], diagnostics: [] };
}
export const fallback = ({ sequence, links }) => ({ sequence, links });
export function render({ steps, edges, relationMarks }) {
  if (steps.length <= 6) return ringDiagram(steps, edges, relationMarks);
  return layeredDiagram({ nodes: steps, spine: steps.map(step => step.id), label: 'Phase', edges: edges.map((text, i) => ({
    from: steps[i].id, to: steps[(i + 1) % steps.length].id, text, kind: 'flow', ...(i === steps.length - 1 ? { label: 'Repeat the cycle' } : {}),
  })) });
}
export const styles = layeredStyles(id) + ringStyles(id);

function example(level, caption, prompt, parts, notes, restart) {
  const ids = Object.keys(parts), links = orderedLesson(ids, notes);
  return lesson(id, level, { caption, prompt, parts, links: [...links, ['restart', ids.at(-1), ids[0], restart]], fields: { ...sequenceOf(ids, links), restart: 'restart' } });
}
export const examples = [
  example('introductory', 'Water’s repeating journey', 'Trace water through the atmosphere and back to its starting place.', {
    surface: ['Surface water', 'Liquid water collects at the surface.'], vapour: ['Water vapour', 'Water moves through the air as vapour.'],
    cloud: ['Cloud drops', 'Water vapour cools and condenses into droplets.'], rain: ['Rain', 'Growing droplets can fall as rain.'],
  }, ['Evaporation', 'Condensation', 'Precipitation'], 'Rain collects at the surface again.'),
  example('advanced', 'The sedimentary loop in the rock cycle', 'Trace the route that returns exposed rock to exposed rock through sediment, without taking the igneous or metamorphic paths.', {
    exposed: ['Exposed rock', 'Rock at the surface is exposed to weathering.'], loosened: ['Loose grains', 'Physical weathering breaks rock into fragments.'],
    load: ['Sediment in transit', 'Moving water carries some of those grains.'], deposit: ['Deposited layers', 'Sediment settles where water slows.'],
    rock: ['Sedimentary rock', 'Compaction and cementation turn sediment into rock.'], uplift: ['Uplift and erosion', 'Raised strata can be uncovered by erosion.'],
  }, ['Physical weathering', 'Erosion', 'Deposition', 'Burial and lithification', 'Uplift and exhumation'], 'Newly exposed rock weathers again.'),
];
