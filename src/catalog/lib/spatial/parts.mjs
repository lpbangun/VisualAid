import { axis, escape, linearScale, marker } from '../../drawing.mjs';
import { datum, inspectionPlot } from '../inspect.mjs';
import { ticks, n } from '../space/figure.mjs';

export { mount } from '../inspect.mjs';
export const colors = ['blue', 'green', 'violet', 'amber', 'magenta', 'orange', 'teal', 'red'];
export const ink = (hue = 'blue') => `var(--va-${hue}-ink)`;
export const mark = (hue = 'blue') => `var(--va-${hue}-mark)`;
export const tint = (hue = 'blue') => `var(--va-${hue}-tint)`;
const compactNumber=new Intl.NumberFormat('en', {useGrouping:false,maximumFractionDigits:3});
export const num = v => compactNumber.format(v).replace(/^-0$/, '0').replace(/^-/, '−');
export const coord = (x, y) => `(${num(x)}, ${num(y)})`;
export const vector = ([x,y], [u,v], hue, dash = 'none', head = 8) => {
  const d = Math.hypot(u-x,v-y);
  if (d < .1) return point(x,y,hue,3);
  const a=(u-x)/d,b=(v-y)/d,k=Math.min(head,d*.4);
  return `<g class="pa-mark" fill="none" stroke="${mark(hue)}" stroke-width="2.5"><path stroke-dasharray="${dash}" d="M${x} ${y}L${u} ${v}"/><path d="M${n(u-k*a+k*.48*b)} ${n(v-k*b-k*.48*a)}L${u} ${v}L${n(u-k*a-k*.48*b)} ${n(v-k*b+k*.48*a)}"/></g>`;
};
export const point = (x,y,hue,r=5,open=false) => `<circle class="pa-mark" cx="${x}" cy="${y}" r="${r}" fill="${open?'var(--va-paper-2)':mark(hue)}" stroke="${mark(hue)}" stroke-width="1.5"/>`;
export const glyph = (x,y,hue,i=0) => {
  const paths = [`M${x-5} ${y-5}h10v10h-10Z`, `M${x-6} ${y+6}l6 -12 6 12Z`, `M${x-6} ${y}l6 -6 6 6 -6 6Z`, `M${x-6} ${y-3}h12v6h-12Z`];
  return `<path class="pa-mark" fill="${mark(hue)}" d="${paths[i%4]}"/>`;
};
export const text = (x,y,label,anchor='middle', key, cls='') => `<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}"${key === undefined ? '' : ` data-va-inspect-key="${key}"`}>${escape(label)}</text>`;
export const d = (shape, key, xy, name, rows, { hue='blue', geometry, series=0, trace } = {}) => datum(trace ? shape.replace(/^<[a-z]+/, tag => `${tag} data-va-trace="${escape(JSON.stringify(trace))}"`) : shape, { key, order: Number.isFinite(+key) ? +key : undefined, x: xy[0], y: xy[1], name, rows, hue, geometry, series });
export const mid = (a,b,t=.5) => a.map((x,i)=>n(x+t*(b[i]-x)));
export const lineSample = (hue='blue',dash='none') => `<svg aria-hidden="true" width="26" height="12" viewBox="0 0 26 12"><path d="M1 6H25" stroke="${mark(hue)}" stroke-width="2.5" stroke-dasharray="${dash}"/></svg>`;
export const keyList = (items, cls='') => items.length ? `<ul class="pa-key ${cls}">${items.map(({key,name,icon='',value='',badge}) => `<li data-va-inspect-key="${key}">${badge === undefined ? icon : `<span class="pa-index">${badge}</span>`}<bdi>${escape(name)}</bdi>${value ? `<bdi class="pa-value">${escape(value)}</bdi>` : ''}</li>`).join('')}</ul>` : '';
export const badgeText = (xy,i,key) => text(xy[0],xy[1]+4.8,String(i), 'middle', key, 'pa-ordinal');
export const info = note => note ? [['Note',note]] : [];

export function partsFigure(draw, { title, before='' }={}) {
  return `<div class="pa-host" data-va-inspection data-va-part-inspection>${before}${[[304,'narrow'],[540,'medium'],[760,'wide']].map(([w,variant]) => {
    const {h,body,keys='',top=''}=draw(w);
    return `<div class="pa-${variant} pa-layout">${top}<svg class="pa-plot" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escape(title ?? 'Inspect the figure')}" ${inspectionPlot()}>${body}</svg>${keys}</div>`;
  }).join('')}</div>`;
}

export function chart(w, xd, yd, { xTitle='', yTitle='', h=w<400?246:w<600?325:410, equal=false, grid=true, xTicks, yTicks }={}) {
  const yCandidates=yTicks??ticks(yd,w<400?4:6);
  const xCandidates=xTicks??ticks(xd,w<400?4:7);
  const tickWidth=v=>num(v).length*10;
  let l=Math.max(46,17+Math.max(0,...yCandidates.map(tickWidth))),
    r=w-Math.max(16,2+Math.ceil(tickWidth(xCandidates.at(-1)??0)/2)),t=yTitle?44:16,b=h-(xTitle?51:33);
  if (equal) {
    const dx=xd[1]-xd[0],dy=yd[1]-yd[0], s=Math.min((r-l)/dx,(b-t)/dy);
    const cx=(l+r)/2,cy=(t+b)/2;
    l=cx-dx*s/2;r=cx+dx*s/2;t=cy-dy*s/2;b=cy+dy*s/2;
  }
  const xs=linearScale(xd,[l,r]), ys=linearScale(yd,[b,t]);
  const x=v=>n(xs(v)),y=v=>n(ys(v)), pos=(a,b)=>[x(a),y(b)];
  const tx=xCandidates.filter(v=>x(v)>tickWidth(v)/2&&x(v)<w-tickWidth(v)/2),ty=yCandidates.filter((v,i,a)=>!i||Math.abs(y(v)-y(a[i-1]))>=20);
  const frame = (grid ? `<path class="pa-grid" d="${ty.map(k=>`M${l} ${y(k)}H${r}`).join(' ')}"/>` : '') +
    `<g transform="translate(${l} ${b})">${axis(k=>x(k)-l, tx, {length:r-l,format:num})}</g><g transform="translate(${l} ${t})">${axis(k=>y(k)-t,ty,{length:b-t,orientation:'left',format:num,tickSize:10})}</g>` +
    (yTitle ? text(Math.max(8,l),19,yTitle,'start',undefined,'pa-axis-title') : '');
  const xCaption=(offset=0)=>xTitle ? text((l+r)/2,h-7+offset,xTitle,'middle',undefined,'pa-axis-title') : '';
  return {x,y,pos,frame:frame+xCaption(),frameWithoutX:frame,xCaption,l,r,t,b,h,w,xd,yd};
}

export const stroke = (points,hue='blue',dash='none',width=2.5) => `<path class="pa-mark" fill="none" stroke="${mark(hue)}" stroke-width="${width}" stroke-dasharray="${dash}" d="M${points.map(p=>p.join(' ')).join('L')}"/>`;
export const labelBox = (x,y,value,font) => ({left:x-(value.length*font*.61+4)/2,right:x+(value.length*font*.61+4)/2,top:y-font-1,bottom:y+4});

// Conservative boxes; a name must be locally associated with its own mark.
// If no safe slot exists, the caller can paint an ordinal and a visible key.
export function placeLabels(w,h,items,{obstacles=[],limits=[5,4,w-5,h-4],maxDistance=40, leaders=false}={}) {
  const font=w<400?15:16, used=[...obstacles];
  const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const boxes=[], out=[], missed=[];
  for (const a of items) {
    const [x,y]=a.xy;
    const off=a.offsets??[[0,-11],[0,24],[a.name.length*font*.31+10,5],[-a.name.length*font*.31-10,5],[24,-12],[-24,-12],[24,24],[-24,24]];
    const place=off.map(([dx,dy])=>({x:x+dx,y:y+dy,box:labelBox(x+dx,y+dy,a.name,font)})).find(({x:u,y:v,box:b})=>
      Math.hypot(u-x,v-y+font*.3)<=maxDistance && b.left>=limits[0]&&b.top>=limits[1]&&b.right<=limits[2]&&b.bottom<=limits[3]&&!used.some(c=>overlap(b,c)));
    if (!place) { missed.push(a); continue; }
    used.push(place.box); boxes.push(place.box);
    if (leaders && Math.hypot(place.x-x,place.y-5-y)>18) {
      const end=[Math.max(place.box.left+2,Math.min(x,place.box.right-2)),Math.max(place.box.top+3,Math.min(y,place.box.bottom-4))];
      const start=mid([x,y],end,Math.min(1,6/(Math.hypot(end[0]-x,end[1]-y)||1)));
      out.push(`<path d="M${start.join(' ')}L${end.join(' ')}" fill="none" stroke="var(--va-rule)" stroke-width="1" vector-effect="non-scaling-stroke"/>`);
    }
    const label=text(place.x,place.y,a.name,'middle',a.key,a.cls??'pa-label');
    out.push(a.traceAnchor ? label.replace('<text ',`<text data-va-trace-anchor="${x} ${y}" `) : label);
  }
  return {body:out.join(''),missed,boxes};
}
export const boxAt = ([x,y],pad=7) => ({left:x-pad,right:x+pad,top:y-pad,bottom:y+pad});
export const obstaclesOn = (a,b,pad=4) => {
  const steps = Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/5));
  return Array.from({length:steps+1},(_,i)=>boxAt(mid(a,b,i/steps),pad));
};
export function clipTrace(parts, p) {
  const out=[];
  for (const part of parts) {
    let run;
    for (let i=1;i<part.length;i++) {
      const a=part[i-1], b=part[i], dy=b[1]-a[1];
      if (Math.max(a[1],b[1])<p.t-.01 || Math.min(a[1],b[1])>p.b+.01) { run=undefined; continue; }
      const [lo,hi]=dy===0?[0,1]:[(p.t-a[1])/dy,(p.b-a[1])/dy].sort((a,b)=>a-b);
      const enter=Math.max(0,lo), exit=Math.min(1,hi);
      if (enter>exit) { run=undefined; continue; }
      const at=f=>a.map((v,k)=>v+(b[k]-v)*f);
      if (!run || enter>0) { run=[at(enter)]; out.push(run); }
      run.push(at(exit));
      if (exit<1) run=undefined;
    }
  }
  return out;
}

export const curveRecord = (key, color, name, axes, segments, dash='none') => {
  const sample=segments.find(s=>s.length>1);
  if (!sample) return '';
  const shape=`<path class="pa-mark" fill="none" stroke="${mark(color)}" stroke-width="2.5" stroke-dasharray="${dash}" d="${segments.map(s=>`M${s.map(a=>a.slice(0,2).join(' ')).join('L')}`).join(' ')}"/>`;
  const anchor=sample[Math.floor(sample.length*.72)];
  return d(shape,key,anchor,name,axes.map(([axis,unit],i)=>[axis,num(anchor[i+2]),unit]),{hue:color,trace:{axes,segments}});
};

export function labelledPoints(p, points, { hues=[], groups=[], obstacles=[], values=true, offsets, keyValues=false, leaders=false, pointNotes = true }={}) {
  const ps=points.map(o=>p.pos(o.x,o.y));
  const entries=points.map((o,i)=>({key:i,xy:ps[i],name:o.label??`Point ${i+1}`,value:coord(o.x,o.y),offsets:offsets?.[i]}));
  const axisGutter={left:0,right:p.l+2,top:p.t-9,bottom:p.b+4};
  const avoid=[...obstacles,...ps.map(a=>boxAt(a)),axisGutter];
  const named = placeLabels(p.w,p.h,entries.map(e=>({...e,name:values?`${e.name} ${e.value}`:e.name})),{obstacles:avoid,limits:[4,27,p.w-4,p.b-4],leaders,maxDistance:leaders?74:40});
  const misses = new Set(named.missed.map(o=>o.key));
  const short = placeLabels(p.w,p.h,entries.filter(e=>misses.has(e.key)),{obstacles:[...avoid,...named.boxes],limits:[4,23,p.w-4,p.b-3],maxDistance:55});
  return {body:entries.map(({key,xy,name,value})=>{
    const h=hues[key]??'blue', g=groups[key];
    return d(g?glyph(...xy,h,g.i):point(...xy,h),key,xy,name,[['Position',value],...(g?[['Group',g.name]]:[]),...info(pointNotes ? points[key].note??points[key].description : '')],{hue:h,series:g?.i});
  }).join('')+named.body+short.body,boxes:[...named.boxes,...short.boxes],keys:entries.filter(e=>keyValues || (values ? misses.has(e.key) : short.missed.some(m=>m.key===e.key))).map(e=>({...e,value:e.value,icon:groups[e.key] ? `<svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">${glyph(0,0,hues[e.key],groups[e.key].i)}</svg>` : ''}))};
}

export function partsStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return `
${s} .pa-host {container-type:inline-size; direction:ltr;}
${s} .pa-layout {margin-inline:auto;}
${s} .pa-wide {max-inline-size:840px;}
${s} .pa-medium {max-inline-size:620px;}
${s} .pa-narrow {max-inline-size:388px;}
${s} :is(.pa-medium,.pa-narrow) {display:none;}
@container (width < 730px) {${s} .pa-wide {display:none;} ${s} .pa-medium {display:block;}}
@container (width < 510px) {${s} .pa-medium {display:none;} ${s} .pa-narrow {display:block;}}
${s} .pa-plot {display:block;inline-size:100%;block-size:auto;overflow:hidden;color:var(--va-ink);}
${s} .pa-plot text {font:16px 'Inter Tight',system-ui,sans-serif;font-variant-numeric:tabular-nums lining-nums;fill:var(--va-ink);}
${s} .pa-narrow .pa-plot text {font-size:15px;}
${s} .pa-plot .va-axis text {fill:var(--va-ink-3);}
${s} .pa-plot .va-axis path {stroke:var(--va-ink-2);stroke-width:1.5;stroke-linecap:round;vector-effect:non-scaling-stroke;}
${s} .pa-plot :is(.pa-axis-title,.pa-label,.pa-ordinal) {font-weight:650;}
${s} .pa-label {paint-order:stroke;stroke:var(--va-paper-2);stroke-width:3;stroke-linejoin:round;}
${s} .pa-ordinal {paint-order:stroke;stroke:var(--va-paper-2);stroke-width:4;stroke-linejoin:round;}
${s} .pa-grid {stroke:var(--va-grid);fill:none;vector-effect:non-scaling-stroke;}
${s} :is(.pa-mark,.pa-mark *) {stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;}
${s} .pa-key {display:flex;flex-wrap:wrap;gap:4px 14px;list-style:none;margin:4px 0 10px;padding:0;}
${s} .pa-key li {display:inline-flex;align-items:center;gap:6px;min-height:26px;max-width:100%;font-size:14px;color:var(--va-ink-2);overflow-wrap:anywhere;}
${s} .pa-key li svg {flex:none;}
${s} .pa-value {font-weight:600;color:var(--va-ink);}
${s} .pa-index {display:grid;place-items:center;flex:none;width:22px;height:22px;border:1px solid var(--va-rule);border-radius:6px;font-variant-numeric:tabular-nums;}
${s} .pa-host [data-va-key-focused] {text-decoration:none; outline:2px solid var(--va-blue-mark); outline-offset:2px;}
${s} .pa-formulas {display:flex;gap:6px 20px;align-items:center;flex-wrap:wrap;margin:0 auto 8px;max-width:840px;font-size:17px;}
${s} .pa-formulas > span {display:inline-flex;gap:8px;align-items:center;}
${s} .pa-formulas math {font-family:'Source Serif 4',serif;font-size:22px;}
@media(forced-colors:active) {${s} .pa-mark {stroke:currentColor;} ${s} .pa-plot text {fill:currentColor;} ${s} .pa-grid {display:none;}}
`;
}
export { marker };
