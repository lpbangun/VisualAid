import { identifier, list, object, requireAt, paragraph, items, table } from '../../contracts.mjs';
import { addStageOrder } from '../process/staged-fallback.mjs';
import { specimen } from '../../reference/examples.mjs';
import { makeScene, solid, triangulate } from './geometry.mjs';
import { spatialFigure } from './figure.mjs';

const coord = { type: 'number', minimum: -100, maximum: 100 };
const dimension = { type: 'number', minimum: 0.02, maximum: 100 };
const xyz = list(coord, 3, 3, false);
export const partsSchema = list(object({ entity: identifier, at: xyz,
  shape: { enum: ['box','cylinder','extrusion'] }, turn: { type: 'number', minimum: -360, maximum: 360 },
  size: list(dimension,3,3,false), radius: dimension, height: dimension, outline: list(list(coord,2,2,false),3,24),
}, ['entity','at','shape']), 1, 12);
export const connectionsSchema = list(object({ relation: identifier, via: list(xyz,0,8,false) }, ['relation']), 0, 20);
export const statesSchema = list(object({ label: identifier, note: identifier, highlight: list(identifier,0,12), live: list(identifier,0,20) }), 2, 6);

export function compileObject({ parts, connections = [], states = [] }, ctx) {
  const entities = new Map(), rels = new Map();
  const solids = parts.map((part,i) => {
    const at = `/fields/parts/${i}`;
    const { entity, shape } = part;
    requireAt(!entities.has(entity), `${at}/entity`, 'Combine geometry for this view into one named part per entity.');
    entities.set(entity,i);
    const bound = ctx.entity(entity, `${at}/entity`);
    const required = { box:['size'], cylinder:['radius','height'], extrusion:['outline','height'] }[shape];
    for (const field of ['size','radius','height','outline']) {
      requireAt(Object.hasOwn(part,field) === required.includes(field), `${at}/${field}`, `Use only the ${required.join(' and ')} geometry fields for a ${shape}.`);
    }
    const triangulation = shape === 'extrusion' ? triangulate(part.outline,`${at}/outline`) : {};
    return { ...part, ...triangulation, ...bound };
  });
  const links = connections.map(({ relation, via = [] },i) => {
    const at = `/fields/connections/${i}`;
    requireAt(!rels.has(relation),`${at}/relation`,'Draw an admitted connection only once.');
    rels.set(relation,i);
    const r = ctx.relation(relation,`${at}/relation`);
    requireAt(entities.has(r.from) && entities.has(r.to),`${at}/relation`,'Both ends of this connection must be named parts in the model.');
    const from = entities.get(r.from), to = entities.get(r.to);
    const path = [solid(solids[from]).anchor,...via,solid(solids[to]).anchor];
    const routed = ['flow','linked'].includes(r.kind);
    requireAt(routed || !via.length,`${at}/via`,'Only flow and linked relationships have drawn routes.');
    requireAt(!routed || path.every((p,j) => !j || p.some((v,k) => Math.abs(v - path[j-1][k]) > 1e-7)),`${at}/via`,'Use distinct consecutive positions on each route.');
    return { from,to,kind:r.kind,text:r.text,route: routed ? path : null };
  });
  const labels = new Set(), combinations = new Set();
  const boundStates = states.map((step,i) => {
    const at = `/fields/states/${i}`;
    const label = ctx.claim(step.label,`${at}/label`), note = ctx.claim(step.note,`${at}/note`);
    requireAt(!labels.has(label),`${at}/label`,'State names must be distinct.');
    labels.add(label);
    const lookup = (ids,map,field,check) => ids.map((id,j) => {
      const index = map.get(id);
      requireAt(index !== undefined && check(index),`${at}/${field}/${j}`,'Reference a drawn part or routed connection in the system.');
      return index;
    }).sort((a,b) => a-b);
    const highlight = lookup(step.highlight,entities,'highlight',() => true);
    const live = lookup(step.live,rels,'live',index => links[index].route !== null);
    const combination = JSON.stringify([highlight,live]);
    requireAt(!combinations.has(combination),at,'Each state must change at least one part highlight or live route.');
    combinations.add(combination);
    const names = (list, format) => list.length ? list.map(format).join('; ') : 'None';
    return { label,note,highlight,live,
      summary: `Highlighted: ${names(highlight,j => solids[j].label)}. Live: ${names(live,j => `${solids[links[j].from].label} → ${solids[links[j].to].label}`)}. Inactive: ${names(links.map((link,k) => link.route && !live.includes(k) ? k : -1).filter(k => k >= 0), j => `${solids[links[j].from].label} → ${solids[links[j].to].label}`)}.` };
  });
  const geometryText = ({ shape, at, size, radius, height, outline, turn = 0 }) => {
    const profile = shape === 'box' ? `size ${size.join(' × ')}` : shape === 'cylinder' ? `radius ${radius}, height ${height}` : `height ${height}, outline ${outline.map(p => `(${p.join(', ')})`).join(' ')}`;
    return `${shape}; centre (${at.join(', ')}); ${profile}${turn ? `; rotated ${turn}° about the vertical` : ''}`;
  };
  const key = solids.map(({label,description},i) => ({ label, detail: `${i+1}. ${label} — ${description}` }));
  const alt = [paragraph('Fixed-angle 3D diagram. Geometry is in diagram units, with the third coordinate vertical.'),
    table(['Part','Arrangement and role','Geometry'],solids.map((p,i) => [`${i+1}. ${p.label}`,p.description,geometryText(p)]))];
  if (links.length) alt.push(items(links.map(({from,to,text}) => `${solids[from].label} → ${solids[to].label}: ${text}`),false));
  if (boundStates.length) alt.push(table(['State','What changes','Parts and connections'],boundStates.map(s => [s.label,s.note,s.summary])));
  return { spec:{ solids,links,states:boundStates,key },alt,diagnostics:[] };
}

export function renderObject(spec,ctx) {
  const scene = makeScene(-1.03,spec.states.length ? .9 : .64);
  const meshes = spec.solids.map(solid);
  const z = meshes.map(({faces}) => faces.flatMap(f => f.vertices.map(v => v[2])));
  meshes.forEach(({faces,anchorCenter},i) => {
    const backing = meshes.length > 1 && z.every((a,j) => j === i || Math.min(...a) >= Math.max(...z[i])-1e-7);
    scene.faces.push(...faces.map(f => ({ ...f, group: i, backing })));
    scene.labels.push({p:anchorCenter,text:String(i+1),kind:'key',index:i});
  });
  if (spec.states.length) spec.links.forEach(({route},i) => route?.slice(1).forEach((p,j) => scene.lines.push({vertices:[route[j],p],type:'route',index:i})));
  return spatialFigure(scene,ctx,{ title: spec.states.length ? 'Fixed-angle system in its initial state' : 'Fixed-angle view of the assembled model', key:spec.key, state:spec.states, isolate:true });
}

export function objectExample(kind, level, { caption,prompt,parts,relations = [],states }) {
  const claims = {}, entities = [], relationships = [];
  const fields = { parts:parts.map(([entity,label,description,geometry]) => {
    claims[`${entity}-label`] = label;
    claims[`${entity}-note`] = description;
    entities.push({id:entity,label:`${entity}-label`,description:`${entity}-note`});
    return { entity,...geometry };
  }) };
  fields.connections = relations.map(([relation, type, from, to, text, via]) => {
    claims[relation] = text;
    relationships.push({id:relation,kind:type,from,to,claim:relation});
    return {relation,...(via ? {via} : {})};
  });
  if (states) {
    fields.states = states.map(([label,note,highlight,live],i) => {
      claims[`state-${i}-label`] = label; claims[`state-${i}-note`] = note;
      return {label:`state-${i}-label`,note:`state-${i}-note`,highlight,live};
    });
    fields.order = addStageOrder(claims, entities, relationships, fields.states.map(({ label, note }) => [label, note]));
  }
  const passage = [...parts.map(([,label,description]) => `${label}: ${description}`), ...relations.map(r => r[4]),
    ...(states ?? []).map(([label,note]) => `${label}: ${note}`), ...(fields.order?.links ?? []).map(id => claims[id])].join(' ');
  return specimen(kind,level,{ caption,prompt,need:states ? 'process' : 'spatial',passage,fields,claims,entities,relationships,
    keep:{entities:entities.map(e => e.id),relationships:relationships.map(r => r.id),claims:fields.states?.flatMap(({ label,note }) => [label,note]) ?? []} });
}
export const box = (at,size,turn) => ({shape:'box',at,size,...(turn === undefined ? {} : {turn})});
export const cylinder = (at,radius,height) => ({shape:'cylinder',at,radius,height});
export const extrusion = (at,outline,height) => ({shape:'extrusion',at,outline,height});
