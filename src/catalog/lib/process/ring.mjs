import { escape } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from './figure-type.mjs';

const xy = (angle, radius) => [210+radius*Math.cos(angle), 200+radius*Math.sin(angle)];
const fmt = p => p.map(n=>+n.toFixed(3)).join(' ');
export function ringDiagram(steps, captions) {
  const r=135, d=2*Math.PI/steps.length, angle=i=>d*i-Math.PI/2;
  const positions = steps.map((_,i)=>xy(angle(i),r));
  const paths = steps.map((_,i)=>{
    const a=angle(i), b=a+d, start=positions[i], end=positions[(i+1)%steps.length];
    const outside=(p,[x,y])=>Math.abs(p[0]-x)>=45 || Math.abs(p[1]-y)>=22;
    const border = (from,to,center)=> {
      let inAt=from,outAt=to;
      for(let j=0;j<20;j++){const mid=(inAt+outAt)/2;if(outside(xy(mid,r),center))outAt=mid;else inAt=mid;}
      return outAt;
    };
    const s=border(a,(a+b)/2,start), e=border(b,(a+b)/2,end);
    const arc=xy(e,r), tangent=[-Math.sin(e),Math.cos(e)], normal=[-tangent[1],tangent[0]];
    const tip=[arc,[arc[0]-9*tangent[0]+4*normal[0],arc[1]-9*tangent[1]+4*normal[1]],[arc[0]-9*tangent[0]-4*normal[0],arc[1]-9*tangent[1]-4*normal[1]]];
    return `<path class="ring-arc" d="M ${fmt(xy(s,r))} A ${r} ${r} 0 0 1 ${fmt(arc)}"/><path class="ring-tip" d="M ${tip.map(fmt).join('L')}Z"/>`;
  }).join('');
  const names = steps.map((s,i)=> {
    const [x,y]=positions[i];
    return `<rect class="ring-part" x="${x-45}" y="${y-22}" width="90" height="44" rx="5"/><foreignObject x="${x-42}" y="${y-21}" width="84" height="42"><div class="ring-name">${escape(s.label)}</div></foreignObject>`;
  }).join('');
  const occupied=positions.map(([x,y])=>[x-45,y-22,90,44]);
  const overlaps=([x,y,w,h],[a,b,u,v])=>x<a+u+3&&a<x+w+3&&y<b+v+3&&b<y+h+3;
  const labels = captions.map((label,i)=>{
    if (label.length>30) return '';
    const t=angle(i)+d/2, [ax,ay]=xy(t,r);
    const w = Math.min(133,Math.max(50,label.length*7.3+8));
    const rows = label.length*7.3+8>w ? 2 : 1, h=rows*17+5;
    const candidates=(Math.abs(Math.sin(t))>.55 ? [178,165,100,70,55] : [90,78,62,53,168]).flatMap(radius=>{
      const [x,y]=xy(t,radius), side=Math.sign(Math.cos(t)), up=Math.sign(Math.sin(t));
      return [[0,0],[side*30,0],[side*36,up*16],[side*24,up*28],[0,up*26]].map(([dx,dy])=>[x+dx-w/2,y+dy-h/2,w,h]);
    });
    const clearsArc = ([x,y,w,h]) => {
      const closest=Math.hypot(Math.max(x-210,210-(x+w),0),Math.max(y-200,200-(y+h),0));
      const furthest=Math.max(...[x,x+w].flatMap(a=>[y,y+h].map(b=>Math.hypot(a-210,b-200))));
      return closest>r+3 || furthest<r-3;
    };
    const box=candidates.find(b=>b[0]>=4&&b[1]>=5&&b[0]+w<=416&&b[1]+h<=395&&clearsArc(b)&&!occupied.some(a=>overlaps(a,b)));
    if(!box) return '';
    occupied.push(box);
    const [x,y]=box, tx=Math.max(x,Math.min(x+w,ax)),ty=Math.max(y,Math.min(y+h,ay));
    return `<path class="ring-tick" d="M${fmt([ax,ay])}L${fmt([tx,ty])}"/><foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><div class="ring-label">${escape(label)}</div></foreignObject>`;
  }).join('');
  return `<div class="ring-sheet"><svg class="p-figure ring-diagram" viewBox="0 0 420 400" width="420" height="400" aria-hidden="true" focusable="false">${paths}${labels}${names}</svg><ol aria-label="Cycle phases and transitions">${steps.map((s,i)=>`<li><strong><bdi>${escape(s.label)}</bdi></strong><p>${escape(s.description)}</p><span class="ring-transfer">→ <bdi>${escape(captions[i])}</bdi></span></li>`).join('')}</ol></div>`;
}
export const ringStyles = id => {
  const s=`[data-va-kind="${id}"]`;
  return `
${s} .ring-sheet { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr)); gap:12px; align-items:center; background:var(--va-paper-2); border:1px solid var(--va-grid); border-radius:8px; }
${s} .ring-diagram { display:block; inline-size:100%; block-size:auto; max-inline-size:540px; margin:auto; }
${s} .ring-arc, ${s} .ring-tick { fill:none; stroke:var(--va-hue-ink); stroke-width:2.1; }
${s} .ring-tick { stroke:var(--va-rule); stroke-width:1; }
${s} .ring-tip { fill:var(--va-hue-ink); }
${s} .ring-part { fill:var(--va-paper); stroke:var(--va-hue-mark); stroke-width:1.5; }
${s} :is(.ring-name,.ring-label) { display:grid; align-content:center; text-align:center; block-size:100%; }
${s} .ring-name { font:${titleFace(16)}; line-height:1.12; }
${s} .ring-label { background:var(--va-paper-2); color:var(--va-hue-ink); font:${titleFace(15)}; line-height:1.1; }
${s} .ring-sheet ol { list-style:none; margin:0; padding:8px; display:grid; gap:5px; }
${s} .ring-sheet li { border-block-start:1px solid var(--va-grid); padding:6px; background:var(--va-paper); font:${readingFace(14)}; }
${s} .ring-sheet li strong { font:${titleFace(17)}; }
${s} .ring-sheet li p { margin:2px 0; }
${s} .ring-transfer { font:${labelFace()}; color:var(--va-hue-ink); }
@media (forced-colors:active) { ${s} :is(.ring-arc,.ring-tick,.ring-part) { stroke:currentColor; } ${s} .ring-tip { fill:currentColor; } }`;
};
