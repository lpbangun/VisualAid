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

export function badges(w,h, entries, obstacles=[], {direct=false}={}) {
  const used=[...obstacles], leaders=[];
  const markup=entries.map(({key,xy,name,at,number},i)=>{
    const label=direct?name:String(number??i+1), font=w<400?15:16;
    const width=direct?Math.max(12,label.length*font*.57/2+3):11;
    const clear=(u,v)=>u-width>=3&&u+width<=w-3&&v-12>=3&&v+12<=h-3&&!used.some(b=>u-width<b.right&&u+width>b.left&&v-12<b.bottom&&v+12>b.top);
    const options=[...(at?[at]:[]),...Array.from({length:5},(_,step)=>Array.from({length:16},(_,k)=>{
      const a=(k%2?-(k+1)/2:k/2)*Math.PI/8, r=23+step*7;
      return [xy[0]+Math.cos(a)*r,xy[1]+Math.sin(a)*r];
    })).flat()];
    const valid=options.filter(([u,v])=>clear(u,v));
    // Keep a badge out of other leaders and avoid adding a crossing leader.
    const p=valid.find(q=>!obstaclesOn(mid(xy,q,.38),q,1).some(a=>leaders.some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)))??valid[0];
    if (!p) return '';
    const [u,v]=p;
    used.push({left:u-width-2,right:u+width+2,top:v-12,bottom:v+12});
    const d=Math.hypot(xy[0]-u,xy[1]-v)||1;
    const edge=mid(p,xy,Math.min(1,(direct?Math.min(width,13):10)/d));
    const start=mid(xy,p,Math.min(.65,3/d));
    const leader=`<path class="pa-scene-leader" d="M${start.join(' ')}L${edge.join(' ')}"/>`;
    const rocks=obstaclesOn(start,edge,1);
    leaders.push(...rocks); used.push(...rocks);
    const labelBody=direct?text(u,v+5,label,'middle',key,'pa-label'):`<g data-va-inspect-key="${key}"><circle class="pa-scene-badge" cx="${u}" cy="${v}" r="10"/>${text(u,v+5,label,'middle',key,'pa-ordinal')}</g>`;
    return leader+labelBody;
  });
  return markup.join('');
}
export function scenePartStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return partsStyles(id)+`
${s} .pa-scene-leader {stroke:var(--va-rule);fill:none;stroke-width:1.1;vector-effect:non-scaling-stroke;pointer-events:none;}
${s} .pa-scene-badge {fill:var(--va-paper-2);stroke:var(--va-rule);stroke-width:1;}
${s} [data-va-key-focused] .pa-scene-badge {stroke:var(--va-blue-mark);stroke-width:2;}
${s} .pa-plot .pa-ordinal {stroke:none;}
${s} .scene-plate-key {max-inline-size:650px;margin-inline:auto;}
${s} .pa-scene-face {fill:var(--va-blue-tint);stroke:var(--va-blue-mark);stroke-width:1.5;vector-effect:non-scaling-stroke;}
${s} .pa-scene-meta {font-size:14px;margin-block:4px 8px;color:var(--va-ink-3);}
`;
}
export const sceneKeys = entries => keyList(entries.map(({key,name,value},i)=>({key,name,value,badge:i+1})),'scene-plate-key');
export const noteLine = note => note ? `<p class="pa-scene-meta">${escape(note)}</p>` : '';
export { boxAt, obstaclesOn };
