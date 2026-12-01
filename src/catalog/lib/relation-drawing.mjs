import { escape, formatValue, directLabels } from '../drawing.mjs';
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
const arrow=s=>`<span class="va-rel-arrow" aria-hidden="true">${e(s)}</span>`;
const stamp=(r,readoutOnly=true)=>({key:r.key,name:r.label || names[r.type],hue:'blue',rows:[['',r.text]],readoutOnly,omitSwatch:true});
const names={difference:'Difference',comparison:'Comparison',ratio:'Ratio',increment:'Step increments',slope:'Secant',landmark:'Landmark',reference:'Reference',exclude:'Ruled-out range',group:'Grouped parts',cause:'Transition',derivation:'Derivation','paired-scale':'Paired scales'};

function paired({original,transformed}) {
  return `<div class="va-rel-scales">${[original,transformed].map(s=>{
    const lo=Math.min(0,...s.list.map(p=>p.value)),hi=Math.max(0,...s.list.map(p=>p.value));
    const first=s.list[0].x,last=s.list.at(-1).x;
    const y=v=>64-52*(v-lo)/(hi-lo||1), x=i=>12+(s.list[i].x-first)*296/(last-first);
    return `<div><strong>${e(s.title)}</strong><svg viewBox="0 0 320 72" aria-hidden="true" class="va-rel-scale"><path class="va-rel-stroke va-rel-guide" d="M12 ${y(0)}H308"/><polyline class="va-rel-stroke" points="${s.list.map((p,i)=>`${x(i)},${y(p.value)}`).join(' ')}"/>${s.list.map((p,i)=>`<circle class="va-rel-dot" cx="${x(i)}" cy="${y(p.value)}" r="3.5"/>`).join('')}</svg><div class="va-rel-chain">${s.list.map(p=>cell(p,s.unit)).join('')}</div></div>`;
  }).join('')}</div>`;
}
function track(r) {
  const c=p=>cell(p,r.unit);
  let body;
  switch (r.type) {
    case 'cause': body=`<div class="va-rel-pair va-rel-cause">${c(r.a)}<span class="va-rel-bridge"><bdi>${e(r.short)}</bdi>${arrow('⟶')}</span>${c(r.b)}</div>`;break;
    case 'difference': case 'ratio': case 'comparison':
      body=`<div class="va-rel-pair">${c(r.a)}<span class="va-rel-bridge"><bdi>${e(r.short)}</bdi>${arrow(r.type==='comparison'?'⟷':'⟶')}</span>${c(r.b)}</div>`;break;
    case 'derivation': body=`<div class="va-rel-equation"><bdi>${e(r.short)}</bdi></div><div class="va-rel-operands">${e(r.a.name)} · ${e(r.b.name)}</div>`;break;
    case 'increment': body=`<div class="va-rel-chain">${r.points.map((p,i)=>(i?arrow('→'):'')+c(p)).join('')}</div>`;break;
    case 'exclude': body=`<div class="va-rel-chain">${r.points.map(p=>cell(p,r.unit,p.excluded?'va-rel-excluded':'va-rel-kept')).join('')}</div>`;break;
    case 'group': body=`<div class="va-rel-chain va-rel-group">${r.points.map(p=>`<span>${c(p)}${r.size && p.value ? `<span class="va-rel-units" aria-hidden="true">${'<i></i>'.repeat(p.value/r.size)}</span>` : ''}</span>`).join('')}</div>`;break;
    case 'landmark': body=`<div class="va-rel-chain">${c(r.a)}${r.b ? arrow('…')+c(r.b) : ''}</div>`;break;
    case 'slope': body=`<div class="va-rel-chain">${c(r.a)}${arrow('⟶')}${c(r.b)}<span class="va-rel-cell">Rise ${e(number(r.rise,r.unit))}<br>Run ${e(number(r.run,r.xUnit))}</span></div>`;break;
    case 'reference': body=`<div class="va-rel-reference"><bdi>${e(r.short)}</bdi></div>`;break;
    case 'paired-scale': body=paired(r);break;
  }
  const title=r.label && r.type!=='landmark' ? `${r.label} · ` : '';
  const summary=r.type==='slope' || r.type==='group' || r.type==='exclude' || r.type==='increment' || r.type==='landmark' ? r.short : '';
  return `<div class="va-rel-track" data-va-relation="${r.type}" ${inspectPart(stamp(r))} aria-label="${e(r.text)}">${title || summary ? `<div class="va-rel-title"><bdi>${e(title ? r.label + (summary ? ' · ' : '') : '')}${e(summary)}</bdi></div>` : ''}${body}</div>`;
}
const native = new Set(['line','multi-line','area','scatter','function-plot','coordinate-plane']);
const rails = new Set(['bar','grouped-bar','threshold-bars','number-line']);
const railKinds = new Set(['difference','comparison','ratio','reference']);
export const renderWithRelations = (kind,module,spec,ctx) => {
  const body=module.render(spec,ctx);
  const tracks=spec.relationTracks ?? spec.relationMarks?.filter(r=>native.has(kind) ? r.type==='paired-scale' :
    !(rails.has(kind) && railKinds.has(r.type)) && !(r.type==='cause' && (kind==='flow' || kind==='ordered-list' || (kind==='cycle' && spec.steps.length<=6))));
  return tracks?.length ? `${body}<div class="va-rel-tracks" data-va-inspection data-va-direct data-va-relation-tracks aria-label="Inspect relations">${tracks.map(track).join('')}</div>` : body;
};

const coord=n=>Number(n.toFixed(3));

// A protected rail on a horizontal value scale. Its endpoints use the very
// same transform as the data, and a label never sits on a bar or an axis tick.
export function relationRails(marks, { scale, left, right, top }) {
  const visible=marks?.filter(r=>railKinds.has(r.type)) ?? [];
  const offset=visible.length*50;
  const guides=[];
  const body=visible.map((r,i)=>{
    const y=top+i*50+39;
    const a=coord(scale(r.a?.value ?? r.threshold)), b=coord(scale(r.b?.value ?? r.high ?? r.threshold));
    const mid=(a+b)/2;
    const isReference=r.type==='reference', isLine=isReference && r.high===undefined;
    if (isReference) guides.push({a,b,band:!isLine});
    const ps=isLine || Math.abs(a-b)<2 ? [[a-7,y],[a+7,y]] : [[a,y+5],[a,y],[b,y],[b,y+5]];
    const mark=datum(`<polyline class="va-rel-stroke" data-va-relation="${r.type}" data-va-inspect-obstacle="" points="${ps.map(p=>p.join(',')).join(' ')}"/>`,
      {...stamp(r,false),x:mid,y,route:ps,order:1e9,relationMark:true});
    const ends=r.a && r.b ? `${r.a.name} ${r.type==='comparison'?'↔':'→'} ${r.b.name}` : '';
    const full=r.label ? `${r.label} · ${r.short}` : isReference ? `Reference ${r.short}` : r.short;
    const measure=s=>[...s].length*8.4+12;
    const content=measure(full)<=right-left ? full : r.short;
    const width=Math.min(right-left,measure(content));
    const cx=Math.max(left+width/2,Math.min(right-width/2,mid));
    const description=ends || (content!==full ? full : '');
    const shortName=[...description].length*8.4+12<=right ? description : `${description.slice(0,Math.max(3,Math.floor((right-20)/8.4)))}…`;
    const labelX=Math.max(measure(shortName)/2,Math.min(right-measure(shortName)/2,cx));
    return mark+`<g class="va-rel-label" data-va-link="${r.key}">${shortName ? `<text x="${coord(labelX)}" y="${y-28}" text-anchor="middle" data-va-axis-label="">${e(shortName)}</text>`:''}<rect x="${coord(cx-width/2)}" y="${y-24}" width="${coord(width)}" height="20" rx="4"/><text x="${coord(cx)}" y="${y-9}" text-anchor="middle" data-va-axis-label="">${e(content)}</text></g>`;
  }).join('');
  return {body,offset,guides};
}

export function relationLayers(marks, { left,right,top,bottom,pos,obstacles=[],segments=[] }) {
  if (!marks?.length) return { under:'', over:'', labels:'', key:'' };
  const under=[],over=[],pending=[],key=[];
  const inside=([x,y])=>x>=left-.02 && x<=right+.02 && y>=top-.02 && y<=bottom+.02;
  const seen=[...obstacles];
  const avoidDot=([x,y])=>({x:x-7,y:y-7,width:14,height:14});
  for (const [a,b] of segments) {
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/7));
    for(let j=0;j<=count;j++)seen.push(avoidDot([a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count]));
  }
  const route=(r,ps,kind='')=>{
    const points=ps.map(p=>p.map(coord));
    const a=points[Math.floor((points.length-1)/2)], b=points[Math.ceil((points.length-1)/2)];
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    if (!ps.some((p,i)=>i && Math.hypot(p[0]-ps[i-1][0],p[1]-ps[i-1][1])>1)) return null;
    over.push(datum(`<polyline class="va-rel-stroke ${kind}" data-va-relation="${r.type}" data-va-inspect-obstacle="" points="${points.map(p=>p.join(',')).join(' ')}"/>`,
      {...stamp(r,false),x,y,order:1e9,route:points,relationMark:true}));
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
        anchor=route(r,[[left,y],[right,y]],'va-rel-guide');
        if (r.high!==undefined) route({...r,key:`${r.key}-high`},[[left,q],[right,q]],'va-rel-guide');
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
        if (r.type==='slope') {
          anchor=route(r,[[x,y],[u,v]],'va-rel-guide');
          route({...r,key:`${r.key}-legs`},[[x,y],[u,y],[u,v]],'va-rel-guide');
          if (anchor) anchor=[(x+u)/2,y];
        } else if (y===v && x===u) {
          anchor=route(r,[[x-8,y-8],[x+8,y-8]]);
        } else if (y===v) {
          const yy=y>=top+18?y-12:y+12;
          anchor=route(r,[[x,y],[x,yy],[u,yy],[u,v]],'va-rel-guide');
        } else {
          const edge=Math.max(x,u), g=edge+15<=right?edge+15:Math.min(x,u)-15;
          anchor=route(r,[[x,y],[Math.max(left,g),y],[Math.max(left,g),v],[u,v]],'va-rel-guide');
        }
      }
    }
    if (anchor) pending.push({r,anchor:startLabel(anchor)});
    else key.push(r);
  }
  let labels='';
  for (const {r,anchor:[x,y],compact} of pending.sort((a,b)=>Number(!!a.compact)-Number(!!b.compact))) {
    const full=r.label && r.type!=='landmark' ? `${r.label} · ${r.short}` : r.short;
    const measure=text=>[...text].reduce((w,c)=>w+(/[ilI.,: ]/.test(c)?5:/[A-ZMW×−]/u.test(c)?11:8.5),14);
    const opts={width:right+5,height:bottom-2,gap:9,clearance:2,diagonal:true,
      obstacles:[...seen,{x:0,y:0,width:right+7,height:top-3},{x:0,y:0,width:left-2,height:bottom}]};
    let content=full, width=measure(full), box;
    for (const text of [...new Set([full,r.short])]) {
      const w=measure(text);
      // Prefer a nearby compact reading to a long label that can only fit
      // detached from the data. Detailed names remain in the inspector.
      box=directLabels([{x,y,label:text,width:w,height:21}],opts).placed[0];
      if (box) { content=text; width=w; break; }
    }
    if (!box) { if (!compact) key.push(r); continue; }
    seen.push(box);
    const ix=Math.max(box.x,Math.min(x,box.x+width)),iy=Math.max(box.y,Math.min(y,box.y+21));
    labels+=`<g class="va-rel-label" data-va-link="${r.key}"><path class="va-rel-stroke" data-va-inspect-obstacle="" d="M${coord(x)} ${coord(y)}L${coord(ix)} ${coord(iy)}"/><rect x="${coord(box.x)}" y="${coord(box.y)}" width="${width}" height="21" rx="4"/><text x="${coord(box.x+5)}" y="${coord(box.y+15)}" data-va-axis-label="">${e(content)}</text></g>`;
  }
  return {under:under.join(''),over:over.join(''),labels,key:key.length ? `<div class="va-rel-key">${key.map(r=>`<div data-va-link="${r.key}"><bdi>${e(r.text)}</bdi></div>`).join('')}</div>` : ''};
}
