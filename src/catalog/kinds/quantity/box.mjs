export { mount } from '../../lib/inspect.mjs';
import { object, paragraph, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, round, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { line, rect, record, reading, text } from '../../lib/quantity/chart.mjs';
import { distributionStyles, strips } from '../../lib/quantity/distributions.mjs';

export const id = 'box';
export const schema = object({ datasets: seriesIds(1) });
export { fallback };
const headers = ['Minimum', 'Q1', 'Median', 'Q3', 'Maximum'];
const method = 'Whiskers reach the minimum and maximum. Quartiles are medians of the two halves, excluding the middle observation when the sample size is odd.';
const median = sorted => round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2, 7);
export function compile({ datasets }, ctx) {
  const series = unaligned(bindSeries(datasets, ctx)).map(s => {
    const ordered = s.rows.map(r => r.value).sort((a, b) => a - b);
    const half = Math.floor(ordered.length / 2);
    return { ...s, five: [ordered[0], median(ordered.slice(0, half)), median(ordered), median(ordered.slice(-half)), ordered.at(-1)] };
  });
  return result({ series }, [paragraph(method), table(['Group', ...headers], series.map(s => [s.title, ...s.five.map(v => formatValue(v, s.y.unit))])), ...series.flatMap(individualAlt)]);
}
export const styles = distributionStyles(id);
export const render = ({ series }, { hue }) => strips(series,hue,(s,x,h,i,left,right)=>{
  const [lo,q1,middle,q3,hi]=s.five.map(x);
  return {height:i===0 ? 80 : 60,render:mid=>{
    const ticks=s.five.map((v,j)=>{
      const xx=x(v), yy=mid, height=j>0 && j<4 ? 14 : 8;
      const positions=[lo,q1,middle,q3,hi];
      const a = j ? (positions[j-1]+xx)/2 : xx-8;
      const b = j<4 ? (xx+positions[j+1])/2 : xx+8;
      return record(line(xx,yy-height,xx,yy+height,j===2?'q-median':'q-whisker'),xx,yy,i,s.title,h,
        [['Statistic',headers[j]],reading(s.y,v)],{hit:[Math.max(a,xx-3),yy-5,Math.min(b,xx+3)+.0001,yy+5],order:i*8+j,glyph:'whisker',spotlight:true,hitRank:6});
    }).join('');
    const anatomy=i===0 ? text(Math.max(left+29,Math.min(middle,right-28)),mid-33,'Median','middle','q-strong','data-va-axis-label=""') +
      line(middle,mid-27,middle,mid-15,'q-drop')+text(Math.max(left+42,Math.min((q1+q3)/2,right-41)),mid+33,'Middle half','middle','q-strong','data-va-axis-label=""') : '';
    const range = (a,b,j,label) => a === b ? '' : record(line(a,mid,b,mid,'q-whisker'),(a+b)/2,mid,i,`${s.title} · ${label}`,h,
      [['From',s.five[j],s.y.unit],['To',s.five[j+1],s.y.unit]],{hit:[a,mid-4,b,mid+4],order:i*8+5+j,glyph:'whisker',geometry:'stroke'});
    const box=q1===q3 ? '' : record(rect(q1,mid-14,q3-q1,28,'q-outline'),(q1+q3)/2,mid-7,i,`${s.title} · Middle half`,h,
      [['Q1',s.five[1],s.y.unit],['Q3',s.five[3],s.y.unit]],{hit:[q1,mid-14,q3,mid+14],order:i*8+7,glyph:'box'});
    return range(lo,q1,0,'Lower whisker')+range(q3,hi,3,'Upper whisker')+box+ticks+anatomy;
  }};
});
export const examples = [
  dataExample(id, 'introductory', { caption: 'How spread out are the quiz scores?', prompt: 'Show the middle half and the full span of scores.', category: 'Student', labels: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    unit: 'points', measure: 'Quiz score', series: [['quiz', 'Quiz scores', [9, 11, 12, 12, 15, 16, 20]]], fields: { datasets: ['quiz'] } }),
  dataExample(id, 'advanced', { caption: 'Recovery time across three habitat treatments', prompt: 'Compare central recovery time and dispersion. Identify the treatment with the longest upper whisker.',
    category: 'Plot', x: Array.from({ length: 11 }, (_, i) => i + 1), xUnit: '1', unit: 'days', measure: 'Recovery time',
    series: [['seed', 'Reseeded', [15, 19, 21, 22, 24, 26, 27, 28, 30, 34, 41]], ['mulch', 'Mulched', [12, 15, 17, 19, 20, 22, 24, 25, 27, 28, 32]],
      ['control', 'Untreated', [19, 22, 22, 25, 26, 28, 33, 35, 37, 42, 62]]], fields: { datasets: ['seed', 'mulch', 'control'] } }),
];
