export { mount } from '../../lib/inspect.mjs';
import { object, paragraph } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { distributionStyles, strips } from '../../lib/quantity/distributions.mjs';
import { namedRelation, railChip, relationChip, relationPath, ring, segmentDistance, selectedOperands } from '../../lib/relation-drawing.mjs';
import { dot, dotGlyph, line, reading, record } from '../../lib/quantity/chart.mjs';

export const id = 'dot-strip';
export const schema = object({ datasets: seriesIds(1) });
export { fallback };
const guide = 'One dot per observation at its exact horizontal position; stacked dots separate nearby readings. The short tick below each row marks the median.';
export function compile({ datasets }, ctx) {
  const series = unaligned(bindSeries(datasets, ctx));
  return result({ series }, [paragraph(guide), ...series.flatMap(individualAlt)]);
}
export const styles = distributionStyles(id);
export const render = ({ series, relationMarks }, { hue }) => strips(series, hue, (s, x, h, i, left, right) => {
  const local=(relationMarks??[]).filter(r=>r.type!=='reference'&&selectedOperands(r).every(p=>p.series===i));
  const sorted=s.rows.slice().sort((a,b)=>a.value-b.value), pitch=local.length?15:12, levels=[];
  const positions=sorted.map(row=>{
    const px=x(row.value);
    let level=levels.findIndex(last=>px-last>=pitch);
    if (level<0) level=levels.length;
    levels[level]=px;
    return {row,px,level};
  });
  const med=x((sorted[(sorted.length-1)>>1].value+sorted[sorted.length>>1].value)/2);
  const width=right+23;
  const labels=local.map(r=>r.type==='difference' && r.a.seriesName && r.a.seriesName===r.b?.seriesName ?
    `${r.a.seriesName} · ${r.a.name} → ${r.b.name} · ${r.short}` : namedRelation(r));
  const cap=Math.min(width-6,310);
  const heights=local.map((r,i)=>relationChip(r,labels[i],0,0,width-4,'',cap).height+8);
  const brackets=base=>local.map((r,j)=>{
    const targets=selectedOperands(r).map(p=>positions.find(o=>o.row===s.rows[p.row-1]));
    const a=targets[0], b=targets.at(-1), y=base-levels.length*pitch-12-heights.slice(0,j).reduce((s,h)=>s+h,0);
    const yOf=p=>base-8-p.level*pitch;
    const clear=(p,[sx,sy],[ex,ey])=>positions.every(o=>o===p || (()=>{
      const dx=ex-sx,dy=ey-sy, t=Math.max(0,Math.min(1,((o.px-sx)*dx+(yOf(o)-sy)*dy)/(dx*dx+dy*dy||1)));
      return Math.hypot(o.px-sx-t*dx,yOf(o)-sy-t*dy)>6;
    })());
    const stem=p=>[0,-9,9,-16,16,-22,22].map(d=>[[p.px,yOf(p)],[p.px+d,yOf(p)-7],[p.px+d,y]])
      .find(ps=>ps.slice(1).every((q,i)=>clear(p,ps[i],q)));
    const first=stem(a), last=stem(b);
    const crowded=positions.some(o=>!targets.includes(o) && o.px>=Math.min(a.px,b.px)-4 && o.px<=Math.max(a.px,b.px)+4);
    const bracket=first && last && !crowded;
    const rings=[...new Set([a,b])].map(p=>ring([p.px,yOf(p)],7));
    const chipY=y-heights[j], chipBottom=y-8;
    const tips=rings.flat().filter(t=>positions.every(o=>segmentDistance([o.px,yOf(o)],t,[t[0],chipBottom])>6));
    const anchor=bracket?[(first[2][0]+last[2][0])/2,y]:tips.sort((p,q)=>p[1]-q[1])[0];
    const marks=bracket ? relationPath(r,a===b?[...first,[first[2][0]+12,y]]:[...first,...last.slice().reverse()]) : rings.map(ps=>relationPath(r,ps)).join('');
    return marks+(anchor?railChip(r,labels[j],anchor[0],chipY,width,anchor,cap):relationChip(r,labels[j],(a.px+b.px)/2,chipY,width-4,'',cap)).html;
  }).join('');
  return {height:levels.length*pitch+24+(local.length?12+heights.reduce((a,b)=>a+b,0):0),render:base=>
    line(med,base+1,med,base+9,'q-median','data-va-inspect-obstacle=""')+positions.map(({row,px,level})=>{
      const py=base-8-level*pitch;
      return record(dot(px,py,i,.94),px,py,i,s.title,h,[reading(s.x,row.label),reading(s.y,row.value),...(row.name ? [['Observation',row.name]] : [])],{order:i*2_000_001+row.value,glyph:dotGlyph(i)});
    }).join('')+brackets(base)};
}, { dots:true, relations:relationMarks?.filter(r=>r.type==='reference' || selectedOperands(r).some(p=>p.series!==r.series)) });
export const examples = [
  dataExample(id, 'introductory', { caption: 'How many siblings?', prompt: 'Show every response, including repeated counts at the same position.', category: 'Pupil', labels: ['Ali', 'Jae', 'Lea', 'Mia', 'Oli', 'Zoe'],
    unit: 'siblings', measure: 'Siblings', series: [['survey', 'Class survey', [2, 1, 2, 0, 4, 2]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Reload latency with and without caching', prompt: 'Compare clustering and repeated times without hiding the relatively slow cached run.', category: 'Run', x: Array.from({ length: 12 }, (_, i) => i + 1), xUnit: '1',
    unit: 'ms', measure: 'Latency', series: [['cold', 'Cold start', [410, 411, 500, 525, 350, 420, 450, 471, 500, 490, 445, 424]],
      ['warm', 'Cached', [80, 90, 90, 105, 82, 115, 100, 95, 380, 95, 102, 97]]], fields: { datasets: ['cold', 'warm'] } }),
];
