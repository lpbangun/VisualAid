import { object } from '../../contracts.mjs';
import { box, cylinder, extrusion, compileObject, connectionsSchema, objectExample, partsSchema, renderObject } from '../../lib/spatial/models.mjs';
import { objectStyles } from '../../lib/scene/object-styles.mjs';
export { mount } from '../../lib/spatial/mount.mjs';

export const id = 'model-3d';
export const schema = object({ parts: partsSchema, connections: connectionsSchema }, ['parts']);
export const compile = compileObject;
export const render = renderObject;
export const styles = objectStyles(id);

export function fallback({ parts, connections = [] }, spec) {
  if (parts.length < 2) return null;
  // Prefer higher parts first without contradicting any checked above edge.
  const ordered = [], placed = new Set();
  const remaining = parts.map((p, index) => ({ ...p, index })).sort((a, b) => b.at[2] - a.at[2]);
  const above = spec.links.filter(link => link.kind === 'above');
  while (remaining.length) {
    const next = remaining.findIndex(p => above.every(edge => edge.to !== p.index || placed.has(edge.from)));
    if (next < 0) return null;
    const [p] = remaining.splice(next, 1);
    placed.add(p.index);
    const profile = p.shape === 'cylinder' ? (p.height > p.radius * 2 ? 'shaft' : 'disc') :
      p.shape === 'box' && p.size[2] < Math.min(...p.size.slice(0, 2)) / 3 ? 'plate' : 'block';
    ordered.push({ entity: p.entity, profile });
  }
  return { parts: ordered, relations: connections.map(c => c.relation) };
}

export const examples = [
  objectExample(id,'introductory',{
    caption:'Reading a column from the ground up',
    prompt:'Secondary-school archaeology. Show the plinth, shaft and cap as a single standing column. Let the learner isolate each piece and explain how the broad cap sits on the round shaft. Use schematic proportions.',
    parts:[
      ['plinth','Plinth','The square plinth spreads the column load over its footing.',box([0,0,.18],[2.6,2.6,.36])],
      ['shaft','Shaft','The round shaft stands on the plinth and carries the capital.',cylinder([0,0,1.65],.76,2.58)],
      ['capital','Capital','The broad, flat top supports the beam. The corners are chamfered in this simplified reconstruction.',extrusion([0,0,3.16],[[-.96,-1.13],[.96,-1.13],[1.13,-.96],[1.13,.96],[.96,1.13],[-.96,1.13],[-1.13,.96],[-1.13,-.96]],.44)],
    ],
    relations:[['shaft-plinth','above','shaft','plinth','The shaft stands above the plinth.'],['cap-shaft','above','capital','shaft','The capital rests above the shaft.']],
  }),
  objectExample(id,'advanced',{
    caption:'Stack and support of a laser-cutting gantry',
    prompt:'University manufacturing lab. Model the three nested motions of the teaching gantry. Distinguish the fixed bed and rails from the bridge, carriage and vertical head. Use schematic dimensions, not machine settings.',
    parts:[
      ['bed','Work bed','The stock rests on a fixed work bed below the gantry.',box([0,0,-.631],[6.4,4.8,.38])],
      ['far-rail','Rear rail','The rear rail guides one end of the bridge.',box([0,2.13,-.27],[6.25,.28,.34])],
      ['near-rail','Front rail','The front rail guides the other end of the bridge.',box([0,-2.13,-.27],[6.25,.28,.34])],
      ['rear-leg','Rear saddle','The rear saddle rides its rail and holds the far end of the beam.',extrusion([-1.25,2.13,.49],[[-.64,-.33],[.64,-.33],[.64,.33],[-.24,.33],[-.24,.48],[-.64,.48]],1.15)],
      ['front-leg','Front saddle','The front saddle rides the parallel guide.',box([-1.25,-2.13,.49],[.88,.64,1.15])],
      ['bridge','Bridge beam','The elevated beam spans the bed and moves along the rails.',box([-1.25,0,1.18],[.72,4.7,.38])],
      ['carriage','Carriage','The carriage travels along the bridge beam across the bed.',box([-.94,-.55,1.17],[.84,.92,.62])],
      ['head','Nozzle','The nozzle adjusts vertically under the carriage to set the stand-off.',cylinder([-.51,-.55,.76],.22,1.04)],
    ],
    relations:[['ride-front','linked','front-leg','near-rail','The front saddle rides the front rail.'],['ride-rear','linked','rear-leg','far-rail','The rear saddle rides the rear rail.'],['cross-bed','above','bridge','bed','The bridge spans above the work bed.'],['ride-beam','linked','carriage','bridge','The carriage moves along the beam.'],['head-slide','linked','head','carriage','The vertical slide carries the nozzle under the carriage.']],
  }),
];
