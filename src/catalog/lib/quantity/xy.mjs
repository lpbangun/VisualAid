import { axisName, formatValue, directLabels, lineStyle, seriesHues } from '../../drawing.mjs';
import { axisTitle, chartStyles, dot, dotGlyph, dotKey, horizontalAxis, hueGroup, line, nice, note, reading, record, rect, responsive, size, svg, text, verticalAxis, widthOf } from './chart.mjs';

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
    return hueGroup(r.h, (Math.abs(yy-r.y)>6 ? line(r.x+8,r.y,right+9,yy,'q-leader','data-va-inspect-obstacle=""') : '') + text(right+13,yy+5,r.name,'start','q-strong q-ink','data-va-axis-label=""'));
  }).join('');
}

export function xy({ series, x, y, events = [], band: period, sharedAxes }, { hue }, mode) {
  const scatter = mode === 'scatter', area = mode === 'area';
  const hues = seriesHues(hue.id, series.length, { scatter });
  const valuesX = sharedAxes?.x ?? series.flatMap(s => s.rows.map(r => r.x));
  const valuesY = sharedAxes?.y ?? series.flatMap(s => s.rows.map(r => r.value));
  const zero = sharedAxes?.zero ?? area;
  return responsive((w, narrow) => {
    const left = narrow ? 49 : 63, top = (sharedAxes?.period ?? !!period) ? 62 : 38;
    const names = sharedAxes?.names ?? series.map(s=>s.title);
    const labelSpace = Math.max(...names.map(s => widthOf(s))) + (narrow ? 25 : 18);
    const direct = !scatter && labelSpace <= w*((sharedAxes?.multiple ?? series.length>1) ? .38 : .41);
    const right = w - (direct ? labelSpace : 21), bottom = top + (narrow ? 215 : 264);
    const scatterScale = (values, divisions) => {
      const lo = Math.min(...values), hi = Math.max(...values);
      const pad = (hi-lo || Math.abs(lo) || 1) * .07;
      return nice([lo>=0 ? Math.max(0,lo-pad) : lo-pad,hi+pad],{divisions});
    };
    const samples=[...new Set(valuesX)].sort((a,b)=>a-b);
    const regularlySpaced = samples.length>1 && samples.every((v,i)=>!i || Math.abs(v-samples[i-1]-(samples[1]-samples[0]))<1e-9);
    const unitStepFits = (right-left)/Math.max(1,samples.length-1) >= Math.max(...samples.map(v=>widthOf(formatValue(v))))+8;
    const xTicks = !scatter && regularlySpaced && unitStepFits ? {domain:[samples[0],samples.at(-1)],ticks:samples} : {};
    const vx = horizontalAxis(valuesX,left,right,top,bottom,{divisions:narrow ? 4 : 6,grid:false,tight:true,...xTicks,...(scatter ? scatterScale(valuesX,narrow ? 4 : 6) : {})});
    const lineScale = nice(valuesY,{divisions:5});
    if (Math.min(...valuesY) === lineScale.domain[0]) lineScale.domain[0] -= (lineScale.domain[1]-lineScale.domain[0])*.045;
    const vy = verticalAxis(valuesY,left,right,top,bottom,{zero,divisions:5,skipBottom:true,
      ...(scatter ? scatterScale(valuesY,5) : zero ? {} : lineScale)});
    const sx = vx.scale, sy = vy.scale;
    const traces = [], markers = [], fills = [], ends = [], coincident = new Map(), drawn = [];
    let displaced=false;
    const scatterPoint = (x,y) => {
      // Keep exact values in the record; spread only marks whose ink would
      // cover a neighbour. Keep every painted center independently pickable.
      const offsets=[0,-20,20,-34,34,-48,48];
      for (const dx of offsets) for (const dy of [0,-20,20,-34,34]) {
        const u=x+dx,v=y+dy;
        if (u<left-1 || u>right+3 || v<top-2 || v>bottom+1 || drawn.some(([a,b])=>Math.hypot(a-u,b-v)<12)) continue;
        drawn.push([u,v]); displaced ||= dx!==0 || dy!==0; return [u,v];
      }
      drawn.push([x,y]); return [x,y];
    };
    if (scatter) series.forEach((s,i) => s.rows.forEach(r => {
      const k = `${r.x},${r.value}`;
      if (!coincident.has(k)) coincident.set(k,[]);
      coincident.get(k).push({i,name:s.title,observation:r.name});
    }));
    const obstacles = [{x:0,y:0,width:left-8,height:bottom},{x:0,y:0,width:right,height:top-5}];
    series.forEach((s,i) => {
      const h = hues[i], data = s.rows.map(r => [size(sx(r.x)),size(sy(r.value))]);
      const pairs = data.map(p=>p.join(',')).join(' '), [endX,endY] = data.at(-1);
      if (area) fills.push(hueGroup(h,`<polygon points="${data[0][0]},${size(sy(0))} ${pairs} ${endX},${size(sy(0))}" class="q-tint" data-va-inspect-obstacle=""/>`));
      if (!scatter) {
        traces.push(hueGroup(h,`<polyline points="${pairs}" class="q-trace" stroke-dasharray="${lineStyle(h)}"/>`));
        if (events.length) for (let j=1;j<data.length;j++) {
          const [x0,y0]=data[j-1], [x1,y1]=data[j];
          const steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/6));
          for (let k=0;k<=steps;k++) obstacles.push({x:x0+(x1-x0)*k/steps-3,y:y0+(y1-y0)*k/steps-3,width:6,height:6});
        }
      }
      data.forEach(([x0,y0],j) => {
        const r=s.rows[j], shared=coincident.get(`${r.x},${r.value}`) ?? [];
        const [px,py] = scatter ? scatterPoint(x0,y0) : [x0,y0];
        obstacles.push({x:px-6,y:py-6,width:12,height:12});
        const mark = dot(px,py,i,narrow && !scatter && series.length>2 ? .95 : 1);
        const leader=px!==x0 || py!==y0 ? line(x0,y0,px,py,'q-leader','data-va-inspect-obstacle=""') : '';
        markers.push({layer:[1,0,3,2][i%4],leader,ink:hueGroup(h,record(mark,px,py,i,s.title,h,[reading(x,r.x),reading(y,r.value),
          ...(r.name ? [['Observation',r.name]] : []), ...(shared.length>1 ? [[`${shared.length} observations`,shared.map(a=>a.name).join(', ')]] : [])],
          {glyph:dotGlyph(i),axisX:x0,axisY:y0}))});
      });
      ends.push({h,x:endX,y:endY,name:s.title});
    });
    const bandLeft = period ? sx(period.start) : 0, bandRight = period ? sx(period.end) : 0;
    const shade = period ? rect(bandLeft,top,bandRight-bandLeft,bottom-top,'q-period') +
      text(Math.max(left+widthOf(period.name)/2,Math.min(right-widthOf(period.name)/2,(bandLeft+bandRight)/2)),top-12,period.name,'middle','q-ink','data-va-axis-label=""') : '';
    const candidates = events.map(o => ({ x:sx(o.x), y:sy(o.value), width:widthOf(o.name)+5, height:19, label:o.name, sample:formatValue(o.x,x.unit) }));
    const layout = directLabels(candidates,{width:direct ? right : w-1,height:bottom+1,gap:14,clearance:3,diagonal:true,obstacles});
    const placed = [...layout.placed];
    // If eight local anchors are busy, search the plot in rings around the
    // sample. Keep events within the plot rather than demoting them to notes.
    const omitted = [];
    for (const o of layout.omitted) {
      let fit;
      for (let radius=20;radius<=160 && !fit;radius+=5) for (let i=0;i<24;i++) {
        const x0=o.x+Math.cos(i*Math.PI/12)*radius, y0=o.y+Math.sin(i*Math.PI/12)*radius;
        const x=Math.min(right-o.width,Math.max(left+5,x0-o.width/2)), y=y0-o.height/2;
        if(y<top || y+o.height>bottom || [...obstacles,...placed].some(b=>x<b.x+b.width+3 && x+o.width>b.x-3 && y<b.y+b.height+3 && y+o.height>b.y-3)) continue;
        fit={...o,x,y,anchor:[o.x,o.y]}; break;
      }
      if (fit) placed.push(fit); else omitted.push(o);
    }
    const annotated = placed.map(o => {
      const [x,y]=o.anchor, tx=Math.max(o.x-2,Math.min(x,o.x+o.width)),ty=Math.max(o.y-2,Math.min(y,o.y+o.height));
      const length=Math.hypot(tx-x,ty-y)||1;
      return line(x+(tx-x)*7/length,y+(ty-y)*7/length,tx,ty,'q-leader','data-va-inspect-obstacle=""')+text(o.x,o.y+14,o.label,'start','q-event','data-va-axis-label=""');
    }).join('');
    const legend = !direct && (series.length > 1 || !scatter) ? dotKey(hues,series.map(s=>s.title)) : '';
    return legend + svg(w,bottom+55,`${axisName(y)} by ${axisName(x)}`,axisTitle(left,17,y)+axisTitle((left+right)/2,bottom+46,x,'middle')+shade+fills.join('')+vx.markup+vy.markup+
      traces.join('')+markers.map(m=>m.leader).join('')+markers.sort((a,b)=>b.layer-a.layer).map(m=>m.ink).join('')+annotated+(direct ? endLabels(ends,right,top,bottom) : ''),{axis:scatter || series.length > 1 ? 'xy' : 'x',crosshair:[left,bottom,...(!scatter ? [top] : [])],together:!scatter}) +
      (omitted.length ? note(omitted.map(o=>`${o.sample}: ${o.label}`).join(' · ')) : '') +
      (displaced ? note('Short leaders show where adjacent observations were separated for legibility.') : '');
  });
}
