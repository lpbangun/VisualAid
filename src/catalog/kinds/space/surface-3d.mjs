import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { mathExpression } from '../../lib/space/math.mjs';
import { compileExpression, marchingSquares, sampleGrid } from '../../expr/index.mjs';
import { specimen } from '../../reference/examples.mjs';
import { compile as compileContour } from './contour.mjs';
import { addAxes, displayNumber, makeScene, niceAxis, normalize } from '../../lib/spatial/geometry.mjs';
import { axisKey, spatialFigure } from '../../lib/spatial/figure.mjs';
import { spatialStyles } from '../../lib/spatial/styles.mjs';
export { mount } from '../../lib/spatial/mount.mjs';

export const id = 'surface-3d';
export const styles = spatialStyles(id) + `
[data-va-kind="surface-3d"] .sp-height { display: grid; gap: .25rem; max-inline-size: 24rem; margin-block: .75rem; }
[data-va-kind="surface-3d"] .sp-height svg { width: 100%; height: .75rem; display: block; }
[data-va-kind="surface-3d"] .sp-height-ticks { position: relative; min-height: 1.35rem; font-size: 14px; }
[data-va-kind="surface-3d"] .sp-height-ticks span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
[data-va-kind="surface-3d"] .sp-height-ticks span:first-child { transform: none; }
[data-va-kind="surface-3d"] .sp-height-ticks span:last-child { transform: translateX(-100%); }
@media (forced-colors: active) { [data-va-kind="surface-3d"] .sp-isoline { stroke: currentColor; } }
`;
// The host supplies the literal expression and two numeric intervals as
// checked claims. The writer chooses sampling density, not inputs or values.
export const schema = object({ formula: identifier, xDomain: identifier, yDomain: identifier,
  xLabel: identifier, yLabel: identifier, zLabel: identifier,
  transects: { ...list(identifier, 2, 4), description: 'Optional checked transects of the same surface, titled by their numeric y coordinates in increasing order.' },
  samples: { type: 'integer', minimum: 5, maximum: 27, description: 'Sample count per axis.' },
}, ['formula','xDomain','yDomain','xLabel','yLabel','zLabel']);
const number = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?';
const interval = new RegExp(`^\\s*\\[\\s*(${number})\\s*,\\s*(${number})\\s*\\]\\s*$`,'i');
const exact = n => String(n).replace(/^-/, '−');

export function compile(fields,ctx) {
  const bind = name => ctx.claim(fields[name],`/fields/${name}`);
  const formula = bind('formula');
  const expression = compileExpression(formula,{variables:['x','y']});
  const propagate = (result,path) => {
    if (!result.ok) {
      const { code,message,repair } = result.diagnostics[0];
      requireAt(false,path,message,{code,repair});
    }
    return result;
  };
  propagate(expression,'/fields/formula');
  const domain = name => {
    const match = interval.exec(bind(name));
    const range = match?.slice(1).map(Number);
    requireAt(range?.every(n => Math.abs(n) <= 1e9) && range[1]-range[0] >= 1e-6,`/fields/${name}`,
      'The checked domain must be a finite increasing [min, max] interval within ±1e9 and at least 0.000001 wide.');
    return range;
  };
  const xDomain = domain('xDomain'), yDomain = domain('yDomain');
  const labels = ['xLabel','yLabel','zLabel'].map(bind);
  const count = fields.samples ?? 17;
  const {grid} = propagate(sampleGrid(expression.program,{xDomain,yDomain,xCount:count,yCount:count}),'/fields/formula');
  const finite = grid.values.flat().filter(n => n !== null);
  requireAt(grid.values.slice(1).some((row,j) => row.slice(1).some((v,i) => [v,row[i],grid.values[j][i],grid.values[j][i+1]].every(n => n !== null))),
    '/fields/formula','No complete mesh cell in the supplied domain.',{repair:'Use a checked domain with a defined patch, or a denser sampling grid.'});
  const low = Math.min(...finite), high = Math.max(...finite);
  requireAt(Math.max(Math.abs(low),Math.abs(high)) <= 1e12,'/fields/formula','Sampled heights exceed the supported plotting range (±1e12).');
  // Treat a numerically flat surface as flat in the view, not in the source table.
  const flat = high-low < Math.max(1e-10,Math.abs(high)*1e-12);
  const extent = flat ? [low,low] : [low,high];
  const axes = [niceAxis(...xDomain,true),niceAxis(...yDomain,true),niceAxis(...extent)];
  const levels = flat ? [] : niceAxis(low,high,true).ticks.filter(n => n > low && n < high);
  const hole = finite.length < count*count;
  const alt = [paragraph(`z = ${formula}. x: ${labels[0]}, [${xDomain.join(', ')}]. y: ${labels[1]}, [${yDomain.join(', ')}]. z: ${labels[2]}.`),
    paragraph(`Sampled minimum ${exact(low)}; sampled maximum ${exact(high)}. ${levels.length ? `Contour floor levels: ${levels.map(exact).join(', ')}.` : 'No contour levels.'} Height runs from light (low) to dark (high). Thin lines on the surface trace equal heights. Values are sampled; lines and facets interpolate between samples.${hole ? ' Undefined samples are marked “Undefined”; cells touching them are left open.' : ''}`),
    paragraph(`In each row, heights are listed at these x positions, in order: ${grid.xs.map(exact).join(', ')}.`),
    table(['y','Sampled heights, in x order'],grid.ys.map((y,j) => [exact(y),grid.values[j].map(v => v === null ? 'Undefined' : exact(v)).join(', ')]))];
  const domains = { xDomain, yDomain };
  if (fields.transects) {
    const contour = compileContour(fallback(fields, { domains, levels, low }), ctx);
    requireAt([contour.spec.x.label, contour.spec.y.label, contour.spec.z.label].every((label, i) => label === labels[i]),
      '/fields/transects', 'Use transects that name the same axes as the surface.');
  }
  return {spec:{formula,labels,grid,axes,levels,low,high,flat,domains},alt,diagnostics:hole ? [{code:'surface-gap',path:'/fields/formula',severity:'info',message:'Some samples are undefined; the mesh leaves holes around them.',repair:'Use a narrower checked domain if a continuous patch is required.'}] : []};
}

export function fallback({ formula, yLabel, transects }, { domains, levels, low }) {
  return transects ? { formula, yAxis: yLabel, datasets: transects, ...domains, levels: levels.length ? levels : [low] } : null;
}

export function render({formula,labels,grid,axes,levels,low,high,flat},ctx) {
  const scene = makeScene(-1.01,.58), box = [3.6,3,1.95];
  const floor = addAxes(scene,axes,box,{floorOffset:.32});
  scene.probes=[];
  const p = (x,y,z) => [x,y,z].map((v,i) => normalize(v,axes[i],box[i]));
  function normalAt(i,j) {
    const z = grid.values[j][i];
    const a = Math.max(0,i-1), b = Math.min(grid.xs.length-1,i+1), c = Math.max(0,j-1), d = Math.min(grid.ys.length-1,j+1);
    const dx = (grid.values[j][b] ?? z) - (grid.values[j][a] ?? z);
    const dy = (grid.values[d][i] ?? z) - (grid.values[c][i] ?? z);
    const stretch = box[2]/(axes[2].domain[1]-axes[2].domain[0]);
    const span = (i,low,high) => (high-low)*box[i]/(axes[i].domain[1]-axes[i].domain[0]);
    const n = [-dx*stretch/span(0,grid.xs[a],grid.xs[b]),-dy*stretch/span(1,grid.ys[c],grid.ys[d]),1];
    return n.map(v => v/Math.hypot(...n));
  }
  const isoLevels = flat ? [] : Array.from({length:9},(_,i) => low+(high-low)*(i+1)/10);
  const stations=a=>[...new Set(Array.from({length:7},(_,i)=>Math.round(i*(a.length-1)/6)))];
  for (const i of stations(grid.xs)) for (const j of stations(grid.ys)) {
    const coords=[grid.xs[i],grid.ys[j],grid.values[j][i]];
    if (coords[2]!==null) {
      const readable=coords.map(v=>displayNumber(+v.toPrecision(3)));
      scene.probes.push({p:p(...coords),name:`Surface at (${readable[0]}, ${readable[1]})`,rows:[[labels[2],readable[2]]]});
    }
  }
  for (let j=1; j<grid.ys.length; j++) for (let i=1; i<grid.xs.length; i++) {
    const sites = [[i-1,j-1],[i,j-1],[i,j],[i-1,j]];
    const samples = sites.map(([a,b]) => [grid.xs[a],grid.ys[b],grid.values[b][a]]);
    if (samples.some(v => v[2] === null)) continue;
    const verts = samples.map(v => p(...v));
    for (const indices of [[0,1,2],[0,2,3]]) {
      const vertices = indices.map(k => verts[k]);
      const levels = indices.map(k => flat ? .5 : (samples[k][2]-low)/(high-low));
      scene.faces.push({ vertices, triangles:[vertices], group:-1, normals:indices.map(k => normalAt(...sites[k])), levels,
        level: levels.reduce((a,b) => a+b,0)/3 });
      for (const level of isoLevels) {
        const zs = indices.map(k => samples[k][2]);
        const crossings = vertices.flatMap((a,m) => {
          const k=(m+1)%3, b=vertices[k];
          if ((zs[m]<level) === (zs[k]<level)) return [];
          const t=(level-zs[m])/(zs[k]-zs[m]);
          return [a.map((v,n) => v+(b[n]-v)*t)];
        });
        if (crossings.length === 2) scene.lines.push({vertices:crossings,type:'isoline'});
      }
    }
  }
  if (levels.length) for (const {level,segments} of marchingSquares(grid,levels).contours) {
    const paths = segments.map(seg => seg.map(([x,y]) => [normalize(x,axes[0],box[0]),normalize(y,axes[1],box[1]),floor]));
    for (const vertices of paths) scene.lines.push({vertices,type:'contour'});

  }
  const accessory = `<p class="sp-formula">${mathExpression(compileExpression(formula,{variables:['x','y']}).program,'z')}</p>`;
  const steps = Array.from({length:25},(_,i) => {
    const f=i/24, rect = (fill,opacity=1) => `<rect x="${i*4}" width="4" height="8" fill="var(--va-blue-${fill})" opacity="${opacity.toFixed(3)}"/>`;
    return rect('tint')+rect('mark',Math.min(1,.42+f*1.18))+rect('ink',Math.max(0,2*f-1)*.80);
  }).join('');
  const legend = axisKey(labels) + (flat ? `<p>Sampled height · ${displayNumber(low)}</p>` : `<div class="sp-height"><span>${escape(labels[2])} scale</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">${steps}</svg><div class="sp-height-ticks">${[low,...levels.filter(z => (z-low)/(high-low)>.20 && (high-z)/(high-low)>.20),high].map(z => `<span style="left:${100*(z-low)/(high-low)}%">${displayNumber(+z.toPrecision(3))}</span>`).join('')}</div></div>`);
  return spatialFigure(scene,{...ctx,hue:ctx.tokens.hues[0]},{title:'Surface above its contour floor',accessory,legend});
}

function example(level,caption,prompt,formula,xDomain,yDomain,labels,samples,rows) {
  const claims = {formula,'x-domain':xDomain,'y-domain':yDomain,'x-measure':labels[0],'y-measure':labels[1],'z-measure':labels[2]};
  const datasets = rows.map(([y, ...zs], i) => {
    const id = `transect-${i}`;
    claims[id] = String(y);
    return { id, claim: id, kind: 'numeric', x: { label: labels[0], unit: '1' }, y: { label: labels[2], unit: '1' },
      rows: zs.map((y, j) => ({ x: j - 1, y })) };
  });
  const fields = {formula:'formula',xDomain:'x-domain',yDomain:'y-domain',xLabel:'x-measure',yLabel:'y-measure',zLabel:'z-measure',samples,
    transects: datasets.map(d => d.id)};
  const passage = `The model uses z = ${formula}. x is ${labels[0]} in ${xDomain}; y is ${labels[1]} in ${yDomain}; z is ${labels[2]}. ` +
    `At x = −1, 0 and 1, the reference transects give: ${rows.map(([y, ...zs]) => `y = ${y}: ${zs.join(', ')}`).join('; ')}.`;
  return specimen(id,level,{caption,prompt,need:'spatial',passage,claims,fields,datasets,keep:{claims:Object.keys(claims)}});
}
export const examples = [
  example('introductory','A bowl has a low point in every direction away from its centre',
    'Secondary-school mathematics. Show how the height increases away from the origin. Use the contour floor to connect the landscape to nested rings.',
    'x^2 + y^2','[-2, 2]','[-2, 2]',['Horizontal position','Depth position','Height'],17,[[-1,2,1,2],[0,1,0,1],[1,2,1,2]]),
  example('advanced','A transition state is a saddle on the energy surface',
    'University physical chemistry. In a local model of a transition state, contrast descending motion on the reaction coordinate with rising energy on the transverse mode. This is a qualitative potential-energy model, not molecular data.',
    '2*y^2 - x^2 + 0.15*x^4','[-3, 3]','[-2, 2]',['Reaction coordinate','Transverse mode','Relative energy (a.u.)'],27,[[-1,1.15,2,1.15],[0,-.85,0,-.85],[1,1.15,2,1.15]]),
];
