import { axisName, formatValue, directLabels, lineStyle, seriesHues } from '../../drawing.mjs';
import { axisTitle, chartStyles, dot, dotGlyph, dotKey, horizontalAxis, hueGroup, line, nice, note, reading, record, rect, responsive, size, svg, text, verticalAxis, widthOf } from './chart.mjs';

export const xyStyles = id => chartStyles(id, `
& .q-chart .q-event-leader { stroke: var(--va-hue-ink); stroke-width:1.5; vector-effect:non-scaling-stroke; }
& .q-chart .q-event { fill: var(--va-hue-ink); paint-order: stroke; stroke: var(--va-paper-2); stroke-width: 4px; stroke-linejoin: round; }
& .q-chart .q-leader { stroke: var(--va-rule); stroke-width: 1; fill: none; vector-effect: non-scaling-stroke; }
& .q-chart .q-period { fill: var(--va-hue-tint); }
& .q-chart .q-scatter-point { fill-opacity: .94; }
& .q-chart .q-scatter-count { fill: var(--va-ink); font-weight: 650; paint-order: stroke; stroke: var(--va-paper-2); stroke-width: 5; stroke-linejoin: round; }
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
    const direct = !scatter && !narrow && labelSpace <= w*((sharedAxes?.multiple ?? series.length>1) ? .38 : .41);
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
    const traces = [], markers = [], fills = [], ends = [], coincident = new Map(), markCenters = [], trackSegments = [];
    if (scatter) series.forEach((s,i) => s.rows.forEach((r,j) => {
      const k = `${r.x},${r.value}`;
      if (!coincident.has(k)) coincident.set(k,{ x:sx(r.x), y:sy(r.value), records:[] });
      coincident.get(k).records.push({key:`sample-${i}-${j}`,name:s.title});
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
          trackSegments.push([x0,y0,x1,y1]);
          const steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/6));
          for (let k=0;k<=steps;k++) obstacles.push({x:x0+(x1-x0)*k/steps-3,y:y0+(y1-y0)*k/steps-3,width:6,height:6});
        }
      }
      data.forEach(([px,py],j) => {
        const r=s.rows[j], shared=coincident.get(`${r.x},${r.value}`)?.records ?? [];
        obstacles.push({x:px-6,y:py-6,width:12,height:12});
        markCenters.push([px,py]);
        // Draw a broad shape first, then smaller shapes. Keep every sample
        // at its checked coordinates, even when its ink overlaps a peer.
        const mark = dot(px,py,i,scatter ? [1.05,.96,.94,.90][i] : narrow && series.length>2 ? .95 : 1)
          .replace('class="q-dot-mark"',`data-va-ring-expand="" class="q-dot-mark${scatter?' q-scatter-point':''}"`);
        markers.push({layer:[1,0,3,2][i%4],ink:hueGroup(h,record(mark,px,py,i,s.title,h,[reading(x,r.x),reading(y,r.value),
          ...(r.name ? [['Observation',r.name]] : []), ...(shared.length>1 ? [[`${shared.length} observations`,shared.map(a=>a.name).join(', ')]] : [])],
          {glyph:dotGlyph(i),key:`sample-${i}-${j}`}))});
      });
      ends.push({h,x:endX,y:endY,name:s.title});
    });
    const bandLeft = period ? sx(period.start) : 0, bandRight = period ? sx(period.end) : 0;
    const shade = period ? rect(bandLeft,top,bandRight-bandLeft,bottom-top,'q-period') +
      text(Math.max(left+widthOf(period.name)/2,Math.min(right-widthOf(period.name)/2,(bandLeft+bandRight)/2)),top-12,period.name,'middle','q-ink','data-va-axis-label=""') : '';
    const candidates = events.map(o => ({ x:sx(o.x), y:sy(o.value), width:widthOf(o.name)+5, height:19, label:o.name, sample:formatValue(o.x,x.unit), series:series[o.series]?.title, hue:hues[o.series] ?? hues[0] }));
    const path = ({x,y,anchor,width,height}) => {
      const [ax,ay]=anchor, tx=Math.max(x-2,Math.min(ax,x+width)),ty=Math.max(y-2,Math.min(ay,y+height));
      const length=Math.hypot(tx-ax,ty-ay)||1;
      return [ax+(tx-ax)*4/length,ay+(ty-ay)*4/length,tx,ty];
    };
    const clearLeader = o => {
      const [a,b,c,d]=path(o), u=c-a, v=d-b;
      const cross = (x,y,dx,dy) => x*dy-y*dx;
      if (trackSegments.some(([x,y,z,w])=>{
        const denom=cross(u,v,z-x,w-y);
        if (Math.abs(denom)<.001) return false;
        const t=cross(x-a,y-b,z-x,w-y)/denom, s=cross(x-a,y-b,u,v)/denom;
        return t>=0 && t<=1 && s>=0 && s<=1;
      })) return false;
      return markCenters.every(([x,y])=>{
        if (Math.hypot(x-o.anchor[0],y-o.anchor[1])<.01) return true;
        const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)));
        return Math.hypot(x-a-t*u,y-b-t*v)>=8;
      });
    };
    const placed = [], omitted = [];
    for (const event of candidates) {
      const words=event.label.split(/\s+/u);
      const stacked=words.length===2 ? {...event,lines:words,width:Math.max(...words.map(w=>widthOf(w)))+5,height:35} : null;
      let fit;
      for (const o of [event,stacked].filter(Boolean)) {
      const {placed:[local]} = directLabels([o],{width:direct ? right : w-1,height:bottom+1,gap:14,clearance:3,diagonal:true,obstacles:[...obstacles,...placed]});
      fit = local && clearLeader(local) ? local : null;
      for (let radius=20;radius<=160 && !fit;radius+=5) for (let i=0;i<24;i++) {
        const x0=o.x+Math.cos(i*Math.PI/12)*radius, y0=o.y+Math.sin(i*Math.PI/12)*radius;
        const x=Math.min(right-o.width,Math.max(left+5,x0-o.width/2)), y=y0-o.height/2;
        if(y<top || y+o.height>bottom || [...obstacles,...placed].some(b=>x<b.x+b.width+3 && x+o.width>b.x-3 && y<b.y+b.height+3 && y+o.height>b.y-3)) continue;
        const candidate={...o,x,y,anchor:[o.x,o.y]};
        if (clearLeader(candidate)) { fit=candidate; break; }
      }
      if (fit) break;
      }
      if (fit) placed.push(fit); else omitted.push(event);
    }
    const annotated = placed.map(o => hueGroup(o.hue,line(...path(o),'q-event-leader','data-va-inspect-obstacle=""')+
      (o.lines??[o.label]).map((label,i)=>text(o.x,o.y+14+i*16,label,'start','q-event','data-va-axis-label=""')).join(''))).join('');
    const ties=[...coincident.values()].filter(t=>t.records.length>1);
    const badges=directLabels(ties.map(({x,y,records})=>({x,y,width:25,height:16,label:`×${records.length}`,key:records[0].key})),
      {width:w-2,height:bottom,gap:8,clearance:1,diagonal:true,obstacles}).placed.map(o=>
      text(o.x,o.y+13,o.label,'start','q-scatter-count',`data-va-link="${o.key}" aria-label="${o.label.slice(1)} observations here"`)).join('');
    const legend = !direct && (series.length > 1 || !scatter) ? dotKey(hues,series.map(s=>s.title)) : '';
    return legend + svg(w,bottom+55,`${axisName(y)} by ${axisName(x)}`,axisTitle(left,17,y)+axisTitle((left+right)/2,bottom+46,x,'middle')+shade+fills.join('')+vx.markup+vy.markup+
      traces.join('')+markers.sort((a,b)=>scatter ? a.layer-b.layer : b.layer-a.layer).map(m=>m.ink).join('')+annotated+badges+(direct ? endLabels(ends,right,top,bottom) : ''),{axis:scatter || series.length > 1 ? 'xy' : 'x',crosshair:[left,bottom,...(!scatter ? [top] : [])],together:!scatter}) +
      (omitted.length ? note(omitted.map(o=>`${o.series ? `${o.series}, ` : ''}${o.sample}: ${o.label}`).join(' · ')) : '');
  });
}
