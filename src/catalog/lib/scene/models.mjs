import { identifier, list, object, requireAt, paragraph, items, table } from '../../contracts.mjs';
import { addStageOrder } from '../process/staged-fallback.mjs';
import { specimen } from '../../reference/examples.mjs';
import { triangulate } from '../spatial/geometry.mjs';

const coord = { type: 'number', minimum: -100, maximum: 100 };
const dimension = { type: 'number', minimum: 0.02, maximum: 100 };
const triple = n => list(n, 3, 3, false);
const xyz = triple(coord);
const angle = { type: 'number', minimum: -360, maximum: 360 };
const shapes = ['box','cylinder','extrusion','tank','pump','valve','pipe-run','wire','motor','gear','shaft','piston','coil','board','chip','battery','lens','cell','membrane','sphere','cone','bevelled-block','lathe','extrude','breaker','terminal','socket','leaf-tissue','palisade'];
const profiles = { lathe: ['ring','cup','spool','flange'], extrude: ['chamfer','bracket','hex','plate'] };
const materials = ['orange','teal','red','blue','green','violet','amber','magenta','neutral'];
const port = triple({ type:'number', minimum:-.75, maximum:.75 });
export const partsSchema = list(object({ entity: identifier, at: xyz,
  shape: { enum: shapes, description:'Closed part vocabulary. Cylinder is a plain barrel; piston is a barrel with a moving rod.' }, turn: angle, tilt: angle, material: { enum: materials },
  size: triple(dimension), radius: dimension, height: dimension, outline: list(list(coord,2,2,false),3,24),
  path: list(xyz,2,10,false), profile: { enum: Object.values(profiles).flat() },
}, ['entity','at','shape']), 1, 12);
export const connectionsSchema = list(object({ relation: identifier, via: list(xyz,0,8,false),
  start: { ...port, description:'Port on source part, in local fractions of its width, depth and height (e.g. +0.5 is the positive face).' },
  end: { ...port, description:'Port on destination part, in local size fractions.' },
  conduit: { enum: ['pipe','wire'] }, radius: dimension, material: { enum: materials },
}, ['relation']), 0, 20);
export const statesSchema = list(object({ label: identifier, note: identifier, highlight: list(identifier,0,12), live: list(identifier,0,20) }), 2, 6);
const pipes = ['pipe-run','wire'];
const moving = new Set(['pump','valve','piston','motor','gear','shaft','breaker']);
const radians = a => (a ?? 0) * Math.PI / 180;
const rotate = ([x,y,z], turn, tilt) => {
  const a = radians(turn), b = radians(tilt), v = y*Math.cos(b)-z*Math.sin(b);
  return [x*Math.cos(a)-v*Math.sin(a), x*Math.sin(a)+v*Math.cos(a), y*Math.sin(b)+z*Math.cos(b)];
};
const add = (a,b) => a.map((x,i) => x+b[i]);
const sub = (a,b) => a.map((x,i) => x-b[i]);
const sizeOf = p => p.size ?? (p.shape === 'cylinder' ? [p.radius*2,p.radius*2,p.height] : null);
function pointOf(p, port, at) {
  if (!port) return p.path ? add(p.at,rotate(p.path[Math.floor(p.path.length/2)],p.turn,p.tilt)) : p.at;
  const size = sizeOf(p);
  requireAt(size, at, 'A local port needs a part with a size or a cylindrical envelope.');
  return add(p.at, rotate(port.map((v,i) => v*size[i]),p.turn,p.tilt));
}
function checkPath(path, at) {
  for (let k=1; k<path.length; k++) {
    const d = sub(path[k],path[k-1]), n = Math.hypot(...d);
    requireAt(n > 1e-5, at, 'Use distinct consecutive points on a route.');
    if (k < path.length-1) {
      const e = sub(path[k+1],path[k]);
      requireAt(d.reduce((v,x,i) => v+x*e[i],0) > -.985*n*Math.hypot(...e), at,
        'Route folds back on itself. Use two elbows with a straight section between them.');
    }
  }
}

export function compileObject({ parts, connections = [], states = [] }, ctx) {
  const entities = new Map(), rels = new Map();
  const solids = parts.map((part,i) => {
    const at = `/fields/parts/${i}`;
    const { entity, shape } = part;
    requireAt(!entities.has(entity), `${at}/entity`, 'Use one named part per entity.');
    entities.set(entity,i);
    const bound = ctx.entity(entity, `${at}/entity`);
    const required = { cylinder:['radius','height'], extrusion:['outline','height'], 'pipe-run':['radius','path'], wire:['radius','path'], lathe:['size','profile'], extrude:['size','profile'] }[shape] ?? ['size'];
    for (const field of ['size','radius','height','outline','path','profile']) {
      requireAt(Object.hasOwn(part,field) === required.includes(field), `${at}/${field}`, `Use only the ${required.join(' and ')} geometry fields for a ${shape}.`);
    }
    if (part.profile) requireAt(profiles[shape].includes(part.profile), `${at}/profile`, 'Select a profile from the set for this shape.');
    if (part.path) checkPath(part.path, `${at}/path`);
    return { ...part, ...(shape === 'extrusion' ? triangulate(part.outline,`${at}/outline`) : {}), ...bound };
  });
  const span = Math.max(.02, ...[0,1,2].map(k => Math.max(...parts.map(p => p.at[k]))-Math.min(...parts.map(p => p.at[k]))),
    ...parts.map(p => Math.max(...(sizeOf(p) ?? [p.height ?? p.radius*2]))));
  const links = connections.map(({ relation, via = [], start, end, conduit, radius, material },i) => {
    const at = `/fields/connections/${i}`;
    requireAt(!rels.has(relation),`${at}/relation`,'Draw an admitted connection only once.');
    rels.set(relation,i);
    const r = ctx.relation(relation,`${at}/relation`);
    requireAt(entities.has(r.from) && entities.has(r.to),`${at}/relation`,'Both ends of this connection must be named parts in the model.');
    const from = entities.get(r.from), to = entities.get(r.to);
    const routed = r.kind === 'flow' || r.kind === 'linked' && (via.length || start || end || conduit || radius || material);
    if (!routed) {
      requireAt(!via.length && !start && !end && !conduit && !radius && !material,`${at}/via`,'Only flow and linked relationships have drawn routes.');
      return { from,to,kind:r.kind,text:r.text,route:null };
    }
    const route = [pointOf(solids[from],start,`${at}/start`), ...via, pointOf(solids[to],end,`${at}/end`)];
    checkPath(route,`${at}/via`);
    return { from,to,kind:r.kind,text:r.text,route,conduit:conduit ?? 'pipe',radius:radius ?? span*(conduit === 'wire' ? .010 : .014),...(material ? {material} : {}) };
  });
  const labels = new Set(), combinations = new Set();
  const names = (list, format) => list.length ? list.map(format).join('; ') : 'None';
  const linkName = l => `${solids[l.from].label} ${l.kind === 'flow' ? '→' : '—'} ${solids[l.to].label}`;
  const boundStates = states.map((step,i) => {
    const at = `/fields/states/${i}`;
    const label = ctx.claim(step.label,`${at}/label`), note = ctx.claim(step.note,`${at}/note`);
    requireAt(!labels.has(label),`${at}/label`,'State names must be distinct.');
    labels.add(label);
    const lookup = (ids,map,field,check) => ids.map((id,j) => {
      const index = map.get(id);
      requireAt(index !== undefined && check(index),`${at}/${field}/${j}`,'Reference a drawn part or directed flow route in the system.');
      return index;
    }).sort((a,b) => a-b);
    const highlight = lookup(step.highlight,entities,'highlight',() => true);
    const live = lookup(step.live,rels,'live',index => links[index].route !== null && links[index].kind === 'flow');
    const combination = JSON.stringify([highlight,live]);
    requireAt(!combinations.has(combination),at,'Each state must change at least one part highlight or live route.');
    combinations.add(combination);
    const routes = links.flatMap((l,i) => l.kind === 'flow' && !live.includes(i) ? [l] : []);
    const animated = highlight.filter(j => moving.has(solids[j].shape) || pipes.includes(solids[j].shape));
    return { label,note,highlight,live,
      summary: `Active parts: ${names(highlight,j => solids[j].label)}. Live: ${names(live,j => linkName(links[j]))}. Inactive: ${names(routes,linkName)}.${animated.length ? ` Moves or carries flow: ${names(animated,j => solids[j].label)}.` : ''}` };
  });
  const geometryText = ({ shape, at, size, radius, height, outline, path, profile, turn = 0, tilt = 0 }) => {
    const positions = pts => pts.map(p => `(${p.join(', ')})`).join(' ');
    const dimensions = size ? `size ${size.join(' × ')}` : path ? `radius ${radius}, path offsets ${positions(path)}` :
      shape === 'cylinder' ? `radius ${radius}, height ${height}` : `height ${height}, outline ${positions(outline)}`;
    return `${shape}${profile ? ` (${profile})` : ''}; centre (${at.join(', ')}); ${dimensions}${turn ? `; rotated ${turn}° about the vertical` : ''}${tilt ? `; tilted ${tilt}°` : ''}`;
  };
  const alt = [paragraph('Schematic three-dimensional arrangement. Geometry is in diagram units, with the third coordinate vertical.'),
    table(['Part','Arrangement and role','Geometry'],solids.map((p,i) => [solids.length > 8 ? `${i+1}. ${p.label}` : p.label,p.description,geometryText(p)]))];
  if (links.length) alt.push(items(links.map(l => `${linkName(l)}: ${l.text}${l.route ? ` (${l.conduit})` : ''}`),false));
  if (boundStates.length) alt.push(table(['State','What changes','Parts and connections'],boundStates.map(s => [s.label,s.note,s.summary])));
  return { spec:{ solids,links,states:boundStates },alt,diagnostics:[] };
}

export function objectExample(kind, level, { caption,prompt,parts,relations = [],states }) {
  const claims = {}, entities = [], relationships = [];
  const fields = { parts:parts.map(([entity,label,description,geometry]) => {
    claims[`${entity}-label`] = label;
    claims[`${entity}-note`] = description;
    entities.push({id:entity,label:`${entity}-label`,description:`${entity}-note`});
    return { entity,...geometry };
  }) };
  fields.connections = relations.map(([relation, type, from, to, text, geometry]) => {
    claims[relation] = text;
    relationships.push({id:relation,kind:type,from,to,claim:relation});
    return {relation,...geometry};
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
export const part = (shape,at,size,material,additional) => ({shape,at,size,material,...additional});
export const cylinder = (at,radius,height) => ({shape:'cylinder',at,radius,height});
export const extrusion = (at,outline,height) => ({shape:'extrusion',at,outline,height});

export function axialModel(pieces) {
  const sizes = { small:.86, medium:1.45, wide:2.00 };
  const profiles = { disc:['lathe','flange',.11], ring:['lathe','ring',.17], shaft:['shaft',null,.65],
    block:['bevelled-block',null,.40], plate:['extrude','plate',.12], cup:['lathe','cup',1.30], lens:['lens',null,.31],
    'drain-pot':['lathe','drain-pot',.81], screen:['lathe','screen',.09], saucer:['lathe','saucer',.18] };
  let top = 0;
  const solids = pieces.map(({ profile,span,...e },i) => {
    const [shape, choice, h] = profiles[profile], w = sizes[span];
    const d = profile === 'shaft' ? w*.29 : w;
    const seated=profile==='cup' && i===pieces.length-1;
    const solid = { ...e, shape, size:[d,d,h], at:[0,0,top-h/2+(seated ? h*.73 : 0)], ...(choice ? { profile:choice } : {}),
      material: choice==='drain-pot' ? 'orange' : choice==='saucer' ? 'neutral' : ['violet','teal','amber','blue','magenta','neutral'][i%6] };
    top -= h * (profile === 'cup' ? .78 : .94);
    return solid;
  });
  // Raise the bottom of the stack to the datum, keeping placement order.
  const last = solids.at(-1);
  const z = last.at[2]-last.size[2]/2;
  solids.forEach(p => { p.at[2] -= z; });
  return {solids,links:[],states:[],assembly:true};
}
