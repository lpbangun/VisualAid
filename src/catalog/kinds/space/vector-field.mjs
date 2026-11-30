import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, formatValue } from '../../drawing.mjs';
import { compileExpression, evaluateExpression, sampleVectorField } from '../../expr/index.mjs';
import { closeTo, domainField, inside, orderedDomain, tuple } from '../../lib/space/data.mjs';
import { formula, take } from '../../lib/space/curves.mjs';
import { bind,point as atField } from '../../expr/expression.mjs';
import { interval } from '../../expr/interval.mjs';
import { n, padded } from '../../lib/space/figure.mjs';
import { boxAt, chart, coord, d, info, keyList, lineSample, num, obstaclesOn, partsFigure, partsStyles, placeLabels, point, stroke, text, vector } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { bindVectors, vectorAlt, vectorDataField } from '../../lib/space/vectors.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'vector-field';
export const schema = object({ datasets: vectorDataField, xDomain: domainField, yDomain: domainField, u: identifier, v: identifier,
  streamlines: {type:'boolean'}, columns: { type: 'integer', minimum: 3, maximum: 11 }, rows: { type: 'integer', minimum: 3, maximum: 9 },
}, ['datasets', 'xDomain', 'yDomain', 'u', 'v']);
export const styles = partsStyles(id);
export const fallback = ({ datasets }) => ({ datasets });

export function compile({ datasets, xDomain, yDomain, u, v, columns = 7, rows = 5, streamlines = false }, ctx) {
  requireAt(datasets.length === 4, '/fields/datasets', 'Supply horizontal and vertical components and both sample tail coordinates.');
  orderedDomain(xDomain, '/fields/xDomain'); orderedDomain(yDomain, '/fields/yDomain');
  const checks = bindVectors(datasets, ctx);
  const [uExpr, vExpr] = [['u', u], ['v', v]].map(([k, claim]) => formula(ctx, claim, `/fields/${k}`, ['x', 'y']));
  for (const { x, y, u, v } of checks.vectors) {
    requireAt(inside(x, xDomain) && inside(y, yDomain), '/fields/datasets', 'Fallback vectors must be inside the sampled field.');
    const a = evaluateExpression(uExpr.program, { variables: { x, y } }), b = evaluateExpression(vExpr.program, { variables: { x, y } });
    requireAt(a.ok && b.ok && closeTo(a.value, u) && closeTo(b.value, v), '/fields/datasets', 'Fallback vectors must match the field at their tails.');
  }
  const { grid } = take(sampleVectorField(uExpr.program, vExpr.program, { xDomain, yDomain, xCount: columns, yCount: rows }), '/fields/xDomain');
  const ax = checks.axes;
  const explanation = `At a sampled position, the arrow points along (${uExpr.text}, ${vExpr.text}). Shaft length is proportional to magnitude; very short arrows appear as solid dots. A ring is zero and × is undefined.`;
  const alt = [paragraph(explanation), ...(streamlines ? [paragraph('Thin curves approximate paths along the field. They do not encode speed.')] : []), table([axisName(ax[2]), axisName(ax[3]), axisName(ax[0]), axisName(ax[1]), 'Magnitude'], grid.ys.flatMap((y, j) => grid.xs.map((x, i) => {
    const g = grid.values[j][i];
    return [String(x), String(y), g ? String(g.u) : 'Undefined', g ? String(g.v) : 'Undefined', g ? String(g.magnitude) : 'Undefined'];
  }))), vectorAlt(checks)];
  return { spec: { grid, axes: ax, explanation, vectors: checks.vectors, ...(streamlines && {flow:[uExpr.text,vExpr.text]}) }, alt, diagnostics: [] };
}

function streamPaths(flow,xs,ys) {
  if (!flow) return [];
  const bounds = [[xs[0],xs.at(-1)],[ys[0],ys.at(-1)]];
  const fields = flow.map(f => bind(compileExpression(f,{variables:['x','y']}).program,{},{},['x','y']));
  const step = Math.min(...bounds.map(([a,b])=>b-a))/86;
  function direction(p) {
    const components = fields.map(f=>atField(f,p));
    const mag = Math.hypot(...components);
    return components.includes(null) || !Number.isFinite(mag) || mag < 1e-9 ? null : components.map(v=>v/mag);
  }
  function trace(start,sign) {
    const points = [start];
    for (let i=0;i<100;i++) {
      const p=points.at(-1), a=direction(p);
      if (!a) break;
      const mid=p.map((v,k)=>v+sign*step*.5*a[k]), b=direction(mid);
      if (!b) break;
      const next=p.map((v,k)=>v+sign*step*b[k]);
      if (!next.every((v,k)=>inside(v,bounds[k]))) break;
      const patch=p.map((v,k)=>[Math.min(v,next[k],mid[k]),Math.max(v,next[k],mid[k])]);
      if (!fields.every(f=>Array.isArray(interval(f,patch)))) break;
      points.push(next);
    }
    return points;
  }
  return [.12,.34,.66,.88].flatMap(a=>[.15,.39,.61,.85].map(b=> {
    const start=[a,b].map((t,i)=>bounds[i][0]+t*(bounds[i][1]-bounds[i][0]));
    return [...trace(start,-1).reverse().slice(0,-1),...trace(start,1)];
  })).filter(path=>path.length>2);
}

export function render({ grid: { xs, ys, values }, axes, vectors, flow }) {
  const streams=streamPaths(flow,xs,ys);
  const max=Math.max(0,...values.flat().map(g=>g?.magnitude??0));
  return partsFigure(w=>{
    const small=w<400, p=chart(w,padded(xs,.17),padded(ys,.17),{equal:true,grid:false,xTitle:axisName(axes[2]),yTitle:axisName(axes[3]),h:small?300:450});
    const gap=Math.min(Math.abs(p.x(xs[1])-p.x(xs[0])),Math.abs(p.y(ys[1])-p.y(ys[0])));
    const maxPx=gap*(small?.82:.72), keys=[], badges=[], obstacles=[];
    const draw=(x,y,g,key,v)=>{
      const xy=p.pos(x,y), [X,Y]=xy;
      const hue='blue';
      if (!g) return text(X,Y+4,'×');
      const [u,t]=g.direction??[0,0],r=g.magnitude/max*maxPx/2||0;
      const a=[n(X-u*r),n(Y+t*r)], b=[n(X+u*r),n(Y-t*r)];
      const shape=!g.magnitude?point(...xy,hue,3.8,true):vector(a,b,hue,'none',5);
      obstacles.push(...obstaclesOn(a,b,6));
      const value=`${coord(x,y)} · ${formatValue(num(g.magnitude),axes[0].unit)}`;
      if(v){ keys.push({key,name:v.label,value,icon:lineSample()}); badges.push({key,xy,name:v.label}); }
      return d(shape,key,xy,v?.label??`At ${coord(x,y)}`,[...(v?[['Position',coord(x,y)]]:[]),['Vector',coord(g.u,g.v),axes[0].unit],['Magnitude',num(g.magnitude),axes[0].unit],...info(v?.note)],{hue,geometry:'stroke'});
    };
    const named=vectors.map((v,i)=>({...v,i,direction:v.magnitude?[v.u/v.magnitude,v.v/v.magnitude]:null}));
    const same=(v,x,y)=>Math.abs(v.x-x)<1e-10&&Math.abs(v.y-y)<1e-10;
    const arrows=ys.flatMap((y,j)=>xs.map((x,i)=>{
      if (named.some(v=>same(v,x,y))) return '';
      if(small&&((xs.length>7&&i%2)||(ys.length>7&&j%2))) return '';
      return draw(x,y,values[j][i],j*xs.length+i);
    })).join('')+named.map((v,i)=>draw(v.x,v.y,v,1000+i,v)).join('');
    const paths=streams.filter((_,i)=>i%3===0).map((path,i)=>{
      const ps=path.map(([x,y])=>p.pos(x,y));
      ps.slice(1).forEach((b,j)=>obstacles.push(...obstaclesOn(ps[j],b,3)));
      return d(stroke(ps,'teal','4 6',1.5),2000+i,ps[Math.floor(ps.length*.32)],`Streamline ${i+1}`,[['Direction','Tangent to the vector field']],{geometry:'stroke',hue:'teal'});
    }).join('');
    const labels=small?{body:'',missed:badges}:placeLabels(w,p.h,badges,{obstacles,limits:[5,33,w-5,p.b-4]});
    const scale=max?`<ul class="pa-key"><li><bdi>Maximum vector magnitude: ${escape(formatValue(num(max),axes[0].unit))}</bdi></li>${streams.length?`<li>${lineSample('teal','4 6')}<bdi>Streamlines</bdi></li>`:''}</ul>`:'';
    return {h:p.h,body:p.frame+paths+arrows+labels.body,top:scale,keys:keyList(keys.filter(e=>labels.missed.some(m=>m.key===e.key)))};
  },{title:'Direction and magnitude at sampled positions'});
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'Follow the current around the drain', prompt: 'In introductory fluid mechanics, show this idealized circulating current and what happens at the centre.',
    passage: 'The toy field maps (x,y) to (−y,x) over −2 ≤ x,y ≤ 2. At East (2,0) it points (0,2), North (0,2) points (−2,0), and the Hub (0,0) is still. Diagram units are normalized.',
    names: [['East', 'East observation'], ['North', 'North observation'], ['Hub', 'Centre of rotation']], claims: { 'u-formula': '-y', 'v-formula': 'x' },
    components: [['u', 'Flow x', [0, -2, 0]], ['v', 'Flow y', [2, 0, 0]], ['x', 'Position x', [2, 0, 0]], ['y', 'Position y', [0, 2, 0]]],
    fields: { datasets: ['u', 'v', 'x', 'y'], xDomain: [-2, 2], yDomain: [-2, 2], u: 'u-formula', v: 'v-formula', columns: 7, rows: 7 } }),
  spaceExample(id, 'advanced', { caption: 'Stable and unstable directions near a saddle', prompt: 'For an upper-level ecological modeling course, show the flow in a toy linearization around an equilibrium. Contrast the contracting and expanding axes.',
    passage: 'With x and y as normalized deviations from equilibrium, rates are x′=2*x, y′=−y. Near the equilibrium, samples are (−2,0)→(−4,0), (2,0)→(4,0), (0,2)→(0,−2), (0,−2)→(0,2), plus the origin.',
    names: [['West', 'Expanding horizontal deviation'], ['East', 'Expanding horizontal deviation'], ['North', 'Contracting vertical deviation'], ['South', 'Contracting vertical deviation'], ['Equilibrium', 'Zero vector']], claims: { 'u-formula': '2*x', 'v-formula': '-y' },
    components: [['u', 'Rate x', [-4, 4, 0, 0, 0]], ['v', 'Rate y', [0, 0, -2, 2, 0]], ['x', 'Deviation x', [-2, 2, 0, 0, 0]], ['y', 'Deviation y', [0, 0, 2, -2, 0]]],
    fields: { datasets: ['u', 'v', 'x', 'y'], xDomain: [-2, 2], yDomain: [-2, 2], u: 'u-formula', v: 'v-formula', columns: 9, rows: 9, streamlines:true } }),
];
