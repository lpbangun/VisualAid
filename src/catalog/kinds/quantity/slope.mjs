export { mount } from '../../lib/inspect.mjs';
import { object, table } from '../../contracts.mjs';
import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, altOf, bindSeries, exactFallback as fallback, result, round, seriesIds, signed } from '../../lib/quantity/data.mjs';
import { axisTitle, dot, dotGlyph, hueGroup, line, reading, record, responsive, seriesKey, svg, text, verticalAxis, widthOf } from '../../lib/quantity/chart.mjs';

import { endLabels, xyStyles } from '../../lib/quantity/xy.mjs';

export const id = 'slope';
export const schema = object({ datasets: seriesIds(2, 2) });
export { fallback };
const changeUnit = unit => unit === '%' ? 'pp' : unit;
export function compile({ datasets }, ctx) {
  const spec = align(bindSeries(datasets, ctx), { kind: 'category' });
  const [measure, raw] = altOf(spec);
  const rows = spec.rows.map(r => ({ ...r, change: round(r.values[1] - r.values[0]) }));
  const trend = r => r.change === 0 ? 'No change' : r.change > 0 ? 'Rose' : 'Fell';
  return result({ ...spec, rows }, [measure, table([...raw.headers, 'Change', 'Direction'], raw.rows.map((r, i) => [...r, signed(rows[i].change, changeUnit(spec.y.unit)), trend(rows[i])]))]);
}
export const styles = xyStyles(id);
export function render({ x, y, rows, series }, { hue }) {
  const palette = seriesHues(hue.id,4);
  const hues = rows.map((_,i)=>palette[i%palette.length]);
  return responsive((w,narrow)=>{
    const left=narrow?44:57, top=44, bottom=top+Math.max(narrow ? (rows.length === 4 ? 281 : 204) : 254,rows.length*20);
    const label = r => `${r.label} · ${formatValue(r.values[1])}`;
    const reserve=Math.max(...rows.map(r=>widthOf(label(r))))+19;
    const direct=reserve < w*.44;
    const right=w-(direct?reserve:34), start=left+43;
    const values=rows.flatMap(r=>r.values), low=Math.min(...values), high=Math.max(...values);
    const a=verticalAxis([low-((high-low || 1)*.05),high],left,right,top,bottom,{divisions:5,skipBottom:true});
    const ends=rows.map((r,i)=>({x:right,y:a.scale(r.values[1]),name:label(r),h:hues[i]}));
    const marks=rows.map((r,i)=>{
      const h=hues[i], [before,after]=r.values.map(a.scale);
      const trace=line(start,before,right,after,'q-trace',`stroke-dasharray="${lineStyle(h)}" data-va-inspect-obstacle=""`);
      return hueGroup(h,trace+r.values.map((v,j)=>{
        const xx=j?right:start, yy=a.scale(v);
        return record(dot(xx,yy,i),xx,yy,i,r.label,h,[reading({label:'Observation'},series[j]),reading(y,v),['Change',signed(r.change,changeUnit(y.unit))]],{glyph:dotGlyph(i)})+
          (!j || !direct ? text(xx+(j?10:-9),yy+5,formatValue(v),j?'start':'end','q-value q-end-value'):'');
      }).join(''));
    }).join('');
    return (!direct ? seriesKey(hues,rows.map(r=>r.label)):'')+svg(w,bottom+38,`${axisName(y)} by ${axisName(x)}`,axisTitle(left,16,y)+a.markup+
      line(left,bottom,right,bottom,'q-axis')+series.map((s,j)=>text(j?right:start,bottom+24,s,'middle','q-strong','data-va-axis-label=""')).join('')+
      marks+(direct?endLabels(ends,right,top,bottom):''),{axis:'xy',crosshair:[left,bottom,top],together:true});
  });
}
export const examples = [
  dataExample(id, 'introductory', { caption: 'Which seedlings reached closer to the light?', prompt: 'Compare heights at two observations for the same three seedlings.',
    category: 'Seedling', labels: ['Bean', 'Pea', 'Corn'], measure: 'Height', unit: 'cm',
    series: [['day-1', 'Day 1', [6, 4, 8]], ['day-7', 'Day 7', [11, 12, 10]]], fields: { datasets: ['day-1', 'day-7'] } }),
  dataExample(id, 'advanced', { caption: 'Turnout shifted across wards', prompt: 'Distinguish increases, decreases and a tie across two local elections; compare changes in percentage points.',
    category: 'Ward', labels: ['Northeast', 'Station', 'Civic', 'West Bank'], measure: 'Voter turnout', unit: '%',
    series: [['old', '2018', [63, 53, 49, 45]], ['new', '2022', [55, 59, 49, 57]]], fields: { datasets: ['old', 'new'] } }),
];