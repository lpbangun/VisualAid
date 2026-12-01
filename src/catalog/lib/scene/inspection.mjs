import { escape } from '../../drawing.mjs';
import { boxAt, keyList, mid, obstaclesOn, partsFigure, partsStyles, text } from '../spatial/parts.mjs';
import { n } from './core.mjs';
import { widthOf } from '../quantity/chart.mjs';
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

export function badges(w,h, entries, obstacles=[], {direct=true,uniform=false}={}) {
  const used=[...obstacles], leaders=[];
  let abbreviated=false;
  const markup=entries.map(({key,xy,name,at,number,bounds,attach,maxGap=Infinity},i)=>{
    const font=w<400?15:16;
    let named=direct, label=name, width=Math.max(12,widthOf(label,font)/2+8);
    const clear=(u,v)=>u-width>=3&&u+width<=w-3&&v-12>=3&&v+12<=h-3&&!used.some(b=>u-width<b.right&&u+width>b.left&&v-12<b.bottom&&v+12>b.top);
    const edgeOf=(center,q,hw,hh)=>mid(center,q,Math.min(1,1/Math.max(Math.abs(q[0]-center[0])/hw,Math.abs(q[1]-center[1])/hh)));
    const ends=q=>{
      const start=attach??(bounds ? edgeOf(xy,q,...bounds) : xy);
      return [start,edgeOf(q,start,width,11)];
    };
    const fits=q=>clear(...q)&&Math.hypot(...ends(q).reduce(([x,y],[u,v])=>[x-u,y-v]))<=maxGap;
    const options=[...(at?[at]:[]),...Array.from({length:8},(_,step)=>Array.from({length:16},(_,k)=>{
      const a=(k%2?-(k+1)/2:k/2)*Math.PI/8, r=23+step*7;
      const [x,y]=attach??xy;
      return [x+Math.cos(a)*r,y+Math.sin(a)*r];
    })).flat()];
    const legal = () => options.map(([u,v])=>[Math.min(w-width-4,Math.max(width+4,u)),v]).filter(fits);
    let valid=named ? legal() : [];
    if (!valid.length) { abbreviated=true; named=false; label=String(number??key+1); width=12; valid=legal(); }
    // Reserve label ink and leaders from earlier entries, not their centres.
    const p=valid.find(q=>!obstaclesOn(...ends(q),1).some(a=>leaders.some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)))??valid[0];
    if (!p) return '';
    const [u,v]=p;
    used.push({left:u-width-2,right:u+width+2,top:v-12,bottom:v+12});
    const [start,edge]=ends(p);
    const leader=`<g class="pa-scene-attachment" data-va-link="${key}"><path class="pa-scene-leader" d="M${start.join(' ')}L${edge.join(' ')}"/><circle class="pa-scene-terminal" cx="${start[0]}" cy="${start[1]}" r="2.1"/></g>`;
    const rocks=obstaclesOn(start,edge,1);
    leaders.push(...rocks); used.push(...rocks);
    const backing=named ? `<rect class="pa-scene-badge" x="${u-width}" y="${v-11}" width="${2*width}" height="22" rx="6"/>` : `<circle class="pa-scene-badge" cx="${u}" cy="${v}" r="11"/>`;
    const labelBody=`<g data-va-inspect-key="${key}"${named?'':` data-va-scene-number="${key}"`}>${backing}${text(u,v+5,label,'middle',undefined,'pa-ordinal')}</g>`;
    return leader+labelBody;
  });
  return uniform&&direct&&abbreviated ? badges(w,h,entries,obstacles,{direct:false}) : markup.join('');
}
export function scenePartStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return partsStyles(id)+`
${s} .pa-scene-leader {stroke:var(--va-rule);fill:none;stroke-width:1.1;vector-effect:non-scaling-stroke;pointer-events:none;}
${s} .pa-scene-badge {fill:var(--va-paper-2);stroke:var(--va-rule);stroke-width:1;}
${s} .pa-scene-terminal {fill:var(--va-rule);stroke:var(--va-paper);stroke-width:.7;pointer-events:none;}
${s} .pa-host svg [data-va-key-focused] {outline:none;}
${s} [data-va-key-focused] .pa-scene-badge {stroke:var(--va-blue-mark);stroke-width:2;}
${s} [data-va-linked] :is(.pa-scene-terminal,.pa-scene-leader) {stroke:var(--va-blue-mark);stroke-width:1.8;}
${s} .pa-key li {padding-inline:5px;}
${s} .pa-plot .pa-ordinal {stroke:none;}
${s} .scene-plate-key {max-inline-size:650px;margin-inline:auto;}
${s} .pa-scene-face {fill:var(--va-blue-tint);stroke:var(--va-blue-mark);stroke-width:1.5;vector-effect:non-scaling-stroke;}
${s} .pa-scene-meta {font-size:14px;margin-block:4px 8px;color:var(--va-ink-3);}
`;
}
export const sceneKeys = (entries, callouts) => keyList(entries.map(({key,name,value},i)=>({key,name,value,badge:callouts===undefined||callouts.includes(`data-va-scene-number="${key}"`)?i+1:undefined})),'scene-plate-key');
export const noteLine = note => note ? `<p class="pa-scene-meta">${escape(note)}</p>` : '';
export { boxAt, obstaclesOn };
