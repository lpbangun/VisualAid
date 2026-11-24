/* VisualAid v2 browser runtime. Only mount the projection returned by a trusted host. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, text, css) => { const n = document.createElement(tag); if (text != null) n.textContent=text; if (css) n.className=css; return n; };
  const add = (n,...children) => { n.append(...children.filter(x=>x!=null)); return n; };
  const svg = (tag,attrs={},text) => { const n=document.createElementNS(NS,tag); for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,String(v)); if (text!=null) n.textContent=text; return n; };
  const disclose = (title, body) => add(make('details'),make('summary',title),body);
  const unit = u => !u || u === '1' ? '' : ` (${u})`;
  const scopes = ['hint','example','detail'];
  const supportNames = {hint:'A hint',example:'An example',detail:'Go deeper'};
  const dataProp = (v,k) => {
    const d=Object.getOwnPropertyDescriptor(v,k);
    return d?.enumerable && Object.hasOwn(d,'value');
  };
  const shape = (v, keys) => !!v && [null,Object.prototype].includes(Object.getPrototypeOf(v)) && Reflect.ownKeys(v).length===keys.length && keys.every(k=>dataProp(v,k));
  const blank = spec => ({version:2,stateKey:spec.stateKey,stage:spec.stages[0]?.id ?? null,opened:[],reflection:''});
  function validateState(spec,value) {
    const d=blank(spec);
    if (!shape(value,Object.keys(d)) || value.version!==2 || value.stateKey!==spec.stateKey ||
      (spec.stages.length ? !spec.stages.some(s=>s.id===value.stage) : value.stage!==null) || !Array.isArray(value.opened) || value.opened.length>scopes.length ||
      Reflect.ownKeys(value.opened).length!==value.opened.length+1 || !Array.from({length:value.opened.length},(_,i)=>i).every(i=>dataProp(value.opened,i)) ||
      new Set(value.opened).size!==value.opened.length || value.opened.some(k=>!scopes.includes(k)||!Object.hasOwn(spec.supports,k)) ||
      typeof value.reflection!=='string' || value.reflection.length>1200 || (!spec.reflect && value.reflection)) {
      return {ok:false,code:'invalid-state',message:'This state does not match the approved task. The saved record was not changed.'};
    }
    return {ok:true,state:structuredClone(value)};
  }
  const points = array => array.map(p=>p.join(',')).join(' ');
  const role = (node, r) => { node.setAttribute('data-role',r); return node; };
  const tag = (node,k,id) => { if (id) node.setAttribute(`data-${k}`,id); return node; };
  function canvas(w,h) { return svg('svg',{viewBox:`0 0 ${w} ${h}`,width:w,height:h,'aria-hidden':'true',focusable:'false'}); }
  function rail(label, image) {
    const n = add(make('div',null,'vax2-rail'),image);
    n.setAttribute('role','region'); n.setAttribute('aria-label',`${label}; scroll diagram if needed`); n.tabIndex=0;
    return n;
  }
  function scene(view) {
    const g = canvas(...view.size);
    const marks=svg('g'), routes=svg('g'), labels=svg('g');
    for (const o of view.objects) {
      const s=o.shape, attrs={transform:`matrix(${o.matrix.join(' ')})`,class:'vax2-object','vector-effect':'non-scaling-stroke'};
      const n = s.type==='rect' ? svg('rect',{...attrs,width:s.width,height:s.height}) : s.type==='ellipse' ?
        svg('ellipse',{...attrs,cx:s.width/2,cy:s.height/2,rx:s.width/2,ry:s.height/2}) : svg(s.type,{...attrs,points:points(s.points)});
      marks.append(tag(tag(role(n,o.role),'object',o.id),'entity',o.entity?.id));
      if (o.labelAt) labels.append(tag(svg('text',{x:o.labelAt[0],y:o.labelAt[1],class:'vax2-label'},o.entity.label),'entity',o.entity.id));
    }
    for (const r of view.relations) {
      if (!r.points) continue;
      const route=tag(role(svg('g'),r.role),'relation',r.id);
      route.append(svg('polyline',{class:'vax2-route',points:points(r.points),'vector-effect':'non-scaling-stroke'}));
      if (r.kind==='flow') {
        const [a,b]=r.points.slice(-2), dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        const ux=dx/len,uy=dy/len,L=Math.min(11,len*.8);
        route.append(svg('polygon',{class:'vax2-arrow',points:points([b,[b[0]-L*ux-4*uy,b[1]-L*uy+4*ux],[b[0]-L*ux+4*uy,b[1]-L*uy-4*ux]])}));
      }
      routes.append(route);
    }
    g.append(marks,routes,labels);
    const objects = new Map(view.objects.filter(o=>o.entity).map(o=>[o.entity.id,o.entity]));
    const parts = make('ul'), rels = make('ul');
    for (const e of objects.values()) parts.append(tag(add(make('li'),make('strong',e.label),` — ${e.description}`),'entity',e.id));
    for (const r of view.relations) {
      const from=objects.get(r.from).label, to=objects.get(r.to).label;
      const verb={flow:'to',linked:'linked to',inside:'inside',above:'above',separate:'separate from'}[r.kind];
      rels.append(tag(add(make('li'),make('strong',`${from} ${verb} ${to}`),` — ${r.text}`),'relation',r.id));
    }
    return [rail('Spatial or process view',g),disclose('Read the parts and relationships',add(make('div'),make('h4','Parts'),parts,
      rels.children.length ? make('h4','Relationships') : null,rels.children.length ? rels : null))];
  }
  function chart(v) {
    const w=680,h=300,g=canvas(w,h),R=w-28,T=31,B=h-58, rows=v.rows, bars=v.encoding==='bars';
    let min=Math.min(...rows.map(r=>r.y)), max=Math.max(...rows.map(r=>r.y));
    if (bars) { min=Math.min(0,min); max=Math.max(0,max); }
    if (max===min) { if (bars) max=1; else { min-=1; max+=1; } }
    const tickSet=new Set([min,max,min<0&&max>0 ? 0 : Number(((min+max)/2).toFixed(7))]);
    const L=Math.max(66,16+Math.max(...[...tickSet].map(n=>String(n).length))*7.5), width=R-L;
    const x=(r,i)=>L+width*(bars?(i+.5)/rows.length:(r.x-rows[0].x)/(rows.at(-1).x-rows[0].x));
    const y=value=>B-(B-T)*(value-min)/(max-min);
    const grid=svg('g');
    for (const val of tickSet) {
      grid.append(svg('line',{x1:L,y1:y(val),x2:R,y2:y(val),class:val===0?'vax2-base':'vax2-grid'}),svg('text',{x:L-8,y:y(val),class:'vax2-tick','text-anchor':'end','dominant-baseline':'middle'},String(val)));
    }
    grid.append(svg('line',{x1:L,y1:T,x2:L,y2:B,class:'vax2-base'}),svg('text',{x:8,y:15,class:'vax2-tick'},`${v.y.label}${unit(v.y.unit)}`),
      svg('text',{x:(L+R)/2,y:h-9,'text-anchor':'middle',class:'vax2-tick'},`${v.x.label}${unit(v.x.unit)}`));
    g.append(grid);
    if (!bars) g.append(role(svg('polyline',{points:points(rows.map((r,i)=>[x(r,i),y(r.y)])),class:'vax2-route'}),'primary'));
    const tbl=make('table'); tbl.append(make('caption',`${v.title} · exact supplied values`),add(make('thead'),add(make('tr'),...[[v.x.label,v.x.unit],...(rows.some(r=>!bars&&r.object)?[['Linked part',undefined]]:[]),[v.y.label,v.y.unit]].map(([s,u])=>{const n=make('th',s+(u?unit(u):''));n.scope='col';return n;}))));
    const body=make('tbody');
    const named=rows.some(r=>!bars&&r.object), bw=Math.min(65,(width/rows.length)*.63);
    rows.forEach((r,i)=>{
      const X=x(r,i),Y=y(r.y),mark=tag(role(svg('g'),'primary'),'entity',r.entity);
      if (bars && r.y!==0) mark.append(svg('rect',{x:X-bw/2,y:Math.min(Y,y(0)),width:bw,height:Math.abs(Y-y(0)),class:'vax2-bar'}));
      else if (bars) mark.append(svg('line',{x1:X-bw/2,x2:X+bw/2,y1:Y,y2:Y,class:'vax2-route'}));
      else mark.append(svg('circle',{cx:X,cy:Y,r:5,class:'vax2-point'}));
      const label=bars?r.object.label:String(r.x);
      if (bars) mark.append(svg('text',{x:X,y:B+24,'text-anchor':'middle',class:'vax2-tick'},label.length*7>width/rows.length-3 ? `${i+1}` : label));
      else if (i===0||i===rows.length-1 || (rows.length<=7&&rows.every((q,j)=>j===0||x(q,j)-x(rows[j-1],j-1)>110))) mark.append(svg('text',{x:X,y:B+23,'text-anchor':i===0?'start':i===rows.length-1?'end':'middle',class:'vax2-tick'},String(r.x)));
      g.append(mark);
      const name=make('th',bars?(label.length*7>width/rows.length-3?`${i+1}. ${label}`:label):label); name.scope='row';
      body.append(tag(add(make('tr'),name,named?make('td',r.object?.label ?? '—'):null,make('td',String(r.y))),'entity',r.entity));
    });
    tbl.append(body);
    return [make('h4',v.title),rail('Data chart',g),make('p',bars?'Bar lengths share a zero baseline.':'Points use actual x positions. Lines guide the eye between supplied points.'),disclose('Read the exact values',tbl)];
  }
  function photo(v, media) {
    const a=media.get(v.asset);
    if (!a || a.sha256!==v.basis.sha256 || a.mime!==v.basis.mime || !['image/jpeg','image/png'].includes(a.mime) || !/^[A-Za-z0-9+/]+=*$/.test(a.base64)) throw new Error('Missing admitted media projection.');
    const [w,h]=v.size, g=canvas(w,h);
    g.setAttribute('class','vax2-photo'); g.setAttribute('data-decoding','pending');
    const raster=svg('image',{width:v.basis.width,height:v.basis.height,transform:`matrix(${v.matrix.join(' ')})`,preserveAspectRatio:'none'});
    const msg=make('p','Image unavailable. Use the description or ask the host for another view.'); msg.hidden=true;
    raster.addEventListener('error',()=>{g.setAttribute('data-decoding','failed');g.setAttribute('hidden','');msg.hidden=false;});
    raster.addEventListener('load',()=>g.setAttribute('data-decoding','loaded'));
    raster.setAttribute('href',`data:${a.mime};base64,${a.base64}`); g.append(raster);
    const r=Math.min(w,h)*.035, used=[], key=make('ol',null,'vax2-keys');
    for (const [i,p] of v.pins.entries()) {
      const [x,y]=p.xy, clamp=(a,max)=>Math.max(r*1.2,Math.min(max-r*1.2,a));
      const choices=[[2.35,-2.35],[-2.35,-2.35],[2.35,2.35],[-2.35,2.35],[0,-3],[0,3],[-3,0],[3,0]].map(([a,b])=>[clamp(x+r*a,w),clamp(y+r*b,h)]);
      const pins=v.pins.map(q=>q.xy);
      const penalty=([X,Y])=>used.reduce((sum,[u,v])=>sum+Math.max(0,2.2*r-Math.hypot(X-u,Y-v)),0)+pins.reduce((sum,[u,v])=>sum+Math.max(0,1.6*r-Math.hypot(X-u,Y-v)),0);
      choices.sort((a,b)=>penalty(a)-penalty(b));
      const [X,Y]=choices[0]; used.push([X,Y]);
      const mark=tag(svg('g',{class:'vax2-pin'}),'entity',p.entity.id);
      mark.append(svg('line',{x1:x,y1:y,x2:X,y2:Y,stroke:'white','stroke-width':r*.12}),svg('circle',{cx:x,cy:y,r:r*.21,fill:'white',stroke:'#20242b','stroke-width':r*.095}),
        svg('circle',{cx:X,cy:Y,r,fill:'#20242b',stroke:'white','stroke-width':r*.075}),svg('text',{x:X,y:Y+r*.34,fill:'white','font-size':r*1.1,'text-anchor':'middle'},i+1));
      g.append(mark);
      key.append(tag(add(make('li'),make('strong',p.entity.label),` — ${p.entity.description}`),'entity',p.entity.id));
    }
    const meta=v.provenance, owner=v.kind==='photo' ? make('p',null,'vax2-credit') : make('p',`${meta.provenance.simulation ? 'Simulated adapter output' : 'Generated illustration'} · fictional, not documentary. ${meta.alt}`,'vax2-credit');
    if (v.kind==='photo') {
      const link=make('a','Source and rights');link.href=meta.sourceUrl;link.rel='noreferrer';
      owner.append(`${meta.attribution} · ${meta.displayRights.label}. `,link,
        v.presentation ? ` · ${v.presentation}. Original source bytes retained.` : '',
        v.pins.length ? ' · Separate markers refer to the admitted frame.' : '');
    }
    return [g,msg,key.children.length?key:null,owner];
  }
  function mount(target,projection,options={}) {
    const spec=structuredClone(projection?.spec);
    if (!(target instanceof Element) || spec?.version!==2 || !['preview','released'].includes(spec.phase)) throw new TypeError('Expected a trusted v2 render projection and mount element.');
    const verified=options.state===undefined ? {ok:true,state:blank(spec)} : validateState(spec,options.state);
    if (!verified.ok) throw Object.assign(new Error(verified.message),{code:verified.code});
    let state=verified.state, disposed=false;
    const root=make('section',null,'vax2'), updates=[];
    root.setAttribute('aria-label',spec.title); root.dataset.revision=spec.revision;
    for (const [k,value] of Object.entries(spec.theme)) root.style.setProperty(`--vax2-${k}`,value);
    const pushEvent = (kind) => {
      if (spec.phase==='released' && typeof options.onEvent==='function') options.onEvent({version:2,kind,revision:spec.revision,stage:state.stage});
    };
    root.append(make('p',spec.phase==='preview'?'Author preview · not approved':'VisualAid · task companion','vax2-kicker'),make('h2',spec.title),make('p',spec.objective,'vax2-objective'),make('p',spec.prompt,'vax2-prompt'));
    if (spec.assumptions.length || spec.gaps.length) root.append(add(make('div',null,'vax2-scope'),...spec.assumptions.map(t=>make('p',t)),...spec.gaps.map(t=>make('p',`Not established: ${t}`))));
    if (spec.stages.length) {
      const select=make('select');
      for (const s of spec.stages) { const opt=make('option',s.label);opt.value=s.id;select.append(opt); }
      let status=make('p',null,'vax2-stage-note');status.setAttribute('aria-live','polite');
      root.append(add(make('div',null,'vax2-stage'),add(make('label','Focus of the view'),select),status));
      select.addEventListener('change',()=>{
        if (disposed || !spec.stages.some(s=>s.id===select.value) || select.value===state.stage) return;
        state={...state,stage:select.value}; refresh(); pushEvent('stage');
      });
      updates.push(s=>{select.value=s.id;status.textContent=s.note;});
    }
    if (spec.correspondence) root.append(make('p',`${spec.correspondence.text} Shared parts: ${spec.correspondence.entities.map(e=>e.label).join(', ')}.`,'vax2-link'));
    const media=new Map(projection.media.map(a=>[a.id,a]));
    for (const [i,v] of spec.views.entries()) {
      const figure=make('figure',null,'vax2-view'); figure.dataset.view=v.id;
      const kind=v.type==='image'?(v.kind==='photo'?(v.pins.length?'Source photograph · annotated':'Source photograph · plain'):'Fictional illustration'):v.type==='chart'?'Supplied data':'Schematic';
      figure.append(add(make('figcaption'),make('p',`${String(i+1).padStart(2,'0')}  /  ${kind}`,'vax2-kicker'),make('p',v.caption)));
      figure.append(...(v.type==='scene'?scene(v):v.type==='chart'?chart(v):photo(v,media)));
      root.append(figure);
    }
    for (const word of spec.words) root.append(make('p',word,'vax2-words'));
    if (Object.keys(spec.supports).length) {
      const supports=make('section',null,'vax2-support'); supports.append(make('h3','Optional support'));
      for (const k of scopes) if (spec.supports[k]) {
        const d=disclose(supportNames[k],make('p',spec.supports[k]));
        d.addEventListener('toggle',()=>{if (!disposed && d.open && !state.opened.includes(k)) state={...state,opened:[...state.opened,k]};});
        supports.append(d);
      }
      root.append(supports);
    }
    if (spec.reflect) {
      const t=make('textarea'); t.rows=3;t.maxLength=1200;t.value=state.reflection;
      t.addEventListener('input',()=>{if (!disposed) state={...state,reflection:t.value.slice(0,1200)};});
      root.append(add(make('div',null,'vax2-reflection'),make('h3','Your reasoning'),add(make('label',spec.reflect),t),make('p','Optional and ungraded. Earlier help use is kept with this draft.')));
    }
    if (spec.followUp && typeof options.onEvent==='function') {
      const request=make('button','Request follow-up');request.type='button';
      request.addEventListener('click',()=>{if (!disposed) pushEvent('follow-up');});root.append(request);
    }
    if (spec.refs.length || spec.illustrative) {
      const list=make('ul');
      for (const s of spec.refs) {
        const link=make(s.url?'a':'span',s.label);if (s.url) {link.href=s.url;link.rel='noreferrer';}
        list.append(add(make('li'),link,` — ${s.locator} (${s.revision})`));
      }
      root.append(disclose('Sources and scope',add(make('div'),spec.illustrative?make('p','Includes illustrative material; this is not observational evidence.'):null,list.children.length?list:null)));
    }
    function refresh() {
      const s=spec.stages.find(x=>x.id===state.stage);
      if (!s) return;
      const entities=new Set(s.entities), relations=new Set(s.relations);
      root.querySelectorAll('[data-entity], [data-relation]').forEach(n=>{
        const on=entities.has(n.dataset.entity)||relations.has(n.dataset.relation);
        n.toggleAttribute('data-focused',on);
        const cell=n.matches('li') ? n : n.matches('tr') ? n.querySelector('th') : null;
        if (cell) {
          cell.querySelector('.vax2-focus-text')?.remove();
          if (on) cell.prepend(make('span','In focus: ','vax2-focus-text'));
        }
      });
      updates.forEach(fn=>fn(s));
    }
    refresh(); target.append(root);
    return Object.freeze({
      snapshot:()=>structuredClone(state),
      async save(store,key,expectedToken) {
        if (disposed || spec.phase!=='released') return {ok:false,code:'not-live',message:'Only a mounted released aid can save learner state.'};
        if (!globalThis.VisualAidStoreV2) return {ok:false,code:'missing-store-helper',message:'Load the packaged host store helper before saving.'};
        return globalThis.VisualAidStoreV2.writeStored(store,key,expectedToken,state);
      },
      inspect:()=>({phase:spec.phase,revision:spec.revision,stateKey:spec.stateKey,stage:state.stage,
        scrollViews:[...root.querySelectorAll('.vax2-rail')].map(n=>({view:n.closest('figure').dataset.view,width:n.clientWidth,contentWidth:n.scrollWidth})),
        media:[...root.querySelectorAll('[data-decoding]')].map(n=>({view:n.closest('figure').dataset.view,status:n.dataset.decoding})),
        note:'Browser observations only; inspect pixels, semantic fit and correspondence separately.'}),
      destroy(){disposed=true;root.remove();}
    });
  }
  globalThis.VisualAidExplainerV2=Object.freeze({mount,validateState});
})();
