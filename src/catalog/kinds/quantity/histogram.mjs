export { mount } from '../../lib/inspect.mjs';
import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { hueById } from '../../tokens.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindOne, exactFallback as fallback, individualAlt, result, rowLabel } from '../../lib/quantity/data.mjs';
import { axisTitle, chartStyles, horizontalAxis, line, record, rect, responsive, svg, text, verticalAxis } from '../../lib/quantity/chart.mjs';

export const id = 'histogram';
export const schema = object({ dataset: identifier, bins: { type: 'integer', minimum: 2, maximum: 8, description: 'Number of equal-width bins over the source observations (dataset y values).' } }, ['dataset']);
export { fallback };
const policy = 'Bins include the left edge; only the last bin includes its right edge.';
const range = (b, last) => `[${b.from}, ${b.to}${last ? ']' : ')'}`;
export function compile({ dataset, bins = 5 }, ctx) {
  const d = bindOne(dataset, ctx);
  // v2 measurements have six decimal places. Compute assignments with integer
  // millionths so a decimal value on a boundary is not put in the wrong bin.
  const observations = d.rows.map(r => Math.round(r.y * 1e6));
  const low = Math.min(...observations), high = Math.max(...observations);
  const count = low === high ? 1 : bins;
  const rough = Math.max(1, (high - low) / count);
  const base = 10 ** Math.floor(Math.log10(rough));
  let span = Math.ceil(base * [1, 2, 2.5, 5, 10].find(step => step * base >= rough));
  let start = Math.floor(low / span) * span;
  while (start + count * span < high) {
    const next = span + 1;
    const magnitude = 10 ** Math.floor(Math.log10(next));
    span = Math.ceil(magnitude * [1, 2, 2.5, 5, 10].find(step => step * magnitude >= next));
    start = Math.floor(low / span) * span;
  }
  const buckets = Array.from({ length: count }, (_, i) => ({ from: (start + i * span) / 1e6, to: (start + (i + 1) * span) / 1e6, count: 0 }));
  observations.forEach(v => buckets[Math.min(count - 1, Math.floor((v - start) / span))].count++);
  return result({ name: d.title, measurement: d.y, buckets }, [paragraph(`${d.title} · ${axisName(d.y)}. ${policy}`),
    table(['Interval', 'Count'], buckets.map((b, i) => [range(b, i === count - 1), String(b.count)])),
    ...individualAlt({ ...d, rows: d.rows.map(r => ({ label: rowLabel(d, r), value: r.y, name: r.x !== undefined ? r.object?.label : undefined })) })]);
}
export const styles = chartStyles(id);
export function render({ name, measurement, buckets }) {
  const hue=hueById.blue, count={label:'Count'};
  return responsive((w,narrow)=>{
    const left=42,right=w-22,top=44,bottom=top+(narrow?183:219);
    const y=verticalAxis(buckets.map(b=>b.count),left,right,top,bottom,{integer:true,zero:true,divisions:4});
    const domain=[buckets[0].from,buckets.at(-1).to];
    const ticks=[...buckets.filter((_,i)=>!narrow || buckets.length<=5 || i%2===0).map(b=>b.from),domain[1]];
    const x=horizontalAxis(domain,left,right,top,bottom,{grid:false,domain,ticks});
    const marks=buckets.map((b,i)=>{
      const l=x.scale(b.from),r=x.scale(b.to),cy=y.scale(b.count),cx=(l+r)/2;
      const shape=b.count ? rect(l+.3,cy,r-l-.6,bottom-cy,'q-bar') : line(l+.3,bottom,r-.3,bottom,'q-base');
      return record(shape,cx,cy,0,name,hue,[['From',b.from,measurement.unit],[i===buckets.length-1?'Through':'Up to, not including',formatValue(b.to),measurement.unit],['Count',b.count]],{hit:[l,top-10,r,bottom+1],...(!b.count&&{spotlight:true})})+
        text(cx,cy-8,b.count,'middle','q-value');
    }).join('');
    return svg(w,bottom+54,`${name} · Count by ${axisName(measurement)}`,axisTitle(left,16,count)+y.markup+x.markup+marks+
      line(left,bottom,right,bottom,'q-base')+axisTitle((left+right)/2,bottom+46,measurement,'middle'),{axis:'x'});
  });
}
export const examples = [
  dataExample(id, 'introductory', { caption: 'How long were the class jumps?', prompt: 'Group the jump distances into intervals and find the most common interval.', category: 'Trial', x: [1, 2, 3, 4, 5, 6, 7, 8, 9], xUnit: '1',
    unit: 'cm', measure: 'Jump distance', series: [['jumps', 'Standing jumps', [95, 128, 105, 153, 124, 115, 120, 137, 109]]], fields: { dataset: 'jumps', bins: 4 } }),
  dataExample(id, 'advanced', { caption: 'Arrival delays on the airport shuttle', prompt: 'Keep empty intervals visible so the long right tail is not mistaken for a second peak.', category: 'Trip', x: Array.from({ length: 16 }, (_, i) => i + 1), xUnit: '1',
    unit: 'min', measure: 'Arrival delay', series: [['trips', 'Weekday shuttle', [-2, 0.5, 2, 4, 0, 1, 2.5, 3, 2, 7, 4, 3, 3.5, 17, 1, 2]]], fields: { dataset: 'trips', bins: 5 } }),
];
