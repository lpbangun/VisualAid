import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, formatValue, seriesHues } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { addAxes, makeScene, niceAxis, normalize } from '../../lib/spatial/geometry.mjs';
import { axisKey, plotGlyph, spatialFigure } from '../../lib/spatial/figure.mjs';
import { spatialStyles } from '../../lib/spatial/styles.mjs';
export { mount } from '../../lib/spatial/mount.mjs';

export const id = 'scatter-3d';
// Checked numeric X/Y rows and checked categorical Z rows join by entity ID,
// not by display label, array position or a value copied into the proposal.
export const schema = object({ groups: list(object({ plane: identifier, depth: identifier }),1,4) });
export const styles = spatialStyles(id);

export function compile({groups},ctx) {
  const seen = new Set(), titles = new Set();
  let axes;
  const sets = groups.map(({plane,depth},g) => {
    const at = `/fields/groups/${g}`;
    const data = ctx.dataset(plane,`${at}/plane`), z = ctx.dataset(depth,`${at}/depth`);
    requireAt(data.kind === 'numeric' && data.rows.every(r => r.object),`${at}/plane`,'Supply numeric X/Y rows with one named source entity per point.');
    requireAt(z.kind === 'category' && data.rows.length === z.rows.length,`${at}/depth`,'Supply one categorical depth row per X/Y point.');
    requireAt(!titles.has(data.title),`${at}/plane`,'Point groups need distinct checked dataset titles.'); titles.add(data.title);
    const received = [data.x,data.y,z.y];
    axes ??= received;
    requireAt(received.every((a,i) => a.label === axes[i].label && a.unit === axes[i].unit),at,'All groups must measure the same quantities in the same units.');
    const zByEntity = new Map(z.rows.map(r => [r.entity,r.y]));
    const points = data.rows.map(({x,y,object}) => {
      requireAt(zByEntity.has(object.id),`${at}/depth`,'Depth rows must name exactly the same entities as the X/Y rows.');
      requireAt(!seen.has(object.id),`${at}/plane`,'Each entity must belong to exactly one point group.'); seen.add(object.id);
      return {label:object.label,description:object.description,coords:[x,y,zByEntity.get(object.id)]};
    });
    return {label:data.title,points};
  });
  const headers = axes.map(axisName);
  const key = sets.flatMap(set => set.points.map(({label,description,coords}) => ({label,
    detail: `${label} · ${set.label}. ${coords.map((v,i) => `${axes[i].label}: ${formatValue(v,axes[i].unit)}`).join('; ')}. ${description}` })));
  const alt = [paragraph(`Three-axis point cloud. x: ${headers[0]}; y: ${headers[1]}; z: ${headers[2]}.`),
    table(['Point','Group',...headers,'Note'],sets.flatMap(set => set.points.map(p => ({...p,group:set.label}))).map(({label,group,coords,description}) => [label,group,...coords.map(String),description]))];
  return { spec:{ axes,sets,key }, alt, diagnostics:[] };
}

// Project the original groups onto X/Y; the text retains all three axes.
export function fallback({groups}) { return { planes: groups.map(g => g.plane) }; }

export function render({axes,sets,key},ctx) {
  const scene = makeScene(-1.02,.53), box = [3.45,2.85,2.45];
  const all = sets.flatMap(g => g.points);
  const limits = axes.map((_,i) => { const v = all.map(p => p.coords[i]); return niceAxis(Math.min(...v),Math.max(...v)); });
  const floor=addAxes(scene,limits,box);
  const hues = seriesHues(ctx.hue.id,sets.length,{scatter:true});
  let index = 0;
  const labelledKey = [];
  sets.forEach(({points,label:group},g) => {
    const {id,glyph:shape} = hues[g], glyph=shape==='bar'?'capsule':shape, paint = `${id}-mark`;
    points.forEach(({coords,label,description}) => {
      const p = coords.map((v,i) => normalize(v,limits[i],box[i]));
      const rows = [...coords.map((v,i)=>[axes[i].label,v,axes[i].unit]),['Group',group],['',description]];
      scene.lines.push({type:'stem',vertices:[[p[0],p[1],floor],p]});
      scene.points.push({p,paint,glyph,index,hue:id,rows,name:label});
      scene.labels.push({p,text:label,kind:'point',index});
      labelledKey.push({...key[index++],paint,glyph,description});
    });
  });
  const legend = axisKey(axes.map(a=>a.unit==='count'?a.label:axisName(a))) + `<p class="sp-group-key">${sets.map(({label},g) => `<span><svg width="16" height="16" aria-hidden="true" viewBox="-8 -8 16 16">${plotGlyph(hues[g].glyph==='bar'?'capsule':hues[g].glyph,`${hues[g].id}-mark`)}</svg>${escape(label)}</span>`).join('')}</p>`;
  return spatialFigure(scene,ctx,{title:'Fixed-angle projected point cloud',key:labelledKey,legend,directPoints:true});
}

function example(level,caption,prompt,axes,groups) {
  const claims = {}, datasets = [], entities = [];
  const fields = { groups:groups.map(([label,points],g) => {
    const plane = `plane-${g}`, depth = `depth-${g}`;
    claims[plane] = label; claims[depth] = `Third measure for ${label}`;
    const xy = [], z = [];
    points.forEach(([name,x,y,value],i) => {
      const entity = `point-${g}-${i}`, note = `${entity}-note`;
      claims[entity] = name; claims[note] = `${name} is a record in the ${label} teaching dataset.`;
      entities.push({id:entity,label:entity,description:note});
      xy.push({x,y,entity}); z.push({entity,y:value});
    });
    datasets.push({id:plane,claim:plane,kind:'numeric',x:axes[0],y:axes[1],rows:xy},
      {id:depth,claim:depth,kind:'category',x:{label:'Record'},y:axes[2],rows:z});
    return {plane,depth};
  }) };
  const passage = `Illustrative teaching records, not survey data. Measures in tuple order: ${axes.map(axisName).join(', ')}. ` + groups.map(([label,points]) => `${label}: ${points.map(([name,...values]) => `${name} (${values.join(', ')})`).join('; ')}.`).join(' ');
  return specimen(id,level,{caption,prompt,need:'compare',passage,fields,claims,entities,datasets,keep:{entities:entities.map(e => e.id)}});
}

export const examples = [
  example('introductory','Seedlings grown under two light levels',
    'Middle-school plant science. Show how height, leaf count and shoot mass vary together in this illustrative dataset. Make it possible to inspect each plant, including small plants from both groups.',
    [{label:'Height',unit:'cm'},{label:'Leaf count',unit:'count'},{label:'Shoot mass',unit:'g'}], [
      ['Low light',[['L1',8,3,1.3],['L2',12,4,2.1],['L3',17,4,2.4]]],
      ['Bright light',[['B1',8,5,2.3],['B2',14,7,3.7],['B3',18,8,4.9]]],
    ]),
  example('advanced','Compare neighbourhood profiles on three measures',
    'University urban geography. In these fictional neighbourhood profiles, compare distance from the city centre, housing density and car-free households. Plot four zones with distinct shapes; let the learner see where their ranges overlap.',
    [{label:'Distance from centre',unit:'km'},{label:'Housing density',unit:'homes/ha'},{label:'Car-free households',unit:'%'}], [
      ['Central',[['Civic',1,99,62],['Market',2,86,49],['Station',3,103,59],['Canal',4,69,41]]],
      ['Inner ring',[['Wedge',3,64,37],['Foundry',5,57,29],['Elm',6,68,41],['Briar',8,44,22]]],
      ['Outer ring',[['Quarry',7,38,20],['Westfield',10,42,19],['Eastbank',12,34,14],['Uplands',14,27,12]]],
      ['Satellite centres',[['Port',12,53,31],['College',15,73,43],['Junction',18,44,25],['New Town',20,58,35]]],
    ]),
];
