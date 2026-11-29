import { axisName, formatValue, seriesHues } from '../../drawing.mjs';
import { hueById } from '../../tokens.mjs';
import { round } from './data.mjs';
import { atMarker, axisTitle, chartStyles, e, horizontalAxis, hueGroup, line, record, reading, rect, responsive, seriesKey, svg, text, textBox, titleLines, verticalAxis, widthOf } from './chart.mjs';
export { bars } from './legacy-bars.mjs';
import { barStyles as probeStyles } from './legacy-bars.mjs';

export const barStyles = id => ['view-toggle', 'sampler'].includes(id) ? probeStyles(id) : chartStyles(id, `
& .q-chart .q-limit { stroke: var(--va-ink); stroke-width: 1.5; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
& .q-rect-key { inline-size: 12px; block-size: 9px; background: var(--va-hue-mark); border: 1px solid var(--va-hue-ink); }
& .q-chart .q-value-paper { fill: var(--va-paper); }
& .q-chart .q-baseline-mark { stroke: var(--va-hue-ink); stroke-width: 2; vector-effect: non-scaling-stroke; }
@media (forced-colors: active) { & .q-chart :is(.q-limit,.q-baseline-mark) { stroke: currentColor; } & .q-chart .q-value-paper { fill: currentColor; } }
`);

export function comparison({ x, y, series, rows, cutoff, cutoffUnit = y.unit, bands }, { hue }, mode = 'single') {
  const stack = mode === 'stack', group = mode === 'group';
  const hues = seriesHues(hue.id, series.length);
  const totals = rows.map(r => round(r.values.reduce((a, b) => a + b, 0)));
  const values = [...(stack ? totals : rows.flatMap(r => r.values)), ...(cutoff === undefined ? [] : [cutoff])];
  const negative = values.some(v => v < 0), threshold = cutoff !== undefined;
  const bandHues = bands ? seriesHues(hue.id, bands.length) : [];
  const signHue = hueById.magenta;
  const measure = `${axisName(y)} by ${axisName(x)}`;
  const bandIndex = i => bands?.findIndex(b => i >= b.start && i < b.end);
  const paint = (v, i, j) => (threshold ? v < cutoff : v < 0) ? signHue : bands ? bandHues[bandIndex(i)] : hues[j];
  const describe = (i, j, v) => [reading(x, rows[i].label), reading(y, v), ...(stack ? [reading({ label: 'Total', unit: y.unit }, totals[i])] : []),
    ...(threshold ? [['Benchmark', cutoff, cutoffUnit], ['Result', v < cutoff ? 'Below' : v > cutoff ? 'Above' : 'At']] : []),
    ...(bands ? [['Band', bands[bandIndex(i)].label]] : [])];
  return responsive((w, narrow) => {
    if (bands && !negative && w >= 560) {
      const left = 42, right = w - 14, top = 70, bottom = top + 204, step = (right-left)/rows.length;
      const a = verticalAxis(values, left, right, top, bottom, { zero: true, divisions: 4 });
      const headings = bands.map((b, j) => hueGroup(bandHues[j], text((b.start+b.end)*step/2+left,46,b.label,'middle','q-strong q-ink') + line(left+b.start*step+4,56,left+b.end*step-4,56,'q-edge'))).join('');
      const marks = rows.map(({ label, values: [v] }, i) => {
        const start = left + step * i, cx = start + step/2, q = a.scale(v), h = paint(v,i,0), bw = step*.66;
        const mark = v ? rect(cx-bw/2,q,bw,bottom-q,'q-bar') : line(cx-bw/2,q,cx+bw/2,q,'q-baseline-mark');
        return hueGroup(h, record(mark,cx,q,bandIndex(i),bands[bandIndex(i)].label,h,describe(i,0,v),{ hit:[start,top-7,start+step,bottom+1] }) +
          text(cx,q-8,formatValue(v),'middle','q-value') + text(cx,bottom+22,label,'middle','','data-va-axis-label=""'));
      }).join('');
      return svg(w,bottom+53,measure,axisTitle(left,16,y)+headings+a.markup+marks+axisTitle((left+right)/2,bottom+47,x,'middle')+line(left,bottom,right,bottom,'q-base'),{axis:'x'});
    }
    const gutter = Math.min(narrow ? 94 : 174, Math.max(48, ...rows.map(r => widthOf(r.label)+17)));
    const headroom = Math.max(33, ...values.map(v=>widthOf(formatValue(v))+11));
    const titleOffset = (titleLines(y,w-5).length-1)*18;
    const left = gutter + (negative ? Math.min(66, headroom) : 0), right = w - Math.min(76, headroom);
    const tipRoom = narrow ? (negative || threshold ? 79 : stack || group ? (rows.length > 4 ? 68 : 0) : rows.length < 5 ? 45 : 0) : 0;
    const top = (threshold ? 53 : 38)+titleOffset+tipRoom;
    const ledger = stack && (narrow || rows.length>5);
    const rowSize = rows.map(r => Math.max(group ? series.length * 24 + 9 : ledger ? 56 : 39, Math.ceil(widthOf(r.label)/(gutter-10))*16+8));
    let bottom = top;
    const starts = rowSize.map((step,i) => { if (bands?.some(b=>b.start===i)) bottom += 29; const result=bottom; bottom+=step; return result; });
    const a = horizontalAxis(values,left,right,top,bottom,{zero:true,tight:narrow,divisions:narrow ? 4 : 5});
    const limitX = threshold ? a.scale(cutoff) : 0;
    const limit = threshold ? line(limitX,top-7,limitX,bottom,'q-limit') + text(Math.max(7,limitX),35+titleOffset,`Cutoff ${formatValue(cutoff, cutoffUnit)}`,limitX > w*.58 ? 'end' : limitX < 85 ? 'start' : 'middle','q-strong','data-va-axis-label=""') : '';
    const headings = (bands ?? []).map((b,i) => hueGroup(bandHues[i],text(0,starts[b.start]-8,b.label,'start','q-strong q-ink','data-va-axis-label=""'))).join('');
    const marks = rows.map((row,i)=> {
      const cy = starts[i]+(ledger ? 15 : rowSize[i]/2);
      let total=0;
      const parts = row.values.map((v,j) => {
        const h = paint(v,i,j), p=a.scale(total), q=a.scale(stack ? total=round(total+v) : v);
        const yy = cy + (group ? (j-(series.length-1)/2)*24 : 0), height=group ? 15 : 23;
        const gap = stack && j > 0 ? Math.min(2, (q-p)/2) : 0;
        const mark = !v ? line(q,yy-height/2,q,yy+height/2,'q-baseline-mark') : rect(Math.min(p+gap,q),yy-height/2,Math.abs(q-p)-gap,height,'q-bar');
        const hit = stack ? [p,starts[i],q,starts[i]+rowSize[i]] : [0,group ? yy-12 : starts[i],w,group ? yy+12 : starts[i]+rowSize[i]];
        const data = record(mark,q,yy,series.length > 1 ? j : bands ? bandIndex(i) : 0,bands ? bands[bandIndex(i)].label : series[j],h,describe(i,j,v),{hit,order:i});
        const exact = formatValue(v), span = Math.abs(q-p);
        const glyph = group ? atMarker(h, gutter - 3, yy, 12) : '';
        let label = '';
        if (!stack) {
          const crosses = threshold && v >= 0 && q+5 <= limitX+3 && q+7+widthOf(exact) > limitX-2;
          const inside = crosses && span > widthOf(exact)+12;
          label = text(inside ? q-6 : crosses ? limitX+7 : q+(v<0?-7:7),yy+5,exact,inside || v<0?'end':'start',inside?'q-value q-value-paper':'q-value');
        } else if (ledger) {
          const cx = left + j * (right-left)/series.length;
          label = rect(cx,yy+21,9,8,'q-bar')+text(cx+13,yy+30,exact,'start','q-value');
        } else if (span > widthOf(exact)+9 && ['blue','magenta'].includes(h.id)) {
          label = text((p+q)/2,yy+5,exact,'middle','q-value q-value-paper');
        } else if (span > widthOf(exact)+9) {
          label = text((p+q)/2,yy+5,exact,'middle','q-value');
        }
        return hueGroup(h,data+glyph+label);
      }).join('');
      return textBox(0,starts[i],gutter-(group ? 16 : 9),ledger ? 30 : rowSize[i],row.label,'end')+parts+(stack ? text(a.scale(totals[i])+7,cy+5,formatValue(totals[i]),'start','q-value'):'');
    }).join('');
    const key = group ? seriesKey(hues,series) : stack ? `<ul class="va-legend" aria-label="Stack key">${series.map((s,j)=>`<li data-va-hue="${hues[j].id}"><span class="q-rect-key" aria-hidden="true"></span>${e(s)}</li>`).join('')}</ul>` : '';
    return key + svg(w,bottom+32,measure,axisTitle(0,16,y,'start',w-5)+a.markup+headings+marks+limit,{axis:stack?'xy':'y'});
  });
}
