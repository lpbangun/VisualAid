import { axisName, formatValue, directLabels, lineStyle, seriesHues } from '../../drawing.mjs';
import { axisTitle, chartStyles, dot, dotKey, horizontalAxis, hueGroup, line, note, reading, record, rect, responsive, size, svg, text, verticalAxis, widthOf } from './chart.mjs';

export const xyStyles = id => chartStyles(id, `
& .q-chart .q-event { fill: var(--va-ink); paint-order: stroke; stroke: var(--va-paper-2); stroke-width: 4px; stroke-linejoin: round; }
& .q-chart .q-leader { stroke: var(--va-rule); stroke-width: 1; fill: none; vector-effect: non-scaling-stroke; }
& .q-chart .q-period { fill: var(--va-hue-tint); }
`);
export const straightGuide = 'Straight segments guide the eye between measured points; they are not additional readings.';
export const areaGuide = 'Shading shows height from zero. Straight edges guide the eye between recorded amounts.';

export function endLabels(rows, right, top, bottom) {
  let prev = top - 19;
  return rows.slice().sort((a, b) => a.y - b.y).map((r,i) => {
    const yy = Math.min(bottom-(rows.length-i-1)*19,Math.max(r.y,prev+19));
    prev = yy;
    return hueGroup(r.h, line(r.x+7,r.y,right+8,yy,'q-leader') + text(right+12,yy+5,r.name,'start','q-strong q-ink','data-va-axis-label=""'));
  }).join('');
}

export function xy({ series, x, y, events = [], band: period }, { hue }, mode) {
  const scatter = mode === 'scatter', area = mode === 'area';
  const hues = seriesHues(hue.id, series.length, { scatter });
  const valuesX = series.flatMap(s => s.rows.map(r => r.x));
  const valuesY = series.flatMap(s => s.rows.map(r => r.value));
  return responsive((w, narrow) => {
    const left = narrow ? 42 : 58, top = period ? 62 : 38;
    const labelSpace = Math.max(...series.map(s => widthOf(s.title))) + 18;
    const direct = !scatter && (series.length > 1 || labelSpace < 130) && labelSpace <= w*.38;
    const right = w - (direct ? labelSpace : 21), bottom = top + (narrow ? 215 : 264);
    const vx = horizontalAxis(valuesX,left,right,top,bottom,{divisions:narrow ? 4 : 6,grid:false,tight:true});
    const vy = verticalAxis(valuesY,left,right,top,bottom,{zero:area,divisions:5});
    const sx = vx.scale, sy = vy.scale;
    const traces = [], markers = [], fills = [], ends = [];
    const obstacles = [{x:0,y:0,width:left-8,height:bottom},{x:0,y:0,width:right,height:top-5}];
    series.forEach((s,i) => {
      const h = hues[i], data = s.rows.map(r => [size(sx(r.x)),size(sy(r.value))]);
      const pairs = data.map(p=>p.join(',')).join(' '), [endX,endY] = data.at(-1);
      if (area) fills.push(hueGroup(h,`<polygon points="${data[0][0]},${size(sy(0))} ${pairs} ${endX},${size(sy(0))}" class="q-tint"/>`));
      if (!scatter) {
        traces.push(hueGroup(h,`<polyline points="${pairs}" class="q-trace" stroke-dasharray="${lineStyle(h)}"/>`));
        if (events.length) for (let j=1;j<data.length;j++) {
          const [x0,y0]=data[j-1], [x1,y1]=data[j];
          const steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/6));
          for (let k=0;k<=steps;k++) obstacles.push({x:x0+(x1-x0)*k/steps-3,y:y0+(y1-y0)*k/steps-3,width:6,height:6});
        }
      }
      markers.push(hueGroup(h,data.map(([px,py],j) => {
        const r=s.rows[j];
        obstacles.push({x:px-6,y:py-6,width:12,height:12});
        return record(dot(px,py,i),px,py,i,s.title,h,[reading(x,r.x),reading(y,r.value),...(r.name ? [['Observation',r.name]] : [])]);
      }).join('')));
      ends.push({h,x:endX,y:endY,name:s.title});
    });
    const bandLeft = period ? sx(period.start) : 0, bandRight = period ? sx(period.end) : 0;
    const shade = period ? rect(bandLeft,top,bandRight-bandLeft,bottom-top,'q-period') +
      text(Math.max(left+widthOf(period.name)/2,Math.min(right-widthOf(period.name)/2,(bandLeft+bandRight)/2)),top-12,period.name,'middle','q-ink','data-va-axis-label=""') : '';
    const candidates = events.map(o => ({ x:sx(o.x), y:sy(o.value), width:widthOf(o.name)+5, height:19, label:o.name, sample:formatValue(o.x,x.unit) }));
    const {placed,omitted} = directLabels(candidates,{width:direct ? right : w-1,height:bottom+1,gap:11,clearance:2,diagonal:true,obstacles});
    const annotated = placed.map(o => line(...o.anchor,Math.max(o.x,Math.min(o.anchor[0],o.x+o.width)),o.y+8,'q-leader') + text(o.x,o.y+14,o.label,'start','q-event','data-va-axis-label=""')).join('');
    const legend = !direct && series.length > 1 ? dotKey(hues,series.map(s=>s.title)) : '';
    return legend + svg(w,bottom+55,`${axisName(y)} by ${axisName(x)}`,axisTitle(left,17,y)+axisTitle((left+right)/2,bottom+46,x,'middle')+shade+fills.join('')+vx.markup+vy.markup+
      traces.join('')+markers.join('')+annotated+(direct ? endLabels(ends,right,top,bottom) : ''),{axis:scatter?'xy':'x',crosshair:[left,bottom,...(!scatter ? [top] : [])],together:!scatter}) +
      (omitted.length ? note(omitted.map(o=>`${o.sample}: ${o.label}`).join(' · ')) : '');
  });
}
