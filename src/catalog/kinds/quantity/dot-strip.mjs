export { mount } from '../../lib/inspect.mjs';
import { object, paragraph } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { distributionStyles, strips } from '../../lib/quantity/distributions.mjs';
import { relationPath, selectedOperands } from '../../lib/relation-drawing.mjs';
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
export const render = ({ series, relationMarks }, { hue }) => strips(series, hue, (s, x, h, i) => {
  const sorted=s.rows.slice().sort((a,b)=>a.value-b.value), pitch=12, levels=[];
  const positions=sorted.map(row=>{
    const px=x(row.value);
    let level=levels.findIndex(last=>px-last>=pitch);
    if (level<0) level=levels.length;
    levels[level]=px;
    return {row,px,level};
  });
  const med=x((sorted[(sorted.length-1)>>1].value+sorted[sorted.length>>1].value)/2);
  const local=(relationMarks??[]).filter(r=>r.type!=='reference'&&selectedOperands(r).every(p=>p.series===i));
  const brackets=base=>local.map((r,j)=>{
    const targets=selectedOperands(r).map(p=>positions.find(o=>o.row===s.rows[p.row-1]));
    const a=targets[0], b=targets.at(-1), y=base-8-Math.max(a.level,b.level)*pitch-13-j*6;
    const yOf=p=>base-8-p.level*pitch;
    const side=a.px<=b.px?1:-1;
    const ps=a===b?[[a.px,yOf(a)],[a.px+9,y],[a.px+14,y]]:
      [[a.px,yOf(a)],[a.px-side*9,yOf(a)-6],[a.px-side*9,y],[b.px+side*9,y],[b.px+side*9,yOf(b)-6],[b.px,yOf(b)]];
    return relationPath(r,ps);
  }).join('');
  return {height:levels.length*pitch+24+(local.length?16+6*local.length:0),render:base=>
    line(med,base+1,med,base+9,'q-median','data-va-inspect-obstacle=""')+positions.map(({row,px,level})=>{
      const py=base-8-level*pitch;
      return record(dot(px,py,i,.94),px,py,i,s.title,h,[reading(s.x,row.label),reading(s.y,row.value),...(row.name ? [['Observation',row.name]] : [])],{order:i*2_000_001+row.value,glyph:dotGlyph(i)});
    }).join('')+brackets(base)};
}, { dots: true, relations:relationMarks, attached: r=>selectedOperands(r).every(p=>p.series===r.series) });
export const examples = [
  dataExample(id, 'introductory', { caption: 'How many siblings?', prompt: 'Show every response, including repeated counts at the same position.', category: 'Pupil', labels: ['Ali', 'Jae', 'Lea', 'Mia', 'Oli', 'Zoe'],
    unit: 'siblings', measure: 'Siblings', series: [['survey', 'Class survey', [2, 1, 2, 0, 4, 2]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Reload latency with and without caching', prompt: 'Compare clustering and repeated times without hiding the relatively slow cached run.', category: 'Run', x: Array.from({ length: 12 }, (_, i) => i + 1), xUnit: '1',
    unit: 'ms', measure: 'Latency', series: [['cold', 'Cold start', [410, 411, 500, 525, 350, 420, 450, 471, 500, 490, 445, 424]],
      ['warm', 'Cached', [80, 90, 90, 105, 82, 115, 100, 95, 380, 95, 102, 97]]], fields: { datasets: ['cold', 'warm'] } }),
];
