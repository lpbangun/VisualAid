export { mount } from '../../lib/inspect.mjs';
import { object, paragraph } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { distributionStyles, strips } from '../../lib/quantity/distributions.mjs';
import { dot, line, reading, record } from '../../lib/quantity/chart.mjs';

export const id = 'dot-strip';
export const schema = object({ datasets: seriesIds(1) });
export { fallback };
const guide = 'One dot per observation. Nearby dots stack without shifting their horizontal positions.';
export function compile({ datasets }, ctx) {
  const series = unaligned(bindSeries(datasets, ctx));
  return result({ series }, [paragraph(guide), ...series.flatMap(individualAlt)]);
}
export const styles = distributionStyles(id);
export const render = ({ series }, { hue }) => strips(series, hue, (s, x, h, i) => {
  const levels = [], pitch = 16;
  const dots = s.rows.slice().sort((a,b)=>a.value-b.value).map(row=>{
    const px=x(row.value);
    let level=levels.findIndex(prev=>px-prev>=pitch);
    if (level<0) level=levels.length;
    levels[level]=px;
    return {px,level,row};
  });
  return {height:levels.length*pitch+28,render:mid=>dots.map(({px,level,row})=>{
    const py=mid+(level-(levels.length-1)/2)*pitch;
    return line(px,py+5,px,mid+levels.length*pitch/2+6,'q-drop') +
      record(dot(px,py,i),px,py,i,s.title,h,[reading(s.x,row.label),reading(s.y,row.value),...(row.name ? [['Observation',row.name]] : [])]);
  }).join('')};
});
export const examples = [
  dataExample(id, 'introductory', { caption: 'How many siblings?', prompt: 'Show every response, including repeated counts at the same position.', category: 'Pupil', labels: ['Ali', 'Jae', 'Lea', 'Mia', 'Oli', 'Zoe'],
    unit: 'siblings', measure: 'Sibling count', series: [['survey', 'Class survey', [2, 1, 2, 0, 4, 2]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Reload latency with and without caching', prompt: 'Compare clustering and repeated times without hiding the relatively slow cached run.', category: 'Run', x: Array.from({ length: 12 }, (_, i) => i + 1), xUnit: '1',
    unit: 'ms', measure: 'Latency', series: [['cold', 'Cold start', [410, 411, 500, 525, 350, 420, 450, 471, 500, 490, 445, 424]],
      ['warm', 'Cached', [80, 90, 90, 105, 82, 115, 100, 95, 380, 95, 102, 97]]], fields: { datasets: ['cold', 'warm'] } }),
];
