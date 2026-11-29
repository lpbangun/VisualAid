export { mount } from '../../lib/inspect.mjs';
import { object, paragraph } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { distributionStyles, strips } from '../../lib/quantity/distributions.mjs';
import { dot, dotGlyph, line, reading, record } from '../../lib/quantity/chart.mjs';

export const id = 'dot-strip';
export const schema = object({ datasets: seriesIds(1) });
export { fallback };
const guide = 'One dot per observation. Close values share a column; exact readings are in the table. The short tick below each row marks the median.';
export function compile({ datasets }, ctx) {
  const series = unaligned(bindSeries(datasets, ctx));
  return result({ series }, [paragraph(guide), ...series.flatMap(individualAlt)]);
}
export const styles = distributionStyles(id);
export const render = ({ series }, { hue }) => strips(series, hue, (s, x, h, i) => {
  const sorted=s.rows.slice().sort((a,b)=>a.value-b.value), pitch=13, columns=[];
  for (const row of sorted) {
    const px=x(row.value), last=columns.at(-1);
    if (!last || px-last.start>=pitch) columns.push({start:px,rows:[row]});
    else last.rows.push(row);
  }
  // Anchor columns at their first sample (never make close columns overlap).
  const med=x((sorted[(sorted.length-1)>>1].value+sorted[sorted.length>>1].value)/2);
  return {height:Math.max(...columns.map(c=>c.rows.length))*pitch+21,render:base=>
    line(med,base+1,med,base+9,'q-median','data-va-inspect-obstacle=""')+columns.map(c=>c.rows.map((row,j)=>{
      const py=base-6-j*pitch;
      return record(dot(c.start,py,i,.86),c.start,py,i,s.title,h,[reading(s.x,row.label),reading(s.y,row.value),...(row.name ? [['Observation',row.name]] : [])],{order:i*2_000_001+row.value,glyph:dotGlyph(i)});
    }).join('')).join('')};
}, { dots: true });
export const examples = [
  dataExample(id, 'introductory', { caption: 'How many siblings?', prompt: 'Show every response, including repeated counts at the same position.', category: 'Pupil', labels: ['Ali', 'Jae', 'Lea', 'Mia', 'Oli', 'Zoe'],
    unit: 'siblings', measure: 'Siblings', series: [['survey', 'Class survey', [2, 1, 2, 0, 4, 2]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Reload latency with and without caching', prompt: 'Compare clustering and repeated times without hiding the relatively slow cached run.', category: 'Run', x: Array.from({ length: 12 }, (_, i) => i + 1), xUnit: '1',
    unit: 'ms', measure: 'Latency', series: [['cold', 'Cold start', [410, 411, 500, 525, 350, 420, 450, 471, 500, 490, 445, 424]],
      ['warm', 'Cached', [80, 90, 90, 105, 82, 115, 100, 95, 380, 95, 102, 97]]], fields: { datasets: ['cold', 'warm'] } }),
];
