import { axisName, formatValue, directLabels, lineStyle, seriesHues } from '../../drawing.mjs';
import { relationLayers, relationScales } from '../relation-drawing.mjs';
import { axisTitle, chartStyles, dot, dotGlyph, dotKey, horizontalAxis, hueGroup, line, nice, note, reading, record, rect, responsive, size, svg, text, tightAxis, verticalAxis, widthOf } from './chart.mjs';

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
    return hueGroup(r.h, (Math.abs(yy-r.y)>6 ? line(r.x+8,r.y,right+9,yy,'q-leader','data-va-inspect-obstacle=""') : '') + text(right+21,yy+5,r.name,'start','q-strong q-ink','data-va-axis-label=""'));
  }).join('');
}

export function xy({ series, x, y, events = [], band: period, sharedAxes, relationMarks }, { hue }, mode) {
  const scatter = mode === 'scatter', area = mode === 'area';
  const paired=relationMarks?.filter(r=>r.type==='paired-scale') ?? [];
  const hues = seriesHues(hue.id, series.length, { scatter });
  const valuesX = sharedAxes?.x ?? series.flatMap(s => s.rows.map(r => r.x));
  const originals=sharedAxes?.y ?? series.flatMap(s => s.rows.map(r => r.value));
  const references=relationMarks?.filter(r=>r.type==='reference').flatMap(r=>[r.threshold,r.high ?? r.threshold]) ?? [];
  const valuesY = [...originals,...references];
  const zero = sharedAxes?.zero ?? area;
  return responsive((w, narrow) => {
    const left = narrow ? 49 : 63, top = (sharedAxes?.period ?? !!period) ? 62 : 38;
    const names = sharedAxes?.names ?? series.map(s=>s.title);
    const labelSpace = Math.max(...names.map(s => widthOf(s))) + 26;
    const direct = !scatter && !narrow && labelSpace <= w*((sharedAxes?.multiple ?? series.length>1) ? .38 : .41);
    const right = w - (direct ? labelSpace : 21), bottom = top + (narrow ? (series.length>2 && events.length ? 292 : 215) : !scatter && series.length>2 && relationMarks?.length ? 335 : 264);
    const scatterScale = (values, divisions) => {
      const lo = Math.min(...values), hi = Math.max(...values);
      const pad = (hi-lo || Math.abs(lo) || 1) * .07;
      return nice([lo>=0 ? Math.max(0,lo-pad) : lo-pad,hi+pad],{divisions});
    };
    const samples=[...new Set(valuesX)].sort((a,b)=>a-b);
    const regularlySpaced = samples.length>1 && samples.every((v,i)=>!i || Math.abs(v-samples[i-1]-(samples[1]-samples[0]))<1e-9);
    const unitStepFits = (right-left)/Math.max(1,samples.length-1) >= Math.max(...samples.map(v=>widthOf(formatValue(v))))+8;
    const xTicks = !scatter && regularlySpaced && unitStepFits ? {domain:[samples[0],samples.at(-1)],ticks:samples} : {};
    const divisions=narrow?4:6;
    // A wide, dense comparison needs a label lane that does not thread
    // through other series. Keep the data and their ticks on one scale.
    const xLane=(!scatter && !narrow && series.length>2 && relationMarks?.length) ? (()=>{
      const base=xTicks.domain?xTicks:tightAxis(valuesX,{divisions});
      const [a,b]=base.domain;
      return {...base,domain:[a-(b-a)*.37,b]};
    })():{};
    const vx = horizontalAxis(valuesX,left,right,top,bottom,{divisions,grid:false,tight:true,...xTicks,...xLane,...(scatter ? scatterScale(valuesX,divisions) : {})});
    const lineScale = nice(valuesY,{divisions:5});
    if (Math.min(...valuesY) === lineScale.domain[0]) lineScale.domain[0] -= (lineScale.domain[1]-lineScale.domain[0])*.045;
    if (narrow && series.length===1 && events.length && Math.min(...valuesY)-lineScale.domain[0] < (lineScale.domain[1]-lineScale.domain[0])*.16) {
      lineScale.domain[0] -= (lineScale.domain[1]-lineScale.domain[0])*.11;
    }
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
        if (events.length || relationMarks?.length) for (let j=1;j<data.length;j++) {
          const [x0,y0]=data[j-1], [x1,y1]=data[j];
          trackSegments.push([x0,y0,x1,y1]);

        }
      }
      data.forEach(([px,py],j) => {
        const r=s.rows[j], shared=coincident.get(`${r.x},${r.value}`)?.records ?? [];
        obstacles.push({x:px-6,y:py-6,width:12,height:12,point:true});
        markCenters.push([px,py]);
        // Draw a broad shape first, then smaller shapes. Keep every sample
        // at its checked coordinates, even when its ink overlaps a peer.
        const mark = dot(px,py,i,scatter ? [1.05,.96,.94,.90][i] : narrow ? (samples.length>12 ? .71 : .9) : 1)
          .replace('class="q-dot-mark"',`data-va-ring-expand="" class="q-dot-mark${scatter?' q-scatter-point':''}"`);
        markers.push({layer:[1,0,3,2][i%4],ink:hueGroup(h,record(mark,px,py,i,s.title,h,[reading(x,r.x),reading(y,r.value),
          ...(r.name ? [['Observation',r.name]] : []), ...(shared.length>1 ? [[`${shared.length} observations`,shared.map(a=>a.name).join(', ')]] : [])],
          {glyph:dotGlyph(i),...(!scatter ? {lineDash:lineStyle(h)} : {}),key:`sample-${i}-${j}`}))});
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
    const traceBoxes=trackSegments.flatMap(([x0,y0,x1,y1])=>{
      const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/6));
      return Array.from({length:n+1},(_,k)=>({x:x0+(x1-x0)*k/n-3,y:y0+(y1-y0)*k/n-3,width:6,height:6}));
    });
    const placed = [], omitted = [];
    for (const event of candidates) {
      const words=event.label.split(/\s+/u);
      const stacked=words.length===2 ? {...event,lines:words,width:Math.max(...words.map(w=>widthOf(w)))+5,height:35} : null;
      let fit;
      const boxes=[...obstacles,...traceBoxes,...placed], options=[];
      for (const o of [event,stacked].filter(Boolean)) {
        for(let dy=-64;dy<=64;dy+=3) for(let dx=-105;dx<=105;dx+=3) {
          const x=Math.max(left+2,Math.min(right-o.width,o.x+dx-o.width/2)), y=o.y+dy-o.height/2;
          if(y<top || y+o.height>bottom || boxes.some(b=>x<b.x+b.width+3 && x+o.width>b.x-3 && y<b.y+b.height+3 && y+o.height>b.y-3)) continue;
          const candidate={...o,x,y,anchor:[o.x,o.y]};
          const [a,b,c,d]=path(candidate), length=Math.hypot(a-c,b-d);
          if(length<8 || length>70 || !clearLeader(candidate)) continue;
          options.push({candidate,score:length + (o.lines?5:0) + Math.hypot(dx,dy)*.05 + (narrow && series.length===1 && x>o.x ? 9 : 0)});
        }
      }
      fit=options.sort((a,b)=>a.score-b.score)[0]?.candidate;
      if (!fit && series.length>2) {
        // A sloping corridor between traces may be long but too shallow for
        // a horizontal label. Align the baseline with its surrounding ink.
        for (const deg of [12,18,24,30,36,42,48,54,-12,-18]) {
          const rad=deg*Math.PI/180, c=Math.cos(rad), s=Math.sin(rad), half=event.width/2;
          for(let dx=-110;dx<=135;dx+=3) for(let dy=-45;dy<=108;dy+=3) {
            const cx=event.x+dx, cy=event.y+dy;
            const world=(x,y)=>[cx+x*c-y*s,cy+x*s+y*c];
            const local=(x,y)=>[(x-cx)*c+(y-cy)*s,-(x-cx)*s+(y-cy)*c];
            const corners=[world(-half,-10),world(half,-10),world(half,10),world(-half,10)];
            if(corners.some(([x,y])=>x<left+2 || x>right || y<top || y>bottom)) continue;
            if(boxes.some(b=>{
              const [u,v]=local(b.x+b.width/2,b.y+b.height/2);
              return Math.abs(u)<half+Math.min(7,b.width/2) && Math.abs(v)<10+Math.min(7,b.height/2);
            })) continue;
            const [u,v]=local(event.x,event.y);
            const end=world(Math.max(-half,Math.min(half,u)),Math.max(-10,Math.min(10,v)));
            const d=Math.hypot(end[0]-event.x,end[1]-event.y);
            if(d<13 || d>67) continue;
            const [ax,ay]=[event.x+(end[0]-event.x)*6/d,event.y+(end[1]-event.y)*6/d];
            const intersects=trackSegments.some(([x,y,z,w])=>{
              const rx=end[0]-ax, ry=end[1]-ay, sx=z-x, sy=w-y, det=rx*sy-ry*sx;
              if(Math.abs(det)<.001)return false;
              const t=((x-ax)*sy-(y-ay)*sx)/det, q=((x-ax)*ry-(y-ay)*rx)/det;
              return t>=0&&t<=1&&q>=0&&q<=1;
            });
            if(intersects)continue;
            const score=d+Math.abs(deg)*.2;
            if(!fit||score<fit.score) {
              const x=Math.min(...corners.map(q=>q[0])), y=Math.min(...corners.map(q=>q[1]));
              const bounds={x,y,width:Math.max(...corners.map(q=>q[0]))-x,height:Math.max(...corners.map(q=>q[1]))-y};
              fit={...event,x:cx-half,y:cy-10,bounds,transform:`rotate(${deg} ${cx} ${cy})`,stroke:[ax,ay,...end],score};
            }
          }
        }
      }
      if (fit) placed.push(fit); else omitted.push(event);
    }
    const annotated = placed.map(o => hueGroup(o.hue,line(...(o.stroke??path(o)),'q-event-leader','data-va-inspect-obstacle=""')+
      (o.lines??[o.label]).map((label,i)=>text(o.x,o.y+14+i*16,label,'start','q-event',`data-va-axis-label=""${o.transform ? ` transform="${o.transform}"` : ''}`)).join(''))).join('');
    const ties=[...coincident.values()].filter(t=>t.records.length>1);
    const badges=directLabels(ties.map(({x,y,records})=>({x,y,width:25,height:16,label:`×${records.length}`,key:records[0].key})),
      {width:w-2,height:bottom,gap:8,clearance:1,diagonal:true,obstacles:[...obstacles,...traceBoxes]}).placed.map(o=>
      text(o.x,o.y+13,o.label,'start','q-scatter-count',`data-va-link="${o.key}" aria-label="${o.label.slice(1)} observations here"`)).join('');
    const legend = !direct && (series.length > 1 || !scatter) ? dotKey(hues,series.map(s=>s.title),{trace:!scatter}) : '';
    const rel=relationLayers(relationMarks,{left,right,top,bottom,pos:(x,y)=>[sx(x),sy(y)],obstacles:[...obstacles,...placed.map(o=>o.bounds??o)],segments:trackSegments.map(([a,b,c,d])=>[[a,b],[c,d]]),width:w,reserveTop:bottom+30,form:scatter?'scatter':'step',xUnit:x.unit,points:markCenters});
    return legend + svg(w,bottom+55+rel.extraHeight,`${axisName(y)} by ${axisName(x)}`,axisTitle(left,17,y)+axisTitle((left+right)/2,bottom+46+rel.extraHeight,x,'middle')+shade+rel.under+fills.join('')+vx.markup+vy.markup+rel.over+
      traces.join('')+markers.sort((a,b)=>scatter ? a.layer-b.layer : b.layer-a.layer).map(m=>m.ink).join('')+annotated+badges+rel.labels+(direct ? endLabels(ends,right,top,bottom) : ''),{axis:scatter || series.length > 1 ? 'xy' : 'x',crosshair:[left,bottom,...(!scatter ? [top] : [])],together:!scatter}) + rel.key +
      (omitted.length ? note(omitted.map(o=>`${o.series ? `${o.series}, ` : ''}${o.sample}: ${o.label}`).join(' · ')) : '');
  }, paired.map(relationScales).join(''));
}
