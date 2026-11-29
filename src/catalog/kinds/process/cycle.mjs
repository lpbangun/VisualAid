import { identifier, items, object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence, directed, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { arrow, dash, dot, fits, key, numbered, path, svg, text, title, visualStyles } from '../../lib/process/visual.mjs';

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
export function render({ steps, edges }, { hue }) {
  const width = 370, height = 236, cx = width / 2, cy = height / 2, rx = 110, ry = 74;
  const point = t => [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  const dt = 2 * Math.PI / steps.length;
  const ring = steps.map(({ label, description }, i) => {
    const t = i * dt - Math.PI / 2, [x, y] = point(t);
    const start = point(t + .24), end = t + dt - .25, [a, b] = point(end);
    const [lx, ly] = [x + Math.cos(t) * 38, y + Math.sin(t) * 24];
    const direct = steps.length <= 5 && fits(label, Math.abs(Math.cos(t)) > .6 ? 68 : 142, 13);
    return `<g>${title(edges[i])}<g ${i === steps.length - 1 ? dash(hue) : ''}>${path(`M ${start.join(' ')} A ${rx} ${ry} 0 0 1 ${a} ${b}`)}</g>${arrow(a, b, -rx * Math.sin(end), ry * Math.cos(end))}</g>` +
      `<g>${title(`${label} — ${description}`)}${dot(x, y, i === 0 ? 15 : 13, i === 0 ? 'p-node p-start' : 'p-node')}${text(x, y, i + 1, 'p-ordinal')}${direct ? text(lx, ly, label, 'p-small') : ''}</g>`;
  }).join('');
  return svg(width, height, `${text(cx, cy, 'Repeat', 'p-repeat')}${ring}`) + key(numbered(steps).map((s, i) => ({ ...s, note: `${s.note} ${edges[i]}` })), 'Cycle steps');
}
export const styles = visualStyles(id, `& .p-figure { max-inline-size: 25rem; } & .p-start { stroke-width: 3; } & .p-figure .p-repeat { font-size: 19px; }`);

function example(level, caption, prompt, parts, notes, restart) {
  const ids = Object.keys(parts), links = orderedLesson(ids, notes);
  return lesson(id, level, { caption, prompt, parts, links: [...links, ['restart', ids.at(-1), ids[0], restart]], fields: { ...sequenceOf(ids, links), restart: 'restart' } });
}
export const examples = [
  example('introductory', 'Water’s repeating journey', 'Trace water through the atmosphere and back to its starting place.', {
    surface: ['Surface water', 'Liquid water collects at the surface.'], vapour: ['Water vapour', 'Water moves through the air as vapour.'],
    cloud: ['Cloud drops', 'Water vapour cools and condenses into droplets.'], rain: ['Rain', 'Growing droplets can fall as rain.'],
  }, ['Surface water evaporates into the air.', 'Cooling water vapour condenses.', 'Some cloud droplets grow large enough to fall.'], 'Rain collects at the surface again.'),
  example('advanced', 'The sedimentary loop in the rock cycle', 'Trace the route that returns exposed rock to exposed rock through sediment, without taking the igneous or metamorphic paths.', {
    exposed: ['Exposed rock', 'Rock at the surface is exposed to weathering.'], loosened: ['Loose grains', 'Physical weathering breaks rock into fragments.'],
    load: ['Sediment in transit', 'Moving water carries some of those grains.'], deposit: ['Deposited layers', 'Sediment settles where water slows.'],
    rock: ['Sedimentary rock', 'Compaction and cementation turn sediment into rock.'], uplift: ['Uplift and erosion', 'Raised strata can be uncovered by erosion.'],
  }, ['Weathering frees grains from rock.', 'Erosion moves the loosened grains.', 'Transport ends when the grains settle.', 'Burial lets compaction and cementation act.', 'Uplift and erosion bring buried rock toward the surface.'], 'Newly exposed rock weathers again.'),
];
