import { escape, formatValue } from '../drawing.mjs';
import { datum, inspectPart } from './inspect.mjs';

const e=escape;
export const relationValue=(n,unit='1')=>{
  const singular={points:'point',siblings:'sibling',visits:'visit',portions:'portion',leaves:'leaf',wedges:'wedge',eighths:'eighth'};
  if (Math.abs(n)===1 && Object.hasOwn(singular,unit)) unit=singular[unit];
  const compact=Number(n.toPrecision(12));
  if (unit==='$') return `${compact<0?'−':''}$${Math.abs(compact)}`;
  return formatValue(compact,unit==='count'?'1':unit).replace(/^-/,'−');
};
const number=relationValue;
const cell=(p,unit,extra='')=>`<span class="va-rel-cell${extra ? ` ${extra}` : ''}"><bdi>${e(p.name)}</bdi>${p.seriesName ? `<small><bdi>${e(p.seriesName)}</bdi></small>` : ''}${Number.isFinite(p.value) ? `<strong>${e(number(p.value,unit))}</strong>` : ''}</span>`;
const stamp=r=>({key:r.key,name:names[r.type],hue:'blue',rows:[['',r.text]],readoutOnly:true,omitSwatch:true});
export const relationLabel = r => r.label && r.type!=='landmark' ? `${r.label} · ${r.short}` : r.type==='reference' && !r.label ? `Reference ${r.short}` : r.short;
export const operandName = p => `${p.name}${p.seriesName ? ` (${p.seriesName})` : ''}`;
export const relationEnds = r => [r.a,r.b].filter(Boolean).map(operandName).join(r.type==='comparison'?' ↔ ':' → ');
export const selectedOperands = r => r.points?.filter(p=>r.type!=='exclude'||p.excluded) ?? [r.a,r.b].filter(Boolean);
export const relationOperand = (marks,row,series=0) => marks?.filter(r=>r.type!=='reference' && selectedOperands(r).some(p=>p.row===row+1 && (p.series??r.series)===series)) ?? [];
export function relationPart(r, label=relationLabel(r)) {
  return `<span class="va-rel-label" data-va-relation="${r.type}" ${inspectPart({...stamp(r),order:1e9,relationMark:true})}><bdi>${e(label)}</bdi></span>`;
}
export const operandEdge = marks => marks.length ? ` data-va-rel-operand="${marks.map(r=>r.key).join(' ')}"` : '';
export const relationNotes = marks => (marks??[]).map(r=>relationPart(r, `${relationEnds(r)?`${relationEnds(r)} · `:''}${relationLabel(r)}`)).join(' ');
const names={difference:'Difference',comparison:'Comparison',ratio:'Ratio',increment:'Step increments',slope:'Secant',landmark:'Landmark',reference:'Reference',exclude:'Ruled-out range',group:'Grouped parts',cause:'Transition',derivation:'Derivation','paired-scale':'Paired scales'};

export function relationScales(r) {
  const {original,transformed}=r;
  return `<div class="va-rel-inline">${relationPart(r)}<div class="va-rel-scales">${[original,transformed].map(s=>{
    const lo=Math.min(0,...s.list.map(p=>p.value)),hi=Math.max(0,...s.list.map(p=>p.value));
    const first=s.list[0].x,last=s.list.at(-1).x;
    const y=v=>64-52*(v-lo)/(hi-lo||1), x=i=>12+(s.list[i].x-first)*296/(last-first);
    return `<div><strong>${e(s.title)}</strong><svg viewBox="0 0 320 72" aria-hidden="true" class="va-rel-scale"><path class="va-rel-stroke va-rel-guide" d="M12 ${y(0)}H308"/><polyline class="va-rel-stroke" points="${s.list.map((p,i)=>`${x(i)},${y(p.value)}`).join(' ')}"/>${s.list.map((p,i)=>`<circle class="va-rel-dot" cx="${x(i)}" cy="${y(p.value)}" r="3.5"/>`).join('')}</svg><div class="va-rel-chain">${s.list.map(p=>cell(p,s.unit)).join('')}</div></div>`;
  }).join('')}</div></div>`;
}
export const renderWithRelations = (kind,module,spec,ctx) => {
  const body=module.render(spec,ctx);
  // A capability fallback does not pretend to replay missing geometry.
  return spec.relationTracks?.length ? `${body}<ul class="va-rel-fallback" aria-label="Verified relations">${spec.relationTracks.map(r=>`<li data-va-relation="${r.type}">${e(r.text)}</li>`).join('')}</ul>` : body;
};

const coord=n=>Number(n.toFixed(3));
export const secantCorner=(a,b)=>a[1]<=b[1]?[b[0],a[1]]:[a[0],b[1]];

export function relationPath(r, ps, emphasized=false) {
  const points=ps.map(p=>p.map(coord));
  const [x,y]=points[Math.floor(points.length/2)];
  return datum(`<polyline class="va-rel-stroke${emphasized?' va-rel-strong':''}" data-va-relation="${r.type}" data-va-inspect-obstacle points="${points.map(p=>p.join(',')).join(' ')}"/>`,
    {...stamp(r),x,y,order:1e9,route:points,relationMark:true});
}
export const ring = ([x,y],radius=8)=>Array.from({length:13},(_,i)=>[x+Math.cos(i*Math.PI/6)*radius,y+Math.sin(i*Math.PI/6)*radius]);
export const segmentDistance=([x,y],[a,b],[c,d])=>{
  const u=c-a, v=d-b, t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)));
  return Math.hypot(x-a-t*u,y-b-t*v);
};
// Open only the part of a ring that would strike a neighbouring datum.
export function clearRing(center, radius, neighbors, clearance=6.9) {
  const ps=ring(center,radius).slice(0,-1), arcs=[];
  let run=[];
  for (let i=0;i<ps.length;i++) {
    const a=ps[i], b=ps[(i+1)%ps.length];
    if (neighbors.every(q=>segmentDistance(q,a,b)>clearance)) {
      if (!run.length) { run=[a]; arcs.push(run); }
      run.push(b);
    } else run=[];
  }
  if (arcs.length>1 && arcs[0][0]===arcs.at(-1).at(-1)) arcs[0]=[...arcs.pop(),...arcs[0].slice(1)];
  return arcs;
}
const measure = s => [...s].reduce((w,c)=>w+(/[ilI.,: ]/.test(c)?4.4:/[A-ZMW×−]/u.test(c)?10:7.7),14);
export function relationChip(r, label, x, y, width, leader='', wrapWidth=width) {
  const lines=[];
  for (const segment of label.split('\n')) {
    let line='';
    for (const word of segment.split(/\s+/u)) {
      if(line && measure(`${line} ${word}`)>wrapWidth) {lines.push(line);line='';}
      line += `${line?' ':''}${word}`;
    }
    lines.push(line);
  }
  const w=Math.min(width,Math.max(...lines.map(measure))), height=lines.length*17+6;
  const left=Math.max(2,Math.min(width+2-w,x-w/2));
  return {width:w,height,left,html:`<g class="va-rel-label" data-va-link="${r.key}">${leader}<rect x="${coord(left)}" y="${y}" width="${coord(w)}" height="${height}" rx="4"/>${lines.map((s,i)=>`<text x="${coord(left+w/2)}" y="${coord(y+16+i*17)}" text-anchor="middle" data-va-axis-label>${e(s)}</text>`).join('')}</g>`};
}

export const namedRelation = r => [r.type==='reference'?'':relationEnds(r),relationLabel(r)].filter(Boolean).join(' · ');
export const relationLeader = (a,b,...rest) => `<path class="va-rel-stroke" data-va-rel-leader data-va-inspect-obstacle d="M${[a,b,...rest].map(p=>p.map(coord).join(' ')).join('L')}"/>`;
export function railChip(r, label, x, y, width, anchor, wrapWidth=width-4) {
  const box=relationChip(r,label,x,y,width-4,'',wrapWidth);
  const target=[Math.max(box.left,Math.min(box.left+box.width,anchor[0])),Math.max(y,Math.min(y+box.height,anchor[1]))];
  return relationChip(r,label,x,y,width-4,relationLeader(anchor.slice(0,2),target),wrapWidth);
}

export function horizontalRelations(marks, { width, top, anchor, reference, attached=false, labelAnchor }) {
  const visible=marks??[];
  let cursor=top;
  const chips=[], geometry=[], guides=[];
  for (const r of visible) {
    const points=selectedOperands(r).map(p=>anchor(p,r)).filter(Boolean);
    const label=relationLabel(r), ends=r.type==='reference'?'':relationEnds(r);
    const a=points[0], b=points.at(-1);
    const pos=r.type==='reference' ? reference(r.threshold) : a&&b ? (a[0]+b[0])/2 : width/2;
    const text=[ends,label].filter(Boolean).join(ends && measure(`${ends} · ${label}`)<=width-4?' · ':'\n');
    const connect=labelAnchor?.(r);
    const chip=connect ? railChip(r,text,connect[2]??pos,cursor,width,connect) : relationChip(r,text,pos,cursor,width-4);
    chips.push(chip.html);
    const railY=cursor+chip.height+8;
    if (r.type==='reference') {
      const x=reference(r.threshold), u=reference(r.high??r.threshold);
      guides.push({a:x,b:u,band:r.high!==undefined});
      geometry.push(relationPath(r, u===x ? [[x-5,railY],[x+5,railY],[x,railY],[x,railY+7]] : [[x,railY+6],[x,railY],[u,railY],[u,railY+6]]));
    } else if(a&&b&&!(typeof attached==='function'?attached(r):attached)) {
      const [l,h]=[a[0],b[0]].sort((x,y)=>x-y);
      geometry.push(relationPath(r, h-l<2?[[l-5,railY],[l+5,railY]]:[[l,railY+5],[l,railY],[h,railY],[h,railY+5]]));
      // Keep the rail outside crowded marks. Local end ticks identify the
      // exact operands without threading long leaders through unrelated data.
      for (const [x,y] of points.filter(p=>Number.isFinite(p[1]))) geometry.push(`<path data-va-link="${r.key}" data-va-rel-end class="va-rel-stroke" d="M${coord(x)} ${coord(y-5)}v10"/>`);
    }
    cursor=(typeof attached==='function'?attached(r):attached)&&r.type!=='reference' ? cursor+chip.height+7 : railY+13;
  }
  return {body:geometry.join('')+chips.join(''),offset:cursor-top,guides};
}

export function relationLayers(marks, { left,right,top,bottom,pos,obstacles=[],segments=[],width=right+5,reserveTop=0,form='step',xUnit='1',points=[] }) {
  if (!marks?.length) return { under:'', over:'', labels:'', key:'', extraHeight:0 };
  const under=[],over=[],pending=[],key=[];
  const inside=([x,y])=>x>=left-.02 && x<=right+.02 && y>=top-.02 && y<=bottom+.02;
  const seen=[...obstacles], strokes=[], routes=new Map(), curveBoxes=[];
  const overlaps=(box,o,pad)=>o.x<box.x+box.width+pad && o.x+o.width>box.x-pad &&
    o.y<box.y+box.height+pad && o.y+o.height>box.y-pad;
  const samples=(a,b)=>{
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));
    return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);
  };
  const avoidDot=([x,y])=>({x:x-7,y:y-7,width:14,height:14});
  for (const [a,b] of segments) {
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/7));
    for(let j=0;j<=count;j++)curveBoxes.push(avoidDot([a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count]));
  }
  const route=(r,ps)=>{
    const points=ps.map(p=>p.map(coord));
    const a=points[Math.floor((points.length-1)/2)], b=points[Math.ceil((points.length-1)/2)];
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    if (!ps.some((p,i)=>i && Math.hypot(p[0]-ps[i-1][0],p[1]-ps[i-1][1])>1)) return null;
    over.push(relationPath(r,points));
    if (!routes.has(r.key)) routes.set(r.key,[]);
    routes.get(r.key).push(...points.slice(1).flatMap((p,i)=>samples(points[i],p)));
    strokes.push(...points.slice(1).flatMap((p,i)=>samples(points[i],p).map(([x,y])=>({x:x-2,y:y-2,width:4,height:4}))));
    return [x,y];
  };
  const pxy=p=>p && Number.isFinite(p.value) && Number.isFinite(p.x) ? pos(p.x,p.value) : null;
  const startLabel=([x,y])=>[Math.max(0,Math.min(x,right)),Math.max(top,Math.min(y,bottom))];
  for (const r of marks) {
    let anchor;
    const a=pxy(r.a), b=pxy(r.b);
    if (r.type==='paired-scale') continue;
    if (r.type==='reference') {
      const y=pos(0,r.threshold)[1], q=pos(0,r.high ?? r.threshold)[1];
      if (inside([left,y]) && inside([right,q])) {
        if (r.high!==undefined) under.push(`<rect class="va-rel-fill" x="${left}" y="${coord(Math.min(y,q))}" width="${right-left}" height="${coord(Math.abs(y-q))}"/>`);
        anchor=route(r,[[left,y],[right-6,y]]);
        if (r.high!==undefined) route({...r,key:`${r.key}-high`},[[left,q],[right-6,q]]);
        if(anchor) anchor=[left+(right-left)*.45,y];
      }
    } else if (r.type==='exclude') {
      const points=r.points.map(p=>({ ...p, xy:pxy(p) })).sort((a,b)=>a.xy[0]-b.xy[0]);
      for (const [i,p] of points.entries()) if (p.excluded) {
        const [x,y]=p.xy;
        const l=points[i-1] ? (points[i-1].xy[0]+x)/2 : left, h=points[i+1] ? (points[i+1].xy[0]+x)/2 : right;
        if (h>l && inside([x,y])) under.push(`<rect class="va-rel-fill" x="${coord(l)}" y="${top}" width="${coord(h-l)}" height="${bottom-top}"/>`);
      }
      const selected=points.filter(p=>p.excluded), l=selected[0].xy[0], h=selected.at(-1).xy[0];
      const y=top+7;
      anchor=route(r,[[Math.max(left,l-6),y+5],[Math.max(left,l-6),y],[Math.min(right,h+6),y],[Math.min(right,h+6),y+5]]);
      for (const p of selected) route(r,ring(p.xy));
    } else if (r.type==='increment') {
      const points=r.points.map(pxy);
      for(let i=1;i<points.length;i++) {
        const [x,y]=points[i-1], [u,v]=points[i];
        const tip=route({...r,key:i===1?r.key:`${r.key}-${i}`},[[x,y],[u,y],[u,v]],'va-rel-guide');
        if (tip) {
          anchor??=tip;
          // Compact value on each step; the complete per-step reading is shared.
          if (i>1) pending.push({r:{...r,key:`${r.key}-${i}`,label:'',short:r.short.replace(' each step','')},anchor:tip,compact:true});
        }
      }
    } else if (a && inside(a)) {
      if (r.type==='landmark') {
        if (b && inside(b) && b[0]!==a[0]) {
          route(r,ring(a)); route(r,ring(b));
          const l=Math.min(a[0],b[0]),h=Math.max(a[0],b[0]),y=top+7;
          anchor=route(r,[[l,y+6],[l,y],[h,y],[h,y+6]]);
        } else {
          const [x,y]=a;
          // Alternate ring outside the datum leaves its original hit intact.
          const points=[[x-9,y],[x,y-9],[x+9,y],[x,y+9],[x-9,y]];
          route(r,points); anchor=a;
        }
      } else if (b && inside(b)) {
        const [x,y]=a, [u,v]=b;
        if (r.type==='slope' && Math.abs(v-y)<.1) {
          const yy=y+38<=bottom ? y+8 : y-8;
          const cap=yy>y?5:-5;
          anchor=route(r,[[x,y+cap],[x,yy],[u,yy],[u,v+cap]]);
          // Anchor the chip to the middle of the visibly offset secant.
          if(anchor) anchor=[(x+u)/2,yy];
        } else if (r.type==='slope') {
          route(r,[[x,y],[u,v]]);
          // Put the run on the upper side so it cannot disappear into the bottom axis.
          const corner=secantCorner(a,b);
          route(r,[a,corner,b]);
          anchor=[(x+u)/2,corner[1]];
          route(r,ring(a,7)); route(r,ring(b,7));
        } else {
          const clear = ps => ps.slice(1).every((p,i)=>samples(ps[i],p).every(([x,y])=>
            points.every(q=>[a,b].some(o=>Math.hypot(q[0]-o[0],q[1]-o[1])<1) || Math.hypot(q[0]-x,q[1]-y)>7)));
          const sides=[[a,b],[b,a]];
          const candidates=sides.flatMap(([f,t])=>[0,-8,8,-13,13].map(d=>[f,[f[0],f[1]+d],[t[0],f[1]+d],t]));
          // For a short run, keep the annotation on the open side above
          // the samples rather than sending its leader down across the axis.
          if (Math.abs(x-u)<33 && x<=left+2) candidates.sort((a,b)=>a[2][1]-b[2][1]);
          const path=candidates.find(ps=>ps[2][0]>left+2 && ps[2][1]<bottom-3 && ps[2][1]>top-2 &&
            (ps[0][0]>left+2 || Math.abs(ps[0][1]-ps[1][1])<=8) && clear(ps));
          if (form==='step' && path && Math.abs(x-u)>1 && Math.abs(y-v)>1) {
            route(r,path);
            anchor=[(x+u)/2,path[2][1]];
          } else if (form==='step' && (Math.abs(x-u)<=1 || Math.abs(y-v)<=1)) {
            const ps=Math.abs(x-u)<=1 ? [a,[x+10,y],[u+10,v],b] : [a,[x,y-10],[u,v-10],b];
            if (clear(ps)) anchor=route(r,ps);
          }
          // Rings identify the checked endpoints when no unobstructed
          // rise/run fits. The chip still reports both exact changes.
          if (!anchor) {
            const neighbors=points.filter(q=>[a,b].every(o=>Math.hypot(o[0]-q[0],o[1]-q[1])>1));
            for (const center of [a,b]) for (const arc of clearRing(center,8,neighbors)) route(r,arc);
            anchor=[u,v-8];
          }
        }
      }
    }
    if (anchor) pending.push({r,anchor:startLabel(anchor)});
    else if(reserveTop) pending.push({r,anchor:[right/2,bottom]});
    else key.push(r);
  }
  let labels='', reserveY=reserveTop;
  for (const {r,anchor:[x,y],compact} of pending.sort((a,b)=>Number(!!a.compact)-Number(!!b.compact))) {
    const step=r.type==='difference' && form==='step' && r.a?.x!==r.b?.x;
    const xy=step || (form==='scatter' && r.a && r.b);
    const sameSeries=r.a?.seriesName===r.b?.seriesName ? r.a?.seriesName : null;
    const ends=xy && (sameSeries || !r.a.seriesName && !r.b.seriesName) ?
      [sameSeries,`${number(r.a.x)} → ${number(r.b.x,xUnit)}`].filter(Boolean).join(' · ') : relationEnds(r);
    const full=r.type==='slope' && r.rise===0 ? `${ends} · ${relationLabel(r)}` : compact ? relationLabel(r) : [r.type==='reference'?null:ends,
      r.type==='slope' && r.rise!==0 ? `${relationLabel(r)}\nRise ${number(r.rise,r.unit)} · Run ${number(r.run,r.xUnit)}` :
      step ? `Rise ${relationLabel(r)} · Run ${number(r.b.x-r.a.x,xUnit)}` : relationLabel(r)].filter(Boolean).join('\n');
    const anchors=routes.get(r.key)??[[x,y]];
    const operands=[pxy(r.a),pxy(r.b)].filter(Boolean);
    const neighbors=points.filter(q=>operands.every(o=>Math.hypot(o[0]-q[0],o[1]-q[1])>1));
    const candidates=[];
    const texts=r.type==='slope' && r.rise===0 ? [full,relationLabel(r)] : step && sameSeries ? [full,`${sameSeries} · ${relationLabel(r)}`,relationLabel(r)] : [full];
    for (const [variant,label] of texts.entries()) for (const cap of new Set([Math.max(...label.split('\n').map(measure)),210,160,116].map(n=>Math.min(n,right-left-4)))) {
      if(cap<48) continue;
      const {width:w,height:h}=relationChip(r,label,cap/2,0,cap);
      // Reference labels can use the clear lane above the plot, but other
      // labels stay inside the axes when there is a free route to their mark.
      const firstY=r.type==='reference'||r.type==='slope' ? Math.max(24,top-21) : top;
      for(let cy=firstY;cy+h<=bottom-2;cy+=5) for(let cx=left+2;cx+w<=right-1;cx+=5) {
        const box={x:cx,y:cy,width:w,height:h};
        if (seen.some(o=>overlaps(box,o,3)) || curveBoxes.some(o=>overlaps(box,o,1)) || strokes.some(o=>overlaps(box,o,1))) continue;
        candidates.push({cx,cy,w,h,cap,label,score:w*.016+h*.8+variant*105});
      }
    }
    let box;
    for (const candidate of candidates) {
      const {cx,cy,w,h,score}=candidate;
      for (const a of anchors) {
        const [u,v]=a, ix=Math.max(cx,Math.min(u,cx+w)),iy=Math.max(cy,Math.min(v,cy+h));
        const length=Math.hypot(u-ix,v-iy);
        const rank=score+length+Math.hypot(x-u,y-v)*.2;
        if (length<4 || length>104 || rank>=(box?.rank??Infinity)) continue;
        if (neighbors.some(q=>segmentDistance(q,a,[ix,iy])<7.3)) continue;
        if (samples(a,[ix,iy]).some(([px,py],i)=>seen.some(o=>!(i===0&&o.point) && px>o.x-.75&&px<o.x+o.width+.75&&py>o.y-.75&&py<o.y+o.height+.75))) continue;
        if (segments.some(([s,t])=>{
          const cross=([px,py])=>(ix-u)*(py-v)-(iy-v)*(px-u);
          const c=cross(s), d=cross(t);
          if (c*d>=0) return false;
          const f=c/(c-d), px=s[0]+f*(t[0]-s[0]),py=s[1]+f*(t[1]-s[1]);
          return (px-u)*(px-ix)+(py-v)*(py-iy)<-.1;
        })) continue;
        box={...candidate,anchor:a,rank};
      }
    }
    if (!box) {
      if (compact) continue;
      if (reserveY) {
        const chip=relationChip(r,full,x,reserveY,width-4);
        labels+=chip.html;
        reserveY+=chip.height+5;
      } else key.push(r);
      continue;
    }
    const {cx,cy,w,h,cap,label}=box;
    seen.push({x:cx,y:cy,width:w,height:h});
    labels+=railChip(r,label,cx+w/2,coord(cy),width,box.anchor,cap).html;
  }
  return {under:under.join(''),over:over.join(''),labels,extraHeight:reserveY-reserveTop,key:key.length ? `<div class="va-rel-key">${key.map(r=>`<div data-va-link="${r.key}"><bdi>${e(r.text)}</bdi></div>`).join('')}</div>` : ''};
}
