import { axisName, seriesHues } from '../../drawing.mjs';
import { atMarker, axisTitle, chartStyles, horizontalAxis, hueGroup, line, responsive, svg, textBox, widthOf } from './chart.mjs';

export const distributionStyles = (id, css = '') => chartStyles(id, `
& .q-whisker { stroke: var(--va-hue-ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
& .q-median { stroke: var(--va-hue-ink); stroke-width: 3; vector-effect: non-scaling-stroke; }
& .q-drop { stroke: var(--va-rule); stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
& .q-track-base { stroke: var(--va-rule); vector-effect: non-scaling-stroke; }
@media (forced-colors: active) { & .q-chart :is(.q-whisker,.q-median,.q-drop,.q-track-base) { stroke: currentColor; } }
` + css);
export function strips(series, hue, mark, { dots = false } = {}) {
  const measure = series[0].y;
  const values = series.flatMap(s => s.rows.map(r => r.value));
  const hues = seriesHues(hue.id,series.length);
  return responsive((w,narrow) => {
    const left = Math.min(narrow?108:170, Math.max(83,...series.map(s=>widthOf(s.title)+23))), right = w-23, top=!dots && narrow && series.length===1 ? 89 : 44;
    const opts = { divisions:narrow ? 4 : 6, tight:true, grid: !dots };
    const {scale} = horizontalAxis(values,left,right,top,top+20,opts);
    const tracks = series.map((s,i)=>mark(s,scale,hues[i],i,left,right));
    const heights = tracks.map((t,i)=>Math.max(52,t.height ?? 0,Math.ceil(widthOf(series[i].title)/(left-27))*16+14));
    const bottom = top+heights.reduce((a,b)=>a+b,0);
    const axis = horizontalAxis(values,left,right,top,bottom,opts);
    let y=top;
    return svg(w,bottom+34,axisName(measure),axisTitle(0,16,measure)+axis.markup+tracks.map((t,i)=>{
      const h=heights[i], mid=y+h/2;
      const base = dots ? y+h-11 : mid;
      const content=textBox(0,base-23,left-13,36,series[i].title,'end')+(dots ? '' : atMarker(hues[i],left-6,mid,10))+
        hueGroup(hues[i],line(left-7,base,right+7,base,dots?'q-track-base':'q-grid')+t.render(base));
      y+=h;
      return content;
    }).join(''));
  });
}
