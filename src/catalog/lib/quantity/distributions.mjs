import { axisName, seriesHues } from '../../drawing.mjs';
import { horizontalRelations } from '../relation-drawing.mjs';
import { axisTitle, chartStyles, horizontalAxis, nice, hueGroup, line, note, responsive, svg, textBox, widthOf } from './chart.mjs';

export const distributionStyles = (id, css = '') => chartStyles(id, `
& .q-whisker { stroke: var(--va-hue-ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
& .q-median { stroke: var(--va-hue-ink); stroke-width: 3; vector-effect: non-scaling-stroke; }
& .q-drop { stroke: var(--va-rule); stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
& .q-track-base { stroke: var(--va-rule); vector-effect: non-scaling-stroke; }
@media (forced-colors: active) { & .q-chart :is(.q-whisker,.q-median,.q-drop,.q-track-base) { stroke: currentColor; } }
` + css);
// A small, evenly spaced set of observations can label its own positions.
function stripAxis(values, left, right, divisions, dots) {
  const { domain, ticks } = nice(values, { divisions });
  const [lo, hi] = domain;
  const positions = [...new Set(values.concat(lo < 0 && hi > 0 ? [0] : []))].sort((a, b) => a - b);
  const step = positions[1] - positions[0];
  const regular = positions.length >= 2 && positions.length <= 8 &&
    positions.every((value, i) => Math.abs(value - positions[0] - i * step) < step * 1e-8);
  const fits = labels => labels.every((value, i) => !i ||
    (value - labels[i - 1]) / (hi - lo) * (right - left) >=
      (widthOf(value) + widthOf(labels[i - 1])) / 2 + 6);
  let labels = dots && regular && fits(positions) ? positions : ticks;
  while (labels.length > 2 && !fits(labels)) {
    const zero = Math.max(0, labels.indexOf(0));
    labels = labels.filter((_, i) => (i - zero) % 2 === 0);
  }
  return { domain, ticks: labels, grid: !dots };
}

export function strips(series, hue, mark, { dots = false, relations, attached } = {}) {
  const measure = series[0].y;
  const values = series.flatMap(s => s.rows.map(r => r.value)).concat((relations??[]).filter(r=>r.type==='reference').flatMap(r=>[r.threshold,r.high??r.threshold]));
  const hues = seriesHues(hue.id,series.length);
  return responsive((w,narrow) => {
    const left = Math.min(narrow?108:170, Math.max(83,...series.map(s=>widthOf(s.title)+23))), right = w-23, top=38;
    const opts = stripAxis(values, left, right, narrow ? 5 : 6, dots);
    const {scale} = horizontalAxis(values,left,right,top,top+20,opts);
    const tracks = series.map((s,i)=>mark(s,scale,hues[i],i,left,right,narrow));
    const heights = tracks.map((t,i)=>Math.max(52,t.height ?? 0,Math.ceil(widthOf(series[i].title)/(left-27))*16+14));
    const bottom = top+heights.reduce((a,b)=>a+b,0);
    const axis = horizontalAxis(values,left,right,top,bottom,opts);
    let y=top;
    const axisY = dots && series.length===1 ? bottom-11 : bottom;
    const axisMarkup = dots ? horizontalAxis(values,left,right,top,axisY,opts).markup : axis.markup;
    const rail=horizontalRelations(relations,{width:w,top:axisY+32,anchor:p=>[scale(p.value)],reference:scale,attached});
    const guides=rail.guides.map(({a,b,band})=>(band?`<rect class="va-rel-fill" x="${a}" y="${top}" width="${b-a}" height="${axisY-top}"/>`:'')+
      line(a,top,a,axisY,'va-rel-stroke')+(band?line(b,top,b,axisY,'va-rel-stroke'):'' )).join('');
    return svg(w,axisY+35+rail.offset,axisName(measure),guides+axisTitle(0,16,measure)+axisMarkup+(dots?line(left,axisY,right,axisY,'q-axis','data-va-inspect-obstacle=""'):'')+tracks.map((t,i)=>{
      const h=heights[i], mid=y+h/2;
      const base = dots ? y+h-11 : mid;
      const labelHeight = Math.max(36, Math.ceil(widthOf(series[i].title)/(left-27))*16 + 4);
      const labelTop = Math.max(y, Math.min(y + h - labelHeight, base - labelHeight/2 - 5));
      const content=textBox(0,labelTop,left-13,labelHeight,series[i].title,'end')+
        hueGroup(hues[i],(dots && series.length>1 ? line(left,base,right,base,'q-track-base','data-va-inspect-obstacle=""') : '')+t.render(base));
      y+=h;
      return content;
    }).join('')+rail.body) + (dots ? note('The short tick marks the median. Nearby readings are stacked.') : '');
  });
}
