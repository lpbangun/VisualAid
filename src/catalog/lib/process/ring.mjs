import { escape } from '../../drawing.mjs';
import { chip, diagram, link, palette, part, stylesFor, svgPlot } from './inspection.mjs';

const xy = (a,r) => [168+r*Math.cos(a),154+r*Math.sin(a)];
const fmt = p => p.map(n=>+n.toFixed(3)).join(' ');
export function ringDiagram(steps, captions) {
  const r=112, d=2*Math.PI/steps.length, angle=i=>d*i-Math.PI/2;
  const boxes=steps.map((_,i)=>xy(angle(i),r));
  const color=palette(0,1);
  const paths=steps.map((s,i)=>{
    const a=angle(i), b=a+d, start=boxes[i], end=boxes[(i+1)%steps.length];
    const outside=(p,[x,y])=>Math.abs(p[0]-x)>=54||Math.abs(p[1]-y)>=23;
    const border=(from,to,center)=>{
      let inside=from,out=to;
      for(let j=0;j<24;j++){const m=(inside+out)/2;if(outside(xy(m,r),center))out=m;else inside=m;}
      return out;
    };
    const mid=(a+b)/2,u=border(a,mid,start),v=border(b,mid,end),key=`arc-${i}`;
    const tip=xy(v,r),t=[-Math.sin(v), Math.cos(v)],n=[-t[1],t[0]];
    const triangle=[tip,[tip[0]-9*t[0]+4*n[0],tip[1]-9*t[1]+4*n[1]],[tip[0]-9*t[0]-4*n[0],tip[1]-9*t[1]-4*n[1]]];
    const [x,y]=xy((u+v)/2,r),[tx,ty]=xy(mid,r+27);
    const samples=Array.from({length:19},(_,j)=>xy(u+j*(v-u)/18,r));
    return part(`<path class="ring-arc" d="M${fmt(xy(u,r))} A${r} ${r} 0 0 1 ${fmt(tip)}"/>`,key,captions[i], [['From',s.label],['To',steps[(i+1)%steps.length].label]],{x,y,route:samples,order:2*i+1})+
      `<path class="ring-tip" ${link(key)} d="M${triangle.map(fmt).join(' L')}Z"/><foreignObject x="${tx-11}" y="${ty-11}" width="22" height="22"><div class="ring-label" ${link(key)}>${i+1}</div></foreignObject>`;
  }).join('');
  const nodes=steps.map(({label,description},i)=>{
    const [x,y]=boxes[i],key=`node-${i}`;
    return part(`<rect class="ring-part" x="${x-54}" y="${y-23}" width="108" height="46" rx="6"/>`,key,label,[['Description',description]],{x,y,order:2*i})+
      `<foreignObject x="${x-49}" y="${y-22}" width="98" height="44"><div class="ring-name" ${link(key)}><bdi>${escape(label)}</bdi></div></foreignObject>`;
  }).join('');
  const key=steps.map(({label},i)=>`<li class="diagram-key-row" ${link(`arc-${i}`)}>${chip(color,i+1)}<div><strong><bdi>${escape(captions[i])}</bdi></strong><div class="ring-route"><bdi>${escape(label)} → ${escape(steps[(i+1)%steps.length].label)}</bdi></div></div></li>`).join('');
  return diagram(`<div class="ring-sheet"><svg ${svgPlot} class="p-figure ring-diagram" viewBox="0 0 336 308" aria-hidden="true">${paths}${nodes}</svg><ol class="diagram-key ring-key" aria-label="Cycle transitions">${key}</ol></div>`, 'Inspect phases and transitions');
}
export const ringStyles = id => {
  const s=`[data-va-kind="${id}"]`;
  return `
${s} .diagram-inspection { max-inline-size:790px; }
${s} .ring-sheet { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); align-items:center; gap:16px; }
${s} .ring-diagram { display:block; inline-size:100%; block-size:auto; max-inline-size:400px; margin:auto; }
${s} .ring-arc { fill:none; stroke:var(--va-blue-ink); stroke-width:2; stroke-linecap:round; pointer-events:stroke; }
${s} .ring-tip { fill:var(--va-blue-ink); }
${s} .ring-part { fill:var(--va-blue-tint); stroke:var(--va-blue-mark); stroke-width:1.4; }
${s} :is(.ring-name,.ring-label) { display:grid; place-content:center; text-align:center; block-size:100%; font:650 16px/1.2 var(--va-sans); overflow-wrap:anywhere; }
${s} .ring-label { border:1px solid var(--va-rule); border-radius:5px; background:var(--va-paper); }
${s} .ring-route { color:var(--va-ink-3); }
${s} .ring-sheet .ring-key { grid-template-columns:1fr; margin:0; }
@media (forced-colors:active) { ${s} :is(.ring-arc,.ring-part) { stroke:currentColor; } ${s} .ring-tip { fill:currentColor; } }
`;
};
