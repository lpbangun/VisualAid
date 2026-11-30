import { escape } from '../../drawing.mjs';
import { boxAt, keyList, mid, obstaclesOn, partsFigure, partsStyles, text } from '../spatial/parts.mjs';
import { n } from './core.mjs';
export { d, info, colors, mark, tint, point, stroke, vector, lineSample, keyList, text, mid } from '../spatial/parts.mjs';
export { mount } from '../inspect.mjs';

// The drawing keeps its authored coordinates. Badges are solved and drawn in
// viewBox pixels so the phone plate doesn't shrink the text with the diagram.
export function plate(W,H, title, draw) {
  return partsFigure(w=>{
    const width=Math.min(w-24,w<400?280:565), scale=width/W, ox=(w-width)/2, oy=20;
    const h=Math.ceil(H*scale)+40;
    const xy=([x,y])=>[n(ox+x*scale),n(oy+y*scale)];
    const group=body=>`<g transform="translate(${ox} ${oy}) scale(${scale})">${body}</g>`;
    const result=draw({w,h,xy,group,scale});
    return {h,...result};
  },{title});
}

export function badges(w,h, entries, obstacles=[], {direct=true}={}) {
  const used=[...obstacles], leaders=[];
  const markup=entries.map(({key,xy,name,at,number,bounds},i)=>{
    const font=w<400?15:16;
    let named=direct, label=name, width=Math.max(12,label.length*font*.55/2+5);
    const clear=(u,v)=>u-width>=3&&u+width<=w-3&&v-12>=3&&v+12<=h-3&&!used.some(b=>u-width<b.right&&u+width>b.left&&v-12<b.bottom&&v+12>b.top);
    const options=[...(at?[at]:[]),...Array.from({length:5},(_,step)=>Array.from({length:16},(_,k)=>{
      const a=(k%2?-(k+1)/2:k/2)*Math.PI/8, r=23+step*7;
      return [xy[0]+Math.cos(a)*r,xy[1]+Math.sin(a)*r];
    })).flat()];
    let valid=named ? options.filter(([u,v])=>clear(u,v)) : [];
    if (!valid.length) { named=false; label=String(number??i+1); width=12; valid=options.filter(([u,v])=>clear(u,v)); }
    // Keep a badge out of other leaders and avoid adding a crossing leader.
    const p=valid.find(q=>!obstaclesOn(mid(xy,q,.38),q,1).some(a=>leaders.some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)))??valid[0];
    if (!p) return '';
    const [u,v]=p;
    used.push({left:u-width-2,right:u+width+2,top:v-12,bottom:v+12});
    const edgeOf=(center,q,hw,hh)=>mid(center,q,Math.min(1,1/Math.max(Math.abs(q[0]-center[0])/hw,Math.abs(q[1]-center[1])/hh)));
    const edge=edgeOf(p,xy,width,10);
    const start=bounds ? edgeOf(xy,p,...bounds) : xy;
    const leader=`<path class="pa-scene-leader" d="M${start.join(' ')}L${edge.join(' ')}"/><circle class="pa-scene-terminal" cx="${start[0]}" cy="${start[1]}" r="2.1"/>`;
    const rocks=obstaclesOn(start,edge,1);
    leaders.push(...rocks); used.push(...rocks);
    const backing=named ? `<rect class="pa-scene-badge" x="${u-width}" y="${v-11}" width="${2*width}" height="22" rx="6"/>` : `<circle class="pa-scene-badge" cx="${u}" cy="${v}" r="11"/>`;
    const labelBody=`<g data-va-inspect-key="${key}">${backing}${text(u,v+5,label,'middle',undefined,'pa-ordinal')}</g>`;
    return leader+labelBody;
  });
  return markup.join('');
}
export function scenePartStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return partsStyles(id)+`
${s} .pa-scene-leader {stroke:var(--va-rule);fill:none;stroke-width:1.1;vector-effect:non-scaling-stroke;pointer-events:none;}
${s} .pa-scene-badge {fill:var(--va-paper-2);stroke:var(--va-rule);stroke-width:1;}
${s} .pa-scene-terminal {fill:var(--va-rule);stroke:var(--va-paper);stroke-width:.7;pointer-events:none;}
${s} .pa-host svg [data-va-key-focused] {outline:none;}
${s} [data-va-key-focused] .pa-scene-badge {stroke:var(--va-blue-mark);stroke-width:2;}
${s} .pa-key li {padding-inline:5px;}
${s} .pa-plot .pa-ordinal {stroke:none;}
${s} .scene-plate-key {max-inline-size:650px;margin-inline:auto;}
${s} .pa-scene-face {fill:var(--va-blue-tint);stroke:var(--va-blue-mark);stroke-width:1.5;vector-effect:non-scaling-stroke;}
${s} .pa-scene-meta {font-size:14px;margin-block:4px 8px;color:var(--va-ink-3);}
`;
}
export const sceneKeys = entries => keyList(entries.map(({key,name,value},i)=>({key,name,value,badge:i+1})),'scene-plate-key');
export const noteLine = note => note ? `<p class="pa-scene-meta">${escape(note)}</p>` : '';
export { boxAt, obstaclesOn };
