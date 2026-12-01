export { mount } from '../../lib/inspect.mjs';
import { object, table } from '../../contracts.mjs';
import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, altOf, bindSeries, exactFallback as fallback, result, round, seriesIds, signed } from '../../lib/quantity/data.mjs';
import { axisTitle, dot, dotGlyph, e, hueGroup, line, note, reading, record, responsive, seriesKey, svg, text, verticalAxis, widthOf } from '../../lib/quantity/chart.mjs';

import { namedRelation, railChip, relationChip, relationLabel, relationLeader, relationPath } from '../../lib/relation-drawing.mjs';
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
export const styles = xyStyles(id)+`
[data-va-kind="slope"] .q-slope-pairs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 16px; list-style:none; padding:0; margin:0 0 8px; }
[data-va-kind="slope"] .q-slope-pairs li { display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 10px; border-block-start:1px solid var(--va-grid); padding:4px 0; }
@container (min-width:450px) { [data-va-kind="slope"] .q-slope-pairs { grid-template-columns:repeat(3,minmax(0,1fr)); } }
`;
export function render({ x, y, rows, series, relationMarks }, { hue }) {
  const palette = seriesHues(hue.id,4);
  const shared = [0, 1].some(j => new Set(rows.map(r => r.values[j])).size < rows.length);
  const hues = rows.map((_,i)=>palette[shared ? 0 : i%palette.length]);
  return responsive((w,narrow)=>{
    const left=narrow?44:57;
    let top=44;
    const local=r=>r.b && r.a.series===r.b.series && r.a.series===0;
    const chips=(relationMarks??[]).map(r=>{
      if (local(r)) return null;
      const y=top-14;
      top+=relationChip(r,namedRelation(r),w/2,y,w-4).height+9;
      return y;
    });
    const bottom=top+Math.max(narrow ? (rows.length === 4 ? 281 : 204) : 254,rows.length*20);
    const label = r => `${r.label} · ${formatValue(r.values[1])}`;
    const reserve=Math.max(...rows.map(r=>widthOf(label(r))))+19;
    const direct=!shared && reserve < w*.44;
    const right=w-(direct?reserve:34), start=left+43;
    const stageNames = [start, right].every((cx,j) => widthOf(series[j])+8 <= 2*Math.min(cx,w-cx,(right-start)/2));
    const paths = new Set(), endpoints = [new Set(), new Set()];
    const values=rows.flatMap(r=>r.values), low=Math.min(...values), high=Math.max(...values);
    const a=verticalAxis([low-((high-low || 1)*.05),high],left,right,top,bottom,{divisions:5,skipBottom:true});
    const measureTitle=axisTitle(left,16,y);
    const ends=rows.map((r,i)=>({x:right,y:a.scale(r.values[1]),name:label(r),h:hues[i]}));
    const marks=rows.map((r,i)=>{
      const h=hues[i], [before,after]=r.values.map(a.scale);
      const path = r.values.join('/');
      const trace=paths.has(path) ? '' : line(start,before,right,after,'q-trace',`stroke-dasharray="${lineStyle(h)}" data-va-inspect-obstacle=""`);
      paths.add(path);
      return hueGroup(h,trace+r.values.map((v,j)=>{
        const xx=j?right:start, yy=a.scale(v), glyph=shared ? 0 : i;
        const showValue = (!shared || j || !a.ticks.includes(v)) && (!j || !direct) && !endpoints[j].has(v);
        endpoints[j].add(v);
        return record(dot(xx,yy,glyph),xx,yy,i,r.label,h,[reading({label:'Observation'},series[j]),reading(y,v),['Change',signed(r.change,changeUnit(y.unit))]],{glyph:dotGlyph(glyph)})+
          (showValue ? text(xx+(j?10:-9),yy+5,formatValue(v),j?'start':'end','q-value q-end-value'):'');
      }).join(''));
    }).join('');
    const brackets=(relationMarks??[]).map((r,i)=>{
      const p=op=>[op.series?right:start,a.scale(op.value)];
      const [x,y]=p(r.a), [u,v]=r.b?p(r.b):[x,y];
      const edge=x-34, d=y<v?-10:10;
      const ps=!r.b ? [[x,y],[x-14,y]] : x===u ? [[x,y],[x,y+d],[edge,y+d],[edge,v-d],[u,v-d],[u,v]] :
        [[x,y],[x,y-9],[u,v-9],[u,v]];
      // Put the analysis beside the lower marks, not above the entire plot.
      // Same-column comparisons can leave from the bottom cap, below the
      // traces and value labels.
      const sameColumn=r.b && x===u;
      let chip;
      if (local(r)) {
        const cy=bottom-30, label=`${series[0]} · ${r.a.name} → ${r.b.name} · ${relationLabel(r)}`;
        const cx=x+109, box=relationChip(r,label,cx,cy,w-4);
        // Stay outboard of the printed endpoint values until below them.
        const capY=Math.max(y+d,v-d), turn=[edge-2,cy+box.height/2];
        chip=relationChip(r,label,cx,cy,w-4,relationLeader([edge,capY],turn,[box.left,turn[1]]));
      } else {
        const anchor = !r.b ? ps.at(-1) : sameColumn ? [edge,Math.min(y+d,v-d)] : ps[1];
        chip=railChip(r,namedRelation(r),left+114,chips[i],w,anchor);
      }
      return relationPath(r,ps)+chip.html;
    }).join('');
    return (!direct && !shared ? seriesKey(hues,rows.map(r=>r.label)):'')+svg(w,bottom+38,`${axisName(y)} by ${axisName(x)}`,measureTitle+a.markup+
      line(left,bottom,right,bottom,'q-axis')+series.map((s,j)=>text(j?right:start,bottom+24,stageNames?s:j+1,'middle','q-strong','data-va-axis-label=""')).join('')+
      marks+brackets+(direct?endLabels(ends,right,top,bottom):''),{axis:'xy'})+
      (!stageNames ? note(series.map((s,j)=>`${j+1} · ${s}`).join('   /   ')) : '')+
      (shared ? note('Some paths share an endpoint or overlap. Read each pair below.')+`<ul class="q-key q-slope-pairs" aria-label="${e(`${axisName(y)} before and after`)}">${rows.map(r=>`<li><bdi>${e(r.label)}</bdi><strong>${e(r.values.map(v=>formatValue(v)).join(' → '))}</strong></li>`).join('')}</ul>` : '');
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