import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { bindEdge, componentPair, edgeField, numericPlane, pairedPlane, pointIndex, pointsAlt, textOf, tuple } from '../../lib/space/data.mjs';
import { axisName } from '../../drawing.mjs';
import { padded } from '../../lib/space/figure.mjs';
import { relationLayers } from '../../lib/relation-drawing.mjs';
import { chart, d, info, keyList, labelledPoints, lineSample, mark, mid, obstaclesOn, partsFigure, partsStyles, stroke, tint, vector } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

const directedPolygonHues = ['blue', 'violet', 'amber'];
const polygon = object({ vertices: list(identifier, 3, 10), claim: identifier,
  directed: { type: 'boolean', description: 'Show arrows along the closed boundary in the stated vertex order.' } }, ['vertices', 'claim']);
export const id = 'coordinate-plane';
export const schema = object({ dataset: identifier, datasets: componentPair, segments: list(edgeField, 1, 16), polygons: list(polygon, 1, 3) }, []);
export const fallback = ({ dataset, datasets }) => ({ datasets: datasets ?? [dataset] });
export const styles = partsStyles(id);

export function compile({ dataset, datasets, segments = [], polygons = [] }, ctx) {
  requireAt(Boolean(dataset) !== Boolean(datasets), '/fields', 'Choose one numeric dataset or two categorical component datasets.');
  const data = dataset ? numericPlane(dataset, ctx, '/fields/dataset') : pairedPlane(datasets, ctx);
  const { points } = data;
  const edges = segments.map((edge, i) => bindEdge(edge, points, ctx, `/fields/segments/${i}`));
  const faces = polygons.map(({ vertices, claim, directed }, i) => {
    const at = `/fields/polygons/${i}`;
    const ends = vertices.map((key, j) => pointIndex(points, key, `${at}/vertices/${j}`));
    checkPolygon(ends.map(j => points[j]), `${at}/vertices`);
    return { ends, text: ctx.claim(claim, `${at}/claim`), ...(directed && { directed }) };
  });
  const name = i => textOf(points[i], i);
  return { spec: { ...data, edges, faces }, alt: [...data.titles.map(paragraph), pointsAlt(data),
    ...(edges.length ? [table(['Segment', 'Note'], edges.map(e => [`${name(e.from)} — ${name(e.to)}`, e.note || '—']))] : []),
    ...(faces.length ? [table(['Shape', 'Boundary (closed)'], faces.map(p => [p.text, boundaryOrder(p, name)]))] : []),
  ], diagnostics: [] };
}

export function checkPolygon(points, at) {
  const pointsWithEnd = [...points, points[0]], edges = points.map((a, i) => [a, pointsWithEnd[i + 1]]);
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const on = (a, b, c) => c.x >= Math.min(a.x, b.x) && c.x <= Math.max(a.x, b.x) && c.y >= Math.min(a.y, b.y) && c.y <= Math.max(a.y, b.y);
  const hit = ([a, b], [c, d]) => {
    const [k, l, m, n] = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)];
    return (k * l < 0 && m * n < 0) || (k === 0 && on(a, b, c)) || (l === 0 && on(a, b, d)) || (m === 0 && on(c, d, a)) || (n === 0 && on(c, d, b));
  };
  requireAt(new Set(points.map(p => tuple(p.x, p.y))).size === points.length && edges.reduce((v, [a, b]) => v + cross(points[0], a, b), 0) !== 0 &&
    edges.every((edge, i) => !edges.some((other, j) => j > i + 1 && !(i === 0 && j === edges.length - 1) && hit(edge, other))), at,
  'A filled shape needs distinct positions in simple boundary order and nonzero area.');
}

const boundaryOrder = ({ ends, directed }, name) => (directed ? [...ends, ends[0]] : ends).map(name).join(' → ');

export function render(spec) {
  const {points,faces,edges,x,y,relationMarks}=spec;
  const referenceValues=relationMarks?.filter(r=>r.type==='reference').flatMap(r=>[r.threshold,r.high ?? r.threshold]) ?? [];
  return partsFigure(w=>{
    const yd=padded([...points.map(o=>o.y),...referenceValues],.32);
    const flat=relationMarks?.some(r=>r.type==='slope' && r.rise===0);
    if (flat && w<400) yd[0]-=(yd[1]-yd[0])*.19;
    const p=chart(w,padded(points.map(o=>o.x),.18),yd,{h:w<400?300:420,xTitle:axisName(x),yTitle:axisName(y),equal:x.unit===y.unit});
    const xy=points.map(o=>p.pos(o.x,o.y)), obstacles=[], keys=[], directions=[];
    const name=i=>textOf(points[i],i);
    const shapes=faces.map((face,i)=>{
      const {ends,text,directed}=face, ps=ends.map(k=>xy[k]), key=100+i;
      const hue=directed ? directedPolygonHues[i] : 'blue', dash=directed && i%2 ? '6 4' : 'none';
      for (const [j,a] of ps.entries()) {
        const b=ps[(j+1)%ps.length];
        obstacles.push(...obstaclesOn(a,b));
        if (directed) {
          const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
          const tip=mid(a,b,.66), tail=mid(a,b,Math.max(0,.66-15/length));
          obstacles.push(...obstaclesOn(tail,tip,7));
          directions.push(`<g data-va-polygon-direction="${i}" data-va-link="${key}" aria-hidden="true">${vector(tail,tip,hue)}</g>`);
        }
      }
      const anchor=mid(ps[0],ps[1]);
      keys.push({key,name:text,icon:lineSample(hue,dash)});
      return d(`<polygon class="pa-mark" data-va-region-highlight="plane" points="${ps.map(a=>a.join(',')).join(' ')}" stroke="${mark(hue)}" stroke-width="2"${dash==='none'?'':` stroke-dasharray="${dash}"`} fill="${tint(hue)}"/>`,key,anchor,text,[['Boundary',boundaryOrder(face,name)]],{hue,geometry:'fill'});
    });
    const chords=edges.map((e,i)=>{
      const a=xy[e.from],b=xy[e.to],key=200+i,label=`${name(e.from)}–${name(e.to)}`;
      obstacles.push(...obstaclesOn(a,b));
      keys.push({key,name:e.note||label,icon:lineSample('green','9 5')});
      return d(stroke([a,b],'green','9 5'),key,mid(a,b),e.note||label,[['Ends',label],...info(e.note&&e.note!==label?e.note:'')],{hue:'green',geometry:'stroke'});
    });
    const center=xy.reduce(([a,b],[x,y])=>[a+x/xy.length,b+y/xy.length],[0,0]);
    const offsets=xy.map(([x,y])=>{
      const angle=Math.atan2(y-center[1],x-center[0]);
      return [0,.45,-.45,.9,-.9].flatMap(d=>[17,23,29,37].map(r=>[Math.cos(angle+d)*r,Math.sin(angle+d)*r+5]));
    });
    const labels=labelledPoints(p,points,{obstacles,values:false,offsets,keyValues:true});
    const rel=relationLayers(relationMarks,{left:p.l,right:p.r,top:p.t,bottom:p.b,pos:p.pos,width:w,reserveTop:p.b+30,form:'rings',
      obstacles:[...obstacles,...labels.boxes].map(b=>({x:b.left,y:b.top,width:b.right-b.left,height:b.bottom-b.top})).concat(xy.map(([x,y])=>({x:x-7,y:y-7,width:14,height:14})))});
    return {h:p.h+rel.extraHeight,body:rel.under+p.frameWithoutX+p.xCaption(rel.extraHeight)+shapes.join('')+rel.over+chords.join('')+directions.join('')+labels.body+rel.labels,top:keyList(keys),keys:keyList(labels.keys)+rel.key};
  },{title:spec.titles[0]});
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'The corners of the school garden', prompt: 'For a geography class reading map coordinates for the first time, mark where the garden ends and which way the path cuts across it.',
    passage: 'In metres east and north, the four stake locations are A (0,0), B (8,0), C (8,5), D (0,5), in fence order. The path joins A to C.',
    names: [['A', 'Southwest stake'], ['B', 'Southeast stake'], ['C', 'Northeast stake'], ['D', 'Northwest stake']], unit: 'm',
    claims: { garden: 'Garden fence', path: 'Diagonal footpath' }, components: [['east', 'East', [0, 8, 8, 0]], ['north', 'North', [0, 0, 5, 5]]],
    fields: { datasets: ['east', 'north'], polygons: [{ vertices: ['point-1', 'point-2', 'point-3', 'point-4'], claim: 'garden' }], segments: [{ from: 'point-1', to: 'point-3', claim: 'path' }] } }),
  spaceExample(id, 'advanced', { caption: 'Control cage for a glyph outline', prompt: 'In a computer graphics course, distinguish the straight control cage from the chord used to split it.',
    passage: 'Glyph cage goes through A (0,0), B (4,0), C (7,5), D (5,8), E (1,7), F (−1,3) in order. The split chord is B–E. These are grid coordinates, not curve samples.',
    names: [['A', 'First cage vertex'], ['B', 'Chord start'], ['C', 'Rightmost vertex'], ['D', 'Highest vertex'], ['E', 'Chord end'], ['F', 'Leftmost vertex']],
    claims: { cage: 'Control cage', chord: 'Split chord' }, components: [['x', 'Glyph x', [0, 4, 7, 5, 1, -1]], ['y', 'Glyph y', [0, 0, 5, 8, 7, 3]]],
    fields: { datasets: ['x', 'y'], polygons: [{ vertices: ['point-1', 'point-2', 'point-3', 'point-4', 'point-5', 'point-6'], claim: 'cage' }], segments: [{ from: 'point-2', to: 'point-5', claim: 'chord' }] } }),
];
