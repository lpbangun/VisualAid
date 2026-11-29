import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName } from '../../drawing.mjs';
import { compileExpression, evaluateExpression, sampleParametric } from '../../expr/index.mjs';
import { axesAlt, closeTo, componentPair, domainField, orderedDomain, pairedPlane, pointsAlt } from '../../lib/space/data.mjs';
import { curveBudget, directionOn, formula, gapAlt, packSegments, samplesAlt, take } from '../../lib/space/curves.mjs';
import { mathExpression } from '../../lib/space/math.mjs';
import { adaptiveTrace } from '../../lib/space/adaptive.mjs';
import { padded } from '../../lib/space/figure.mjs';
import { chart, coord, curveRecord, d, info, keyList, num, partsFigure, partsStyles, point, vector, badgeText, placeLabels, boxAt } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'parametric-curve';
export const schema = object({
  datasets: { ...componentPair, description: 'Two categorical coordinate datasets for evenly spaced parameter checkpoints in first-dataset row order.' },
  xFormula: identifier, yFormula: identifier, domain: domainField,
});
export const styles = partsStyles(id);
// XY stations only. Never infer a connecting segment from checkpoint order.
export const fallback = ({ datasets }) => ({ datasets });

export function compile({ datasets, xFormula, yFormula, domain }, ctx) {
  const data = pairedPlane(datasets, ctx);
  orderedDomain(domain, '/fields/domain');
  const u = formula(ctx, xFormula, '/fields/xFormula', ['t']), v = formula(ctx, yFormula, '/fields/yFormula', ['t']);
  const sample = take(sampleParametric(u.program, v.program, { domain, ...curveBudget }), '/fields/domain');
  const checkpoints = data.points.map((p, i) => {
    const t = domain[0] + (domain[1] - domain[0]) * i / (data.points.length - 1);
    const x = evaluateExpression(u.program, { variables: { t } }), y = evaluateExpression(v.program, { variables: { t } });
    requireAt(x.ok && y.ok && closeTo(x.value, p.x) && closeTo(y.value, p.y), `/fields/datasets`, `Checkpoint ${i + 1} must match both formulas at t=${t} (within dataset precision).`);
    return { t, x: x.value, y: y.value };
  });
  const times = checkpoints.map(p => p.t);
  const segments = packSegments(sample.segments), breaks = sample.breaks;
  return { spec: { ...data, times, checkpoints, domain, segments, breaks, formulas: [u.text, v.text] }, alt: [axesAlt(data.x, data.y),
    paragraph(`x(t) = ${u.text}; y(t) = ${v.text}. Parameter t increases from ${domain[0]} to ${domain[1]}. Arrows show direction, not speed.`),
    pointsAlt(data), table(['Checkpoint', 't'], data.points.map((p, i) => [p.label, String(times[i])])),
    ...gapAlt(breaks, 't'), ...samplesAlt(segments, [axisName(data.x), axisName(data.y), 't']),
  ], diagnostics: [] };
}

export function render({ x, y, points, checkpoints, domain, segments, formulas }) {
  const programs = formulas.map(s => compileExpression(s, { variables: ['t'] }).program);
  const pairs = segments.flat(3);
  const safe = v => Math.max(-1e12, Math.min(1e12, v));
  const bounds = c => padded([...pairs.map(p => safe(p[c])), ...points.map(p => c === 0 ? p.x : p.y)], .12);
  return partsFigure(w => {
    const p=chart(w,bounds(0),bounds(1),{equal:x.unit===y.unit,xTitle:axisName(x),yTitle:axisName(y),grid:false});
    const parts=adaptiveTrace(programs,'t',domain,p.pos,{knots:checkpoints.map(o=>o.t)});
    const trace=parts.map(part=>part.map(([x,y,t])=>[...p.pos(x,y),t,x,y]));
    const path=curveRecord(100,'blue','Curve',[['t'],[x.label,x.unit],[y.label,y.unit]],trace);
    const directions=directionOn(packSegments(parts.map(s=>s.map(([x,y,t])=>({x,y,t})))),p.pos);
    const arrows=directions.map(([a,b])=>vector(a,b,'blue','none',7)).join('');
    const entries=[];
    for (const [i,o] of checkpoints.entries()) {
      const xy=p.pos(o.x,o.y), found=entries.find(e=>Math.hypot(e.xy[0]-xy[0],e.xy[1]-xy[1])<.1);
      const station={t:o.t,label:points[i].label,note:points[i].note};
      if (found) found.stations.push(station);
      else entries.push({xy,value:coord(o.x,o.y),stations:[station],key:i});
    }
    const names=entries.map((e,i)=>({...e,name:String(i+1),cls:'pa-ordinal'}));
    const labels=placeLabels(w,p.h,names,{obstacles:[...entries.map(e=>boxAt(e.xy)),...trace.flat().map(a=>boxAt(a,3))],limits:[8,32,w-8,p.b-2]});
    const marks=entries.map(({xy,value,stations,key})=>d(point(...xy),key,xy,stations.map(s=>s.label).join(' / '),[['t',stations.map(s=>num(s.t)).join(' / ')],['Position',value],...info(stations.map(s=>s.note).filter(Boolean).join(' · '))])).join('');
    return {h:p.h,body:p.frame+path+arrows+marks+labels.body+labels.missed.map(e=>badgeText([e.xy[0],e.xy[1]-15],e.name,e.key)).join(''),keys:keyList(entries.map((e,i)=>({key:e.key,badge:i+1,name:e.stations.map(s=>s.label).join(' / ')})))};
  },{title:'Parametric path',before:`<div class="pa-formulas"><span>${mathExpression(programs[0],'x(t)')}</span><span>${mathExpression(programs[1],'y(t)')}</span></div>`});
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'Track a club handle as it turns', prompt: 'In a school design and technology class, trace the model handle tip and make the direction of travel clear.',
    passage: 'In centimetres, a turning radial handle traces x=3*cos(t), y=3*sin(t) for 0≤t≤3π/2. Mark the four successive quarter-turn stations.',
    claims: { u: '3*cos(t)', v: '3*sin(t)' }, names: [['Start', 'Initial position'], ['Top', 'Quarter turn'], ['Left', 'Half turn'], ['Bottom', 'Three quarter turns']],
    components: [['x', 'Horizontal', [3, 0, -3, 0]], ['y', 'Height', [0, 3, 0, -3]]], unit: 'cm', fields: { datasets: ['x', 'y'], xFormula: 'u', yFormula: 'v', domain: [0, Math.PI * 1.5] } }),
  spaceExample(id, 'advanced', { caption: 'Two oscillators write a figure eight', prompt: 'For an electronics lab, trace this oscilloscope XY signal and show which way it moves through each lobe.',
    passage: 'The horizontal voltage is 4*sin(t) and the vertical is 2*sin(2*t), as phase runs from 0 to 2π. Nine checkpoints are spaced by π/4. In volts: (0,0), (2.828427,2), (4,0), (2.828427,−2), (0,0), (−2.828427,2), (−4,0), (−2.828427,−2), (0,0).',
    names: [['Start', 'Initial phase'], ['R1', 'Right crest'], ['R2', 'Maximum horizontal voltage'], ['R3', 'Right trough'], ['Cross', 'Passes the origin again'], ['L1', 'Left crest'], ['L2', 'Minimum horizontal voltage'], ['L3', 'Left trough'], ['Return', 'Completion of the first period']],
    claims: { u: '4*sin(t)', v: '2*sin(2*t)' }, components: [['x', 'Channel X', [0, 2.828427, 4, 2.828427, 0, -2.828427, -4, -2.828427, 0]], ['y', 'Channel Y', [0, 2, 0, -2, 0, 2, 0, -2, 0]]], unit: 'V',
    fields: { datasets: ['x', 'y'], xFormula: 'u', yFormula: 'v', domain: [0, Math.PI * 2] } }),
];
