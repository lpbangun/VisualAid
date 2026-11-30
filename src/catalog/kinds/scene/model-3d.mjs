import { object } from '../../contracts.mjs';
import { part, cylinder, extrusion, compileObject, connectionsSchema, objectExample, partsSchema } from '../../lib/scene/models.mjs';
import { objectStyles, renderObject } from '../../lib/scene/object-figure.mjs';
export { mount } from '../../lib/scene/object-mount.mjs';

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
      p.shape === 'shaft' ? 'shaft' : p.shape === 'lens' ? 'lens' : p.shape === 'lathe' && ['cup','ring'].includes(p.profile) ? p.profile :
      p.size && p.size[2] < Math.min(...p.size.slice(0, 2)) / 3 ? 'plate' : 'block';
    ordered.push({ entity: p.entity, profile });
  }
  return { parts: ordered, relations: connections.map(c => c.relation) };
}

export const examples = [
  objectExample(id,'introductory',{
    caption:'The three pieces of a stone column',
    prompt:'Secondary-school archaeology. Show the plinth, shaft and capital. Let the learner isolate each piece and explain how the broad capital sits on the round shaft. Use schematic proportions.',
    parts:[
      ['plinth','Plinth','The square plinth spreads the column load over its footing.',part('bevelled-block',[0,0,.19],[2.38,2.38,.38],'neutral')],
      ['shaft','Shaft','The round shaft stands on the plinth and carries the capital.',{...cylinder([0,0,1.67],.66,2.58),material:'teal'}],
      ['capital','Capital','The broad, flat top supports the beam. The corners are chamfered in this simplified reconstruction.',{...extrusion([0,0,3.16],[[-.78,-1.03],[.78,-1.03],[1.03,-.78],[1.03,.78],[.78,1.03],[-.78,1.03],[-1.03,.78],[-1.03,-.78]],.44),material:'amber'}],
    ],
    relations:[['shaft-plinth','above','shaft','plinth','The shaft stands above the plinth.'],['cap-shaft','above','capital','shaft','The capital rests above the shaft.']],
  }),
  objectExample(id,'advanced',{
    caption:'Inside a leaf: from the waxy cuticle to the lower surface',
    prompt:'For a first-year plant anatomy notebook, distinguish the leaf tissue layers and show why air can move through the spongy mesophyll. Use schematic relative thicknesses and a visible cut face.',
    parts:[
      ['cuticle','Waxy cuticle','The waxy outer layer slows water loss from the upper surface.',part('bevelled-block',[0,0,1.83],[4.8,2.6,.09],'amber')],
      ['upper','Upper epidermis','Closely packed epidermal cells protect the interior and let light in.',part('leaf-tissue',[0,0,1.64],[4.75,2.56,.28],'teal')],
      ['palisade','Palisade mesophyll','Long, tightly packed cells absorb much of the light reaching the interior.',part('palisade',[0,0,1.15],[4.75,2.54,.67],'green')],
      ['spongy','Spongy mesophyll','Loosely packed cells leave air spaces for gases to move through.',part('leaf-tissue',[0,0,.55],[4.75,2.55,.53],'violet')],
      ['lower','Lower epidermis','The lower epidermis encloses the underside of the leaf.',part('leaf-tissue',[0,0,.13],[4.77,2.58,.24],'magenta')],
    ],
    relations:[['wax-skin','above','cuticle','upper','The cuticle covers the upper epidermis.'],['skin-palisade','above','upper','palisade','The upper epidermis overlies the palisade mesophyll.'],['palisade-air','above','palisade','spongy','The palisade layer is above the spongy cells.'],['air-lower','above','spongy','lower','The spongy layer meets the lower epidermis.']],
  }),
];
