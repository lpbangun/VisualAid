import { identifier, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { datasetFallback } from '../../lib/space/data.mjs';
import { padded } from '../../lib/space/figure.mjs';
import { chart, colors, coord, d, info, keyList, lineSample, mid, num, obstaclesOn, partsFigure, partsStyles, placeLabels, text, vector } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { bindVectors, vectorAlt, vectorDataField } from '../../lib/space/vectors.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'vector-diagram';
const operation = object({ kind: { enum: ['sum', 'scale', 'rotate'] }, inputs: list(identifier, 1, 2), result: identifier }, ['kind', 'inputs', 'result']);
export const schema = object({ datasets: vectorDataField, operations: list(operation, 1, 4) }, ['datasets']);
export const fallback = datasetFallback;
export const styles = partsStyles(id);

function opFrom({ kind, inputs, result }, vectors, at) {
  const find = (id, path) => {
    const a = vectors.find(v => v.entity === id);
    requireAt(a, path, 'Use a vector in the selected component data.', { code: 'unknown-reference' });
    return a;
  };
  const a = find(inputs[0], `${at}/inputs/0`), c = find(result, `${at}/result`);
  requireAt(!inputs.includes(result) && inputs.length === (kind === 'sum' ? 2 : 1), at, 'Choose distinct operands and result: two inputs for sum, one otherwise.');
  const close = (a, b) => Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(a), Math.abs(b));
  if (kind === 'sum') {
    const b = find(inputs[1], `${at}/inputs/1`);
    requireAt(close(a.u + b.u, c.u) && close(a.v + b.v, c.v), at, 'Result components must equal the component-wise sum.');
    return `${c.label} = ${a.label} + ${b.label}.`;
  }
  requireAt(a.magnitude > 0, at, 'Scale and rotation comparisons need a nonzero input.');
  if (kind === 'scale') {
    const scale = Math.abs(a.u) >= Math.abs(a.v) ? c.u / a.u : c.v / a.v;
    requireAt(close(scale * a.u, c.u) && close(scale * a.v, c.v), at, 'Result components must have a common scale factor.');
    return `${c.label} = ${scale} × ${a.label}.`;
  }
  requireAt(c.magnitude > 0 && close(a.magnitude, c.magnitude), at, 'Rotation preserves a nonzero magnitude.');
  const degrees = Math.atan2(a.u * c.v - a.v * c.u, a.u * c.u + a.v * c.v) * 180 / Math.PI;
  return `${a.label} → ${c.label}: ${Math.abs(degrees)}°${degrees > 0 ? ' counterclockwise' : degrees < 0 ? ' clockwise' : ''}.`;
}

export function compile({ datasets, operations = [] }, ctx) {
  const vectors = bindVectors(datasets, ctx);
  const notes = operations.map((op, i) => opFrom(op, vectors.vectors, `/fields/operations/${i}`));
  const x = vectors.axes[0], y = vectors.axes[1];
  return { spec: { ...vectors, notes }, alt: [paragraph(`${axisName(x)} · ${axisName(y)}`), ...notes.map(paragraph), vectorAlt(vectors)], diagnostics: [] };
}

export function render({ vectors, axes, unit }) {
  const dashes=['none','9 5','2 6','12 4 2 4','5 3','14 6','1 5','8 3 2 3 2 3'];
  return partsFigure(w=>{
    const xd=padded(vectors.flatMap(v=>[v.x,v.tipX]),.21), yd=padded(vectors.flatMap(v=>[v.y,v.tipY]),.20);
    const h=w<400?322:530, aspect=(w-62)/(h-95);
    // A wider coordinate window fills the plot without changing the slope,
    // length ratios, or the true position of any head or tail.
    const dx=Math.max(xd[1]-xd[0],(yd[1]-yd[0])*aspect), xMid=(xd[0]+xd[1])/2;
    const p=chart(w,[xMid-dx/2,xMid+dx/2],yd,{equal:true,h,xTitle:axisName(axes[0]),yTitle:axisName(axes[1]),grid:false});
    const entries=vectors.map((v,i)=>{
      const a=p.pos(v.x,v.y),b=p.pos(v.tipX,v.tipY);
      const [u,t]=[b[0]-a[0],b[1]-a[1]];
      const hue=colors[i%colors.length],dash=dashes[i%dashes.length],xy=mid(a,b), value=formatValue(num(v.magnitude),unit);
      const normal=Math.atan2(u,-t);
      const offsets=[24,36,50,65,82,98].flatMap(r=>[0,Math.PI,-.45,.45,Math.PI-.45,Math.PI+.45].map(offset=>[
        r*Math.cos(normal+offset),r*Math.sin(normal+offset)+5,
      ]));
      return {key:i,name:`${v.label} · ${value}`,value,xy,a,b,hue,dash,offsets,datum:d(vector(a,b,hue,dash),i,xy,v.label,[['Tail',coord(v.x,v.y),unit],['Components',coord(v.u,v.v),unit],['Length',num(v.magnitude),unit],...info(v.note)],{hue,geometry:'stroke',series:i})};
    });
    const obstacles=entries.flatMap(e=>obstaclesOn(e.a,e.b,5));
    const limits=[p.l+7,31,w-5,p.b-5];
    const labels=placeLabels(w,p.h,entries,{obstacles,limits,maxDistance:108,leaders:true});
    return {h:p.h,body:p.frame+entries.map(e=>e.datum).join('')+labels.body, keys:keyList(labels.missed.map(e=>({key:e.key,name:e.name,icon:lineSample(e.hue,e.dash)})))};
  },{title:'Vector displacements'});
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'A walk in two moves', prompt: 'For introductory physics, show the two displacements head to tail, then compare the direct route.',
    passage: 'In metres, Walk 1 moves (4,0) from (0,0); Walk 2 moves (0,3) from (4,0); Direct moves (4,3) from (0,0). Direct is Walk 1 plus Walk 2.',
    names: [['Walk 1', 'First displacement'], ['Walk 2', 'Second displacement'], ['Direct', 'Resultant displacement']], unit: 'm', category: 'Vector',
    components: [['dx', 'East', [4, 0, 4]], ['dy', 'North', [0, 3, 3]], ['x', 'Tail east', [0, 4, 0]], ['y', 'Tail north', [0, 0, 0]]],
    fields: { datasets: ['dx', 'dy', 'x', 'y'], operations: [{ kind: 'sum', inputs: ['point-1', 'point-2'], result: 'point-3' }] } }),
  spaceExample(id, 'advanced', { caption: 'Rotate a basis direction, then rescale it', prompt: 'In a robotics lab, separate what rotation changes from what reversing and doubling the vector changes.',
    passage: 'From a shared origin, Heading is (3,1), Turned is (−1,3), and Reversed is (2,−6). Turned rotates Heading counterclockwise; Reversed scales Turned.',
    names: [['Heading', 'Initial reference direction'], ['Turned', 'Quarter turn counterclockwise'], ['Reversed', 'Doubled in the opposite direction']], category: 'Vector',
    components: [['dx', 'Horizontal', [3, -1, 2]], ['dy', 'Vertical', [1, 3, -6]]], fields: { datasets: ['dx', 'dy'], operations: [
      { kind: 'rotate', inputs: ['point-1'], result: 'point-2' }, { kind: 'scale', inputs: ['point-2'], result: 'point-3' },
    ] } }),
];
