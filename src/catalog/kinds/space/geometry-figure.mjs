import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { bindEdge, componentPair, edgeField, pairedPlane, pointIndex, pointsAlt, tuple } from '../../lib/space/data.mjs';
import { n } from '../../lib/space/figure.mjs';
import { boxAt, colors, coord, d, info, keyList, mark, mid, num, obstaclesOn, partsFigure, partsStyles, placeLabels, point, stroke, text, tint } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';
import { checkPolygon } from './coordinate-plane.mjs';

const angleField = object({ from: identifier, vertex: identifier, to: identifier });
export const id = 'geometry-figure';
export const schema = object({ datasets: componentPair, boundary: list(identifier, 3, 10), constructions: list(edgeField, 1, 10), lengths: list(edgeField, 1, 8), angles: list(angleField, 1, 6) }, ['datasets', 'boundary']);
export const styles = partsStyles(id);

export function compile({ datasets, boundary, constructions = [], lengths = [], angles = [] }, ctx) {
  const data = pairedPlane(datasets, ctx), { points } = data;
  const ends = boundary.map((id, i) => pointIndex(points, id, `/fields/boundary/${i}`));
  checkPolygon(ends.map(i => points[i]), '/fields/boundary');
  const edges = constructions.map((e, i) => bindEdge(e, points, ctx, `/fields/constructions/${i}`));
  const dimensions = lengths.map((e, i) => {
    const edge = bindEdge(e, points, ctx, `/fields/lengths/${i}`), a = points[edge.from], b = points[edge.to];
    return { ...edge, value: Math.hypot(b.x - a.x, b.y - a.y) };
  });
  const arcs = angles.map((a, i) => {
    const at = `/fields/angles/${i}`;
    const [from, vertex, to] = ['from', 'vertex', 'to'].map(k => pointIndex(points, a[k], `${at}/${k}`));
    const A = points[from], V = points[vertex], B = points[to];
    const ux = A.x - V.x, uy = A.y - V.y, vx = B.x - V.x, vy = B.y - V.y;
    const cross = ux * vy - uy * vx, dot = ux * vx + uy * vy;
    requireAt(cross !== 0, at, 'An angle mark needs two non-collinear rays.');
    return { from, vertex, to, right: dot === 0, value: Math.atan2(Math.abs(cross), dot) * 180 / Math.PI };
  });
  const name = i => points[i].label;
  const edgeName = e => `${name(e.from)}–${name(e.to)}`;
  const alt = [paragraph(`Closed boundary: ${ends.map(name).join(' → ')}.`), pointsAlt(data)];
  if (edges.length) alt.push(table(['Construction', 'Note'], edges.map(e => [edgeName(e), e.note || 'Dashed construction segment'])));
  if (dimensions.length) alt.push(table(['Segment', 'Length', 'Note'], dimensions.map(e => [edgeName(e), formatValue(e.value, data.x.unit), e.note || '—'])));
  if (arcs.length) alt.push(table(['Angle', 'Degrees'], arcs.map(a => [`${name(a.from)}–${name(a.vertex)}–${name(a.to)}`, String(a.value)])));
  return { spec: { ...data, ends, edges, dimensions, arcs }, alt, diagnostics: [] };
}

export function render({ x, points, ends, edges, dimensions, arcs }) {
  return partsFigure(w=>{
    const small=w<400,h=small?238:342,pad=small?55:94;
    const xs=points.map(o=>o.x),ys=points.map(o=>o.y),mx=Math.min(...xs),my=Math.min(...ys),dx=Math.max(...xs)-mx,dy=Math.max(...ys)-my;
    const s=Math.min((w-pad*2)/dx,(h-90)/dy);
    const ps=points.map(o=>[n(w/2+(o.x-mx-dx/2)*s),n(h/2-(o.y-my-dy/2)*s)]);
    const obstacles=ps.map(o=>boxAt(o)), labels=points.map((o,i)=>({key:i,xy:ps[i],name:o.label}));
    const shape=`<polygon points="${ends.map(i=>ps[i].join(',')).join(' ')}" fill="${tint()}"/>`;
    const paired=(a,b,e)=>(e.from===a&&e.to===b)||(e.from===b&&e.to===a);
    const boundary=ends.map((from,i)=>({from,to:ends[(i+1)%ends.length]}));
    const uniqueEdges=[...boundary,...edges.filter(e=>!boundary.some(b=>paired(b.from,b.to,e))),...dimensions.filter(e=>![...boundary,...edges].some(b=>paired(b.from,b.to,e)))];
    const sides=uniqueEdges.map(({from,to},i)=>{
      const a=ps[from],b=ps[to],m=mid(a,b),dim=dimensions.find(e=>paired(from,to,e)),edge=edges.find(e=>paired(from,to,e));
      const name=`${points[from].label}–${points[to].label}`,key=100+i,hue=edge?'green':'blue';
      const [u,v]=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(u,v)||1,off=[-24*v/l,24*u/l];
      obstacles.push(...obstaclesOn(a,b));
      if (dim||edge) labels.push({key,xy:m,name:dim?formatValue(num(dim.value),x.unit):edge.note||name,meaning:edge?.note||name,offsets:[[off[0],off[1]+5],[-off[0],-off[1]+5],[0,-14],[0,24]]});
      return d(stroke([a,b],hue,edge?'9 5':'none'),key,m,edge?.note||name,[['Segment',name],...(dim?[['Length',num(dim.value),x.unit]]:[]),...info(dim?.note)],{hue,geometry:'stroke'});
    }).join('');
    const angles=arcs.map(({from,vertex,to,value,right},i)=>{
      const [x,y]=ps[vertex],a=ps[from],b=ps[to];
      const u=Math.atan2(a[1]-y,a[0]-x),v=Math.atan2(b[1]-y,b[0]-x),turn=Math.atan2(Math.sin(v-u),Math.cos(v-u));
      const r=right?15:Math.min(small?35:55,Math.hypot(a[0]-x,a[1]-y)*.48,Math.hypot(b[0]-x,b[1]-y)*.48);
      const local=(t,R=r)=>[n(x+Math.cos(t)*R),n(y+Math.sin(t)*R)], A=local(u),B=local(v),m=right?[A[0]+B[0]-x,A[1]+B[1]-y]:local(u+turn/2),key=200+i;
      const path=right?`L${m.join(' ')}L${B.join(' ')}`:`A${n(r)} ${n(r)} 0 0 ${turn>0?1:0} ${B.join(' ')}`;
      obstacles.push(...(right?[...obstaclesOn(A,m),...obstaclesOn(m,B)]:Array.from({length:13},(_,j)=>boxAt(local(u+turn*j/12),4))));
      const name=`∠${[from,vertex,to].map(k=>points[k].label).join('')}`;
      if (!right) labels.push({key,xy:m,name:`${num(value)}°`,meaning:name});
      return d(`<path class="pa-mark" d="M${A.join(' ')}${path}" fill="none" stroke="${mark('violet')}" stroke-width="2"/>`,key,m,name,[['Angle',num(value),'°']],{hue:'violet',geometry:'stroke'});
    }).join('');
    const placed=placeLabels(w,h,labels,{obstacles});
    const badges=placeLabels(w,h,placed.missed.map((e,i)=>({...e,name:String(i+1),cls:'pa-ordinal',offsets:undefined})),{obstacles:[...obstacles,...placed.boxes]});
    return {h,body:shape+sides+angles+points.map((o,i)=>d(point(...ps[i]),i,ps[i],o.label,[['Position',coord(o.x,o.y),x.unit],...info(o.note)])).join('')+placed.body+badges.body+badges.missed.map(e=>text(e.xy[0],e.xy[1]-14,e.name,'middle',e.key,'pa-ordinal')).join(''),keys:keyList(placed.missed.map((e,i)=>({key:e.key,badge:i+1,name:e.meaning||e.name,value:e.meaning?e.name:''})))};
  },{title:'Geometric construction'});
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'The square corner of a 3–4–5 triangle', prompt: 'For middle-school geometry, put the right-angle mark where the two legs meet and the lengths directly beside the legs and diagonal.',
    passage: 'A (0,0), B (4,0), C (0,3) are triangle vertices in centimetres. Measure AB, AC, BC and the angle BAC.',
    names: [['A', 'Corner where the legs meet'], ['B', 'End of the four-centimetre leg'], ['C', 'End of the three-centimetre leg']], unit: 'cm',
    components: [['x', 'Horizontal', [0, 4, 0]], ['y', 'Vertical', [0, 0, 3]]],
    fields: { datasets: ['x', 'y'], boundary: ['point-1', 'point-2', 'point-3'], lengths: [{ from: 'point-1', to: 'point-2' }, { from: 'point-1', to: 'point-3' }, { from: 'point-2', to: 'point-3' }], angles: [{ from: 'point-2', vertex: 'point-1', to: 'point-3' }] } }),
  spaceExample(id, 'advanced', { caption: 'A brace triangulates a roof truss', prompt: 'For an engineering statics tutorial, identify the brace and compare the angles it meets at the ridge and sill.',
    passage: 'The truss in metres follows A (0,0), B (8,0), C (6,2), D (2,4), back to A. The brace joins B to D. Mark the brace length and angles DBA and BDC.',
    names: [['A', 'Left sill'], ['B', 'Right sill'], ['C', 'Eave joint'], ['D', 'Ridge joint']], unit: 'm', claims: { brace: 'Brace' },
    components: [['x', 'Horizontal', [0, 8, 6, 2]], ['y', 'Vertical', [0, 0, 2, 4]]],
    fields: { datasets: ['x', 'y'], boundary: ['point-1', 'point-2', 'point-3', 'point-4'], constructions: [{ from: 'point-2', to: 'point-4', claim: 'brace' }],
      lengths: [{ from: 'point-1', to: 'point-2' }, { from: 'point-2', to: 'point-4' }], angles: [{ from: 'point-4', vertex: 'point-2', to: 'point-1' }, { from: 'point-2', vertex: 'point-4', to: 'point-3' }] } }),
];
