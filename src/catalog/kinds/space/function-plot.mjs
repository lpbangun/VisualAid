import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape } from '../../drawing.mjs';
import { compileExpression, evaluateExpression, sampleFunction } from '../../expr/index.mjs';
import { closeTo, domainField, inside, numeric, orderedDomain } from '../../lib/space/data.mjs';
import { curveBudget, formula, gapAlt, packSegments, samplesAlt, take, verifyTrace } from '../../lib/space/curves.mjs';
import { mathExpression } from '../../lib/space/math.mjs';
import { adaptiveTrace } from '../../lib/space/adaptive.mjs';
import { padded } from '../../lib/space/figure.mjs';
import { relationLayers, secantCorner } from '../../lib/relation-drawing.mjs';
import { chart, clipTrace, colors, curveRecord, keyList, labelledPoints, lineSample, obstaclesOn, partsFigure, partsStyles } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'function-plot';
export const schema = object({
  dataset: { ...identifier, description: 'Numeric checkpoints for the first curve, with axis names and units. Used also by the line fallback.' },
  curves: list(object({ formula: { ...identifier, description: 'Claim containing a closed expression in x, with no equation prefix.' }, name: identifier }), 1, 4),
  domain: domainField, yDomain: domainField,
}, ['dataset', 'curves', 'domain']);
export const styles = partsStyles(id) + `
[data-va-kind="function-plot"] .pa-formulas > span { flex-wrap:wrap; min-inline-size:0; max-inline-size:100%; }
[data-va-kind="function-plot"] .pa-formula-name { display:inline-flex; align-items:center; gap:8px; min-inline-size:0; }
[data-va-kind="function-plot"] .pa-formula-name bdi { overflow-wrap:anywhere; }
[data-va-kind="function-plot"] .pa-formulas math { max-inline-size:100%; overflow-x:auto; }
`;
export const fallback = ({ dataset }, spec) => spec.safeLine ? { dataset } : null;

function features(keyPoints) {
  const { extrema, intercepts, tolerance } = keyPoints;
  const marks = [];
  const add = (p, what) => {
    const existing = marks.find(m => Math.abs(m.x - p.x) <= tolerance.position && Math.abs(m.y - p.y) <= tolerance.value);
    if (existing) existing.roles.push(what);
    else marks.push({ x: p.x, y: p.y, roles: [what] });
  };
  for (const p of intercepts.x) add(p, 'Root');
  if (intercepts.y) add(intercepts.y, 'y-intercept');
  for (const p of extrema) add(p, p.type === 'minimum' ? 'Min' : 'Max');
  return marks;
}

export function compile({ dataset, curves, domain, yDomain }, ctx) {
  const data = numeric(dataset, ctx, '/fields/dataset');
  orderedDomain(domain, '/fields/domain');
  if (yDomain) orderedDomain(yDomain, '/fields/yDomain');
  const alt = [], diagnostics = [];
  // A JSON number cannot preserve trailing zeros. Use the finest observed
  // precision across all the checkpoints, including exponent notation.
  const decimals = value => {
    const [mantissa, exponent = '0'] = String(value).split('e');
    return Math.max(0, (mantissa.split('.')[1]?.length ?? 0) - Number(exponent));
  };
  const digits = Math.max(...data.rows.map(({y}) => decimals(y)));
  const rounding = digits ? 0.5 * 10 ** -digits : 0;
  let safeLine = false;
  const plots = curves.map((curve, i) => {
    const at = `/fields/curves/${i}`, label = ctx.claim(curve.name, `${at}/name`);
    const { text, program } = formula(ctx, curve.formula, `${at}/formula`, ['x']);
    const sample = take(sampleFunction(program, { domain, ...curveBudget }), '/fields/domain');
    if (i === 0) {
      let endpointsEqual = true;
      for (const row of data.rows) {
        requireAt(inside(row.x, domain), '/fields/dataset', 'Checkpoints must lie within the sampled domain.');
        const r = evaluateExpression(program, { variables: { x: row.x } });
        requireAt(r.ok && (closeTo(r.value, row.y) || Math.abs(r.value - row.y) <= rounding + 1e-12), '/fields/dataset', 'Checkpoints must match the first formula at their x values (within dataset precision).');
        if (yDomain) endpointsEqual &&= inside(row.y, yDomain);
      }
      safeLine = endpointsEqual && verifyTrace(data.rows, sample);
    }
    const segments = packSegments(sample.segments), marks = features(sample.keyPoints), breaks = sample.breaks;
    alt.push(paragraph(`${label}: ${text}`));
    if (marks.length) alt.push(table(['Numerical candidate', axisName(data.x), axisName(data.y)], marks.map(m => [m.roles.join(' / '), String(m.x), String(m.y)])));
    alt.push(...gapAlt(breaks, 'x'), ...samplesAlt(segments, [axisName(data.x), axisName(data.y)]));
    if (sample.keyPoints.limited) diagnostics.push({ code: 'feature-limit', path: at, severity: 'info', message: 'The sampler reached its feature search limit.', repair: 'Use a narrower domain to inspect more candidates.' });
    return { label, text, marks, breaks, segments };
  });
  requireAt(new Set(plots.map(p => p.label)).size === plots.length, '/fields/curves', 'Choose distinct source-bound series names.');
  const samples = plots.flatMap(p => p.segments.flat(3).map(pair => pair[1]));
  const ys = yDomain ?? padded(samples.length ? samples.map(v => Math.min(1e12, Math.max(-1e12, v))) : [-1, 1], .1);
  const omitted = plots.reduce((n, p) => n + p.marks.filter(m => !inside(m.y, ys)).length, 0);
  const clipped = samples.some(v => !inside(v, ys));
  return { spec: { x: data.x, y: data.y, domain, ys, plots, safeLine, omitted, clipped }, alt: [
    paragraph(`Plot window: ${axisName(data.x)} from ${domain.join(' to ')}; ${axisName(data.y)} from ${ys.join(' to ')}.${clipped ? ' Some samples lie outside this window.' : ''}`),
    ...alt, paragraph(data.title), table([axisName(data.x), axisName(data.y), 'Checkpoint'], data.rows.map(r => [String(r.x), String(r.y), r.object ? `${r.object.label} · ${r.object.description}` : '—'])),
  ], diagnostics };
}

export function render({ x, y, domain, ys, plots, clipped, relationMarks }) {
  const programs=plots.map(o=>compileExpression(o.text,{variables:['x']}).program);
  const dashes=['none','9 5','2 6','12 4 2 4'];
  const formulas=`<div class="pa-formulas">${plots.map((o,i)=>`<span data-va-inspect-key="${100+i}"><span class="pa-formula-name">${lineSample(colors[i],dashes[i])}<bdi>${escape(o.label)}</bdi></span>${mathExpression(programs[i],'y')}</span>`).join('')}</div>`;
  return partsFigure(w=>{
    const p=chart(w,domain,ys,{xTitle:axisName(x),yTitle:axisName(y)});
    const traces=plots.map((o,i)=>clipTrace(adaptiveTrace([programs[i]],'x',domain,p.pos,{knots:o.marks.map(m=>m.x),window:[ys]}).map(s=>s.map(([x,y])=>[...p.pos(x,y),x,y])),p));
    const paths=plots.map((o,i)=>curveRecord(100+i,colors[i],o.label,[[x.label,x.unit],[y.label,y.unit]],traces[i],dashes[i]));
    const features=[];
    for (const [i,plot] of plots.entries()) for (const m of plot.marks) {
      if (!inside(m.x,domain)||!inside(m.y,ys)) continue;
      const label=m.roles.includes('Min')?'Minimum':m.roles.includes('Max')?'Maximum':m.roles.length>1?'Intercepts':m.roles[0];
      const note=`${plot.label} · ${m.roles.join(' / ')}`;
      const xValue=Math.abs(m.x)<1e-8?0:m.x, yValue=m.roles.includes('Root')||Math.abs(m.y)<1e-8?0:m.y;
      const existing=features.find(o=>o.x===xValue&&o.y===yValue);
      if (existing) existing.note+=` · ${note}`;
      else features.push({...m,x:xValue,y:yValue,label,note,hue:colors[i]});
    }
    for (const r of relationMarks??[]) for (const operand of [r.a,r.b].filter(Boolean)) {
      if (!features.some(f=>Math.abs(operand.x-f.x)<1e-8 && Math.abs(operand.value-f.y)<1e-8)) {
        features.push({x:operand.x,y:operand.value,label:operand.name,hue:colors[operand.series]});
      }
    }
    const guides=(relationMarks??[]).flatMap(r=>{
      if (r.type!=='slope') return [];
      const a=p.pos(r.a.x,r.a.value), b=p.pos(r.b.x,r.b.value), corner=secantCorner(a,b);
      return [...obstaclesOn(a,b,3),...obstaclesOn(a,corner,3),...obstaclesOn(corner,b,3)];
    });
    const labels=labelledPoints(p,features,{pointNotes:false,hues:features.map(m=>m.hue),obstacles:[...guides,...traces.flat(2).map(([x,y])=>({left:x-3,right:x+3,top:y-3,bottom:y+3}))]});
    const obstacles=[...labels.boxes.map(b=>({x:b.left,y:b.top,width:b.right-b.left,height:b.bottom-b.top})),
      ...features.map(m=>{const [x,y]=p.pos(m.x,m.y);return {x:x-7,y:y-7,width:14,height:14};})];
    const rel=relationLayers(relationMarks,{left:p.l,right:p.r,top:p.t,bottom:p.b,pos:p.pos,width:w,reserveTop:p.b+30,form:'rings',obstacles,
      segments:relationMarks?.length ? traces.flatMap(o=>o.flatMap(path=>path.slice(1).map((q,i)=>[path[i],q]))) : []});
    return {h:p.h+rel.extraHeight,body:rel.under+p.frameWithoutX+p.xCaption(rel.extraHeight)+rel.over+paths.join('')+labels.body+rel.labels,keys:keyList(labels.keys)+rel.key+(clipped?'<p class="pa-key">Some curve values lie outside the window.</p>':'')};
  },{before:formulas,title:'Function curves and numerical features'});
}

const unitless = label => ({ label, unit: '1' });
export const examples = [
  spaceExample(id, 'introductory', { caption: 'Where the parabola turns and crosses', prompt: 'For a first algebra lesson on quadratics, distinguish zeros, the y-intercept and the turning point.',
    passage: 'On [−3, 3], the quadratic is x^2−4. The checked values at −3, −2, 0, 2 and 3 are 5, 0, −4, 0 and 5.',
    claims: { f: 'x^2 - 4', name: 'Quadratic' }, numeric: [['samples', 'Quadratic checkpoints', unitless('x'), unitless('f(x)'), [[-3, 5], [-2, 0], [0, -4], [2, 0], [3, 5]]]],
    fields: { dataset: 'samples', curves: [{ formula: 'f', name: 'name' }], domain: [-3, 3], yDomain: [-6, 6] } }),
  spaceExample(id, 'advanced', { caption: 'Two dose-response models in normalized units', prompt: 'For a university pharmacology exercise, contrast a saturating response with the linear approximation. Mark the intercept without suggesting a clinical prediction.',
    passage: 'These are toy models. For normalized dose x in [0, 4], the saturating response is x/(1+x) and the linear comparison is x/4. At x=0, 1, 2, 3, 4 the saturating checkpoints are 0, 0.5, 0.666667, 0.75, 0.8.',
    claims: { f: 'x / (1 + x)', linear: 'x / 4', name: 'Saturating', baseline: 'Linear comparison' },
    numeric: [['samples', 'Saturating checkpoints', unitless('Normalized dose'), unitless('Normalized response'), Array.from({ length: 16 }, (_,i) => i === 15 ? [4,.8] : [i/4, +(i/(4+i)).toFixed(6)])]],
    fields: { dataset: 'samples', curves: [{ formula: 'f', name: 'name' }, { formula: 'linear', name: 'baseline' }], domain: [0, 4], yDomain: [-.1, 1.12] } }),
];
