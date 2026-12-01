import { escape } from '../../drawing.mjs';
import { chip, diagram, link, palette, part, stylesFor, svgPlot } from './inspection.mjs';
import { operandEdge, relationNotes, relationOperand } from '../relation-drawing.mjs';
import { widthOf } from '../quantity/chart.mjs';

const xy = (a,r) => [180+r*.79*Math.cos(a),235+r*Math.sin(a)];
const fmt = p => p.map(n=>+n.toFixed(3)).join(' ');
export function ringDiagram(steps, captions, relationMarks = []) {
  const r=158, d=2*Math.PI/steps.length, angle=i=>d*i-Math.PI/2;
  const halfW=53, halfH=22, height=470, width=360;
  const restart=relationMarks.find(r=>r.type==='cause'&&r.a.row===steps.length&&r.b.row===1);
  const top=restart?-27:0;
  const boxes=steps.map((_,i)=>xy(angle(i),r));
  const color=palette(0,1);
  const labelBoxes=[], tips=[], keyed=new Set();
  const arcs=steps.map((s,i)=>{
    const a=angle(i), b=a+d, start=boxes[i], end=boxes[(i+1)%steps.length];
    const outside=(p,[x,y])=>Math.abs(p[0]-x)>=halfW||Math.abs(p[1]-y)>=halfH;
    const border=(from,to,center)=>{
      let inside=from,out=to;
      for(let j=0;j<24;j++){const m=(inside+out)/2;if(outside(xy(m,r),center))out=m;else inside=m;}
      return out;
    };
    const mid=(a+b)/2,u=border(a,mid,start),v=border(b,mid,end),key=`arc-${i}`;
    const tip=xy(v,r),t=[-.79*Math.sin(v), Math.cos(v)],n=[-t[1],t[0]];
    const triangle=[tip,[tip[0]-9*t[0]+4*n[0],tip[1]-9*t[1]+4*n[1]],[tip[0]-9*t[0]-4*n[0],tip[1]-9*t[1]-4*n[1]]];
    const [x,y]=xy((u+v)/2,r);
    const samples=Array.from({length:37},(_,j)=>xy(u+j*(v-u)/36,r));
    return {s,i,key,x,y,tip,triangle,u,samples};
  });
  const paths=arcs.slice().sort((a,b)=>Number(relationMarks.some(r=>r.type==='cause'&&r.a.row===b.i+1))-Number(relationMarks.some(r=>r.type==='cause'&&r.a.row===a.i+1))).map(({s,i,key,x,y,tip,triangle,u,samples})=>{
    const fits=(cx,cy,w,h)=>cx-w/2>=3 && cx+w/2<=width-3 && cy-h/2>=3 && cy+h/2<=height-3 &&
      !arcs.some(arc=>arc.samples.some(([px,py])=>Math.abs(cx-px)<w/2+8 && Math.abs(cy-py)<h/2+8)) &&
      !boxes.some(([nx,ny])=>Math.abs(cx-nx)<halfW+w/2+7 && Math.abs(cy-ny)<halfH+h/2+7) &&
      !labelBoxes.some(b=>Math.abs(cx-b.cx)<(w+b.w)/2+6 && Math.abs(cy-b.cy)<(h+b.h)/2+6);
    let label=captions[i];
    const cause=relationMarks.find(r=>r.type==='cause'&&r.a.row===i+1);
    const words=label.split(' ');
    const widths = [...new Set((cause?[160,185,210,140]:[120,100,150,85,168]).map(w=>Math.ceil(Math.max(...words.map(word=>widthOf(word,16)+10),Math.min(w,widthOf(label,16)+15)))))];
    const lead = (cx,cy,w,h) => [Math.max(cx-w/2,Math.min(cx+w/2,x)),Math.max(cy-h/2,Math.min(cy+h/2,y))];
    function locally([cx,cy],w,h) {
      if (!fits(cx,cy,w,h)) return false;
      if (cause && (cx-180)*(x-180)<0) return false;
      const [tx,ty]=lead(cx,cy,w,h), n=Math.hypot(tx-x,ty-y);
      if (n>(cause?105:44)) return false;
      for (let j=1;j<=10;j++) {
        const px=x+(tx-x)*j/10, py=y+(ty-y)*j/10;
        if (boxes.some(([nx,ny])=>Math.abs(nx-px)<halfW+4 && Math.abs(ny-py)<halfH+4) ||
          arcs.some(arc=>arc.i!==i && arc.samples.some(([ax,ay])=>Math.hypot(ax-px,ay-py)<6))) return false;
      }
      return true;
    }
    const candidates=Array.from({length:60},(_,i)=>3+i*6).flatMap(cx=>Array.from({length:78},(_,j)=>4+j*6).map(cy=>[cx,cy]));
    // Reserve the top-left margin for the restart. Interior captions
    // cannot then make the return trigger look like part of another arc.
    let match=cause && cause===restart ? {position:[84,top+51],w:154,h:44,score:-1} : undefined;
    for (const w of widths) {
      let lines=1, line='';
      for (const word of words) {
        if (line && widthOf(`${line} ${word}`,16)>w-10) {lines++;line=word;}
        else line=`${line} ${word}`.trimStart();
      }
      const h=Math.max(27,lines*18+8);
      for (const position of candidates) {
        const [cx,cy]=position,[tx,ty]=lead(cx,cy,w,h);
        const score=Math.hypot(tx-x,ty-y)+.4*Math.hypot(cx-x,cy-y)+(cause?30:9)*lines;
        if ((!match || score<match.score) && locally(position,w,h)) match={position,w,h,score};
      }
    }
    if (!match) {
      keyed.add(i); label=String(i+1);
      const position=candidates.filter(p=>locally(p,24,24)).sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y))[0];
      match={position,w:24,h:24};
    }
    const {position,w,h}=match;
    const [cx,cy]=position ?? [x,y];
    if (position) labelBoxes.push({cx,cy,w,h});
    const tx=Math.max(cx-w/2,Math.min(cx+w/2,x)),ty=Math.max(cy-h/2,Math.min(cy+h/2,y));
    const len=Math.hypot(tx-x,ty-y)||1;
    const leader=position && len>5 ? `<line class="ring-leader${cause?' va-rel-stroke':''}"${cause?' data-va-rel-leader':''} x1="${x}" y1="${y}" x2="${tx}" y2="${ty}"/>` : '';
    tips.push(`<path class="ring-tip${cause?' va-rel-dot':''}" ${link(key)} d="M${triangle.map(fmt).join(' L')}Z"/>`);
    return part(`<path class="ring-arc${cause?' va-rel-stroke va-rel-strong':''}"${cause?' data-va-relation="cause"':''} d="M${fmt(xy(u,r))} A${r*.79} ${r} 0 0 1 ${fmt(tip)}"/>`,key,cause?'Transition':captions[i], [['',cause?.text ?? `${s.label} → ${steps[(i+1)%steps.length].label}`]],{x,y,route:samples,order:2*i+1,readoutOnly:true,...(cause&&{omitSwatch:true,relationMark:true})})+
      (position?`${leader}<foreignObject x="${cx-w/2}" y="${cy-h/2}" width="${w}" height="${h}"><div class="ring-label${cause&&!keyed.has(i)?' va-rel-label':''}" ${link(key)}>${escape(label)}</div></foreignObject>`:'');
  }).join('');
  const nodes=steps.map(({label,description},i)=>{
    const [x,y]=boxes[i],key=`node-${i}`;
    const marks=relationOperand(relationMarks,i).filter(r=>r.type==='landmark');
    return part(`<rect class="ring-part${marks.length?' va-rel-outline':''}"${operandEdge(marks)} x="${x-halfW}" y="${y-halfH}" width="${2*halfW}" height="${2*halfH}" rx="6"/>`,key,label,[['',description]],{x,y,order:2*i,readoutOnly:true})+
      `<foreignObject x="${x-halfW+6}" y="${y-halfH+2}" width="${2*halfW-12}" height="${2*halfH-4}"><div class="ring-name" ${link(key)}><bdi>${escape(label)}</bdi></div></foreignObject>`;
  }).join('');
  const key=steps.map(({label},i)=>keyed.has(i) ?`<li class="diagram-key-row" ${link(`arc-${i}`)}>${chip(color,i+1)}<div><strong><bdi>${escape(captions[i])}</bdi></strong><div class="ring-route"><bdi>${escape(label)} → ${escape(steps[(i+1)%steps.length].label)}</bdi></div></div></li>` : '').join('');
  return diagram(`<div class="ring-sheet"><svg ${svgPlot} class="p-figure ring-diagram" viewBox="0 ${top} ${width} ${height-top}" aria-hidden="true">${paths}${nodes}<g data-va-arrowheads>${tips.join('')}</g></svg>${key ? `<ol class="diagram-key ring-key" aria-label="Cycle transitions">${key}</ol>` : ''}${relationNotes(relationMarks.filter(r=>r.type==='landmark'))}</div>`, 'Inspect phases and transitions');
}
export const ringStyles = id => {
  const s=`[data-va-kind="${id}"]`;
  return `
${s} .diagram-inspection { max-inline-size:790px; }
${s} .ring-sheet { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); align-items:center; gap:16px; }
${s} .ring-diagram { display:block; inline-size:100%; block-size:auto; max-inline-size:440px; margin:auto; }
${s} .ring-arc:not(.va-rel-stroke) { fill:none; stroke:var(--va-blue-ink); stroke-width:2; stroke-linecap:round; pointer-events:stroke; }
${s} .ring-tip:not(.va-rel-dot) { fill:var(--va-blue-ink); }
${s} .ring-leader { pointer-events:none; }
${s} .ring-leader:not(.va-rel-stroke) { stroke:var(--va-rule); stroke-width:1; }
${s} .ring-part { fill:var(--va-blue-tint); stroke:var(--va-blue-mark); stroke-width:1.4; }
${s} :is(.ring-name,.ring-label) { display:grid; place-content:center; text-align:center; block-size:100%; font:650 16px/1.2 var(--va-sans); overflow-wrap:anywhere; }
${s} .ring-label { border:1px solid var(--va-rule); border-radius:5px; background:var(--va-paper); }
${s} .ring-route { color:var(--va-ink-3); }
${s} .ring-sheet:not(:has(.ring-key)) { grid-template-columns:1fr; }
${s} .ring-label { box-sizing:border-box; font-size:14px; line-height:1.15; padding-inline:4px; overflow-wrap:normal; }
${s} .ring-sheet .ring-key { grid-template-columns:1fr; margin:0; }
@media (forced-colors:active) { ${s} :is(.ring-arc,.ring-part) { stroke:currentColor; } ${s} .ring-tip { fill:currentColor; } }
`;
};
