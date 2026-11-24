/* VisualAid v2 browser runtime. Only mount the projection returned by a trusted host. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, text, css) => { const n = document.createElement(tag); if (text != null) n.textContent=text; if (css) n.className=css; return n; };
  const add = (n,...children) => { n.append(...children.filter(x=>x!=null)); return n; };
  const svg = (tag,attrs={},text) => { const n=document.createElementNS(NS,tag); for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,String(v)); if (text!=null) n.textContent=text; return n; };
  const disclose = (title, body) => add(make('details'),make('summary',title),body);
  const unit = u => !u || u === '1' ? '' : ` (${u})`;
  const isolate = text => { const n=make('bdi',text); n.dir='auto'; return n; };
  // Only a mode-selection heuristic, never a replacement for the author's name.
  const categoryFingerprint = name => name.normalize('NFKC').replace(/[\s\p{Default_Ignorable_Code_Point}]/gu,'').normalize('NFKC').toLowerCase();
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
  let cueId=0;
  function rail(label,image,minWidth,parts,layout) {
    const n=add(make('div',null,'vax2-rail'),image), cue=make('div',null,'vax2-rail-cue');
    image.style.setProperty('--vax2-drawing',`${minWidth}px`);
    n.setAttribute('role','region'); n.setAttribute('aria-label',label); n.dir='ltr'; n.tabIndex=0;
    cue.hidden=true; cue.id=`vax2-rail-cue-${++cueId}`;
    let frame=0, previous='';
    function sync(reveal=false) {
      if (!n.clientWidth) return;
      const box=n.getBoundingClientRect(), scale=box.width/n.offsetWidth || 1;
      const left=box.left+n.clientLeft*scale, width=n.clientWidth*scale, right=left+width;
      const entries=[...parts], focused=entries.filter(([node])=>node.hasAttribute('data-focused'));
      const bounds=(focused.length ? focused : entries).map(([node,part])=>[node.getBoundingClientRect(),part]).filter(([b])=>b.width||b.height);
      if (reveal && focused.length && bounds.length && n.scrollWidth>n.clientWidth) {
        const a=Math.min(...bounds.map(([b])=>b.left)), b=Math.max(...bounds.map(([b])=>b.right));
        // Fit a small focus if possible. A wider focus has no single correct scroll position.
        // Use instant rail-only movement (also under reduced motion); never move document focus.
        if (b-a<=width && (a<left-.75 || b>right+.75)) {
          n.scrollTo({left:n.scrollLeft+((a+b)/2-(left+right)/2)/scale,behavior:'instant'});
          return sync();
        }
      }
      const scrollable=n.scrollWidth>n.clientWidth;
      cue.hidden=!scrollable;
      if (!scrollable) { n.removeAttribute('aria-describedby'); return; }
      n.setAttribute('aria-describedby',cue.id);
      const sides=[new Map(),new Map()];
      for (const [b,[id,name]] of bounds) {
        if (b.left<left-.75) sides[0].set(id,name);
        if (b.right>right+.75) sides[1].set(id,name);
      }
      const signature=JSON.stringify([focused.length>0,...sides.map(m=>[...m])]);
      if (signature===previous) return;
      previous=signature;
      cue.replaceChildren(make('p','Scroll the drawing sideways: swipe, or focus the drawing and use the Left/Right arrow keys.'));
      sides.forEach((items,i)=>{
        if (!items.size) return;
        const side=make('p'), name=i?'Right':'Left'; side.dataset.side=name.toLowerCase();
        side.append(make('strong',`${name}: ${focused.length?'in focus — ':''}`));
        [...items].forEach(([id,text],j)=>{
          const part=isolate(text); part.dataset.part=id;
          if (j) side.append('; ');
          side.append(part);
        });
        cue.append(side);
      });
    }
    const update=(entities,reveal,fontChanged)=>{ layout?.(n.clientWidth,entities,fontChanged); sync(reveal); };
    const onScroll=()=>{ if (!frame) frame=requestAnimationFrame(()=>{frame=0;sync();}); };
    n.addEventListener('scroll',onScroll,{passive:true});
    return {nodes:[cue,n],update,
      observe(entities){
        const resize=()=>update(entities(),false);
        const observer=new ResizeObserver(resize); observer.observe(n); observer.observe(image);
        const fonts=()=>update(entities(),false,true);
        document.fonts?.addEventListener('loadingdone',fonts);
        return ()=>{observer.disconnect();document.fonts?.removeEventListener('loadingdone',fonts);n.removeEventListener('scroll',onScroll);cancelAnimationFrame(frame);};
      }};
  }
  function scene(view,register) {
    const g = canvas(...view.size);
    const marks=svg('g'), routes=svg('g'), labels=svg('g'), parts=new Map();
    const objects=new Map(view.objects.filter(o=>o.entity).map(o=>[o.entity.id,o.entity]));
    for (const o of view.objects) {
      const s=o.shape, attrs={transform:`matrix(${o.matrix.join(' ')})`,class:'vax2-object','vector-effect':'non-scaling-stroke'};
      const n = s.type==='rect' ? svg('rect',{...attrs,width:s.width,height:s.height}) : s.type==='ellipse' ?
        svg('ellipse',{...attrs,cx:s.width/2,cy:s.height/2,rx:s.width/2,ry:s.height/2}) : svg(s.type,{...attrs,points:points(s.points)});
      marks.append(tag(tag(role(n,o.role),'object',o.id),'entity',o.entity?.id));
      if (o.entity) parts.set(n,[`entity:${o.entity.id}`,o.entity.label]);
      if (o.labelAt) {
        const label=tag(svg('text',{x:o.labelAt[0],y:o.labelAt[1],class:'vax2-label'},o.entity.label),'entity',o.entity.id);
        labels.append(label); parts.set(label,[`entity:${o.entity.id}`,o.entity.label]);
      }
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
      routes.append(route); parts.set(route,[`relation:${r.id}`,relationName(r)]);
    }
    g.append(marks,routes,labels);
    function relationName(r) {
      const verb={flow:'to',linked:'linked to',inside:'inside',above:'above',separate:'separate from'}[r.kind];
      return `${objects.get(r.from).label} ${verb} ${objects.get(r.to).label}`;
    }
    const list=make('ul'), rels=make('ul');
    for (const e of objects.values()) list.append(tag(add(make('li'),make('strong',e.label),` — ${e.description}`),'entity',e.id));
    for (const r of view.relations) rels.append(tag(add(make('li'),make('strong',relationName(r)),` — ${r.text}`),'relation',r.id));
    const [w,h]=view.size;
    const minWidth=width=>Math.ceil(width*12/14); // Keep 14-unit labels at least 12 CSS px.
    let viewport=g.getAttribute('viewBox');
    function layout(available) {
      if (!available || !labels.childElementCount) return;
      // Label anchors can be inside the authored frame while the rendered text extends past it.
      // Reserve space for both weights so stage changes don't resize or shift the drawing.
      const texts=[...labels.children];
      const flip=()=>texts.forEach(n=>n.toggleAttribute('data-focused'));
      const current=labels.getBBox();
      flip(); const alternate=labels.getBBox(); flip();
      // Keep the authored geometry and label anchors exactly where they are. Add only the
      // missing margins (including room for the text halo and focus underline).
      let left=0, top=0, right=w, bottom=h;
      const pad=8;
      for (const {x,y,width,height} of [current,alternate]) {
        left=Math.min(left,Math.floor(x-pad)); top=Math.min(top,Math.floor(y-pad));
        right=Math.max(right,Math.ceil(x+width+pad)); bottom=Math.max(bottom,Math.ceil(y+height+pad));
      }
      const width=right-left, height=bottom-top, next=`${left} ${top} ${width} ${height}`;
      if (next===viewport) return;
      viewport=next;
      g.setAttribute('viewBox',viewport); g.setAttribute('width',width); g.setAttribute('height',height);
      g.style.setProperty('--vax2-drawing',`${minWidth(width)}px`);
    }
    return [...register(rail('Spatial or process view',g,minWidth(w),parts,layout)),
      disclose('Read the parts and relationships',add(make('div'),make('h4','Parts'),list,
        rels.children.length ? make('h4','Relationships') : null,rels.children.length ? rels : null))];
  }
  function chart(v,register) {
    if (v.withheld) return [make('p','Chart data withheld from writer preview. A human reviewer can inspect the original axes and values.','vax2-withheld')];
    const rows=v.rows, bars=v.encoding==='bars', h=247, T=16, B=206;
    let min=Math.min(...rows.map(r=>r.y)), max=Math.max(...rows.map(r=>r.y));
    if (bars) { min=Math.min(0,min); max=Math.max(0,max); }
    if (max===min) { if (bars) max=1; else { min-=1; max+=1; } }
    const tickSet=new Set([min,max,min<0&&max>0 ? 0 : Number(((min+max)/2).toFixed(7))]);
    const L=Math.max(40,16+Math.max(...[...tickSet].map(n=>String(n).length))*9);
    const floor=Math.max(240,L+24+(bars?rows.length*24:85)), g=canvas(floor,h);
    const note=make('p',null,'vax2-chart-note'), parts=new Map(), marks=[], labels=[];
    note.hidden=true;
    const names=rows.map(r=>bars?r.object.label:String(r.x));
    const fingerprints=bars ? names.map(categoryFingerprint) : [];
    const similar=fingerprints.includes('') || new Set(fingerprints).size!==fingerprints.length;
    const keyIntro=bars ? make('p') : null, key=bars ? barKey() : null;
    function barKey() {
      const heading='Bar categories and values', list=make('ol');
      list.setAttribute('role','list');
      for (const [i,r] of rows.entries()) {
        const badge=make('span',i+1,'vax2-bar-badge'); badge.setAttribute('aria-hidden','true');
        const copy=add(make('span',null,'vax2-bar-copy'),isolate(names[i]),fingerprints[i] ? null : make('em','No visible category text'));
        const amount=make('span',String(r.y),'vax2-bar-amount');
        if (unit(v.y.unit)) amount.append(' ',isolate(v.y.unit));
        const value=add(make('span','Value: ','vax2-bar-value'),amount);
        const row=tag(add(make('li'),make('span',`Bar ${i+1}: `,'vax2-sr-only'),badge,add(make('span',null,'vax2-bar-entry'),copy,value)),'entity',r.entity);
        row.dataset.bar=i+1; list.append(row);
      }
      const section=add(make('section',null,'vax2-bar-key'),make('h4',heading),keyIntro,list);
      section.setAttribute('aria-label',heading); section.dir='ltr'; section.tabIndex=0;
      return section;
    }
    const y=value=>B-(B-T)*(value-min)/(max-min);
    let drawn=0;
    function layout(available,entities,fontChanged) {
      if (!available) return;
      const w=Math.max(available,floor), R=w-24, width=R-L, slot=width/rows.length;
      if (drawn!==w || bars && fontChanged) {
        drawn=w;
        g.setAttribute('viewBox',`0 0 ${w} ${h}`);g.setAttribute('width',w);
        const grid=svg('g'), x=(r,i)=>L+width*(bars?(i+.5)/rows.length:(r.x-rows[0].x)/(rows.at(-1).x-rows[0].x));
        for (const val of tickSet) {
          grid.append(svg('line',{x1:L,y1:y(val),x2:R,y2:y(val),class:val===0?'vax2-base':'vax2-grid'}),svg('text',{x:L-8,y:y(val),class:'vax2-tick','text-anchor':'end','dominant-baseline':'middle'},String(val)));
        }
        grid.append(svg('path',{d:`M ${L} ${T} V ${B} H ${R}`,fill:'none',class:'vax2-base'}));
        g.replaceChildren(grid);
        if (!bars) g.append(role(svg('polyline',{points:points(rows.map((r,i)=>[x(r,i),y(r.y)])),class:'vax2-route'}),'primary'));
        parts.clear();
        const bw=Math.min(65,slot*.63);
        rows.forEach((r,i)=>{
          const X=x(r,i),Y=y(r.y),mark=tag(role(svg('g',{'data-sample':i}),bars?'neutral':'primary'),'entity',r.entity);
          if (bars && r.y!==0) mark.append(svg('rect',{x:X-bw/2,y:Math.min(Y,y(0)),width:bw,height:Math.abs(Y-y(0)),class:'vax2-bar'}));
          else if (bars) mark.append(svg('line',{x1:X-bw/2,x2:X+bw/2,y1:Y,y2:Y,class:'vax2-route'}));
          else mark.append(svg('line',{x1:X,x2:X,y1:B,y2:B+6,class:'vax2-base vax2-x-tick'}),svg('circle',{cx:X,cy:Y,r:5,class:'vax2-point'}));
          const anchor=bars?'middle':i===0?'start':i===rows.length-1?'end':'middle';
          labels[i]=svg('text',{x:X,y:B+23,'text-anchor':anchor,class:bars?'vax2-tick vax2-bar-name':'vax2-tick'},names[i]);
          if (bars) mark.dataset.bar=i+1;
          mark.append(labels[i]);marks[i]=mark;g.append(mark);parts.set(mark,[`sample:${i}`,names[i]]);
        });
        if (bars) {
          const fits=()=>labels.every(label=>{
            const {x,y,width,height}=label.getBBox(), center=Number(label.getAttribute('x'));
            return width>0 && x>=center-slot/2+3 && x+width<=center+slot/2-3 && y>=B+4 && y+height<=h-3;
          });
          // Measure both styles once per width/font change. A stage must never change a bar's identifier.
          let useNames=!similar && fits();
          if (useNames) {
            marks.forEach(m=>m.setAttribute('data-focused',''));
            useNames=fits();
          }
          g.dataset.categoryMode=useNames?'names':'key';
          keyIntro.textContent=useNames ? 'Match each name beneath a bar to the same category below. List numbers show the bars’ left-to-right order.' :
            'Match each numbered badge to its category and value below. Bars are numbered left to right.';
          if (!useNames) labels.forEach((label,i)=>{
            const X=x(rows[i],i), badge=svg('g',{class:'vax2-bar-badge'});
            badge.append(svg('rect',{x:X-10,y:B+8,width:20,height:20,rx:4}),
              svg('text',{x:X,y:B+18,'text-anchor':'middle','dominant-baseline':'central'},i+1));
            label.replaceWith(badge);parts.set(marks[i],[`sample:${i}`,`Bar ${i+1}`]);
          });
        }
      }
      const focused=rows.map(r=>entities.has(r.entity));
      marks.forEach((m,i)=>m.toggleAttribute('data-focused',focused[i]));
      if (!bars) {
        const accepted=[], order=new Set([...rows.keys()].filter(i=>focused[i]).concat(0,rows.length-1,[...rows.keys()]));
        // Measure the actual attached font (including focus weight). Labels never move off
        // their sample x; conflicting labels are omitted, not rounded or replaced with ticks.
        labels.forEach(label=>label.removeAttribute('data-omitted'));
        const boxes=labels.map(label=>label.getBBox());
        for (const i of order) {
          const {x,width}=boxes[i], right=x+width;
          if (x<3 || right>w-3 || accepted.some(([a,b])=>right+5>a && x<b+5)) labels[i].setAttribute('data-omitted','');
          else accepted.push([x,right]);
        }
        const omitted=rows.length-accepted.length;
        note.textContent=omitted?`${omitted} of ${rows.length} sample times are not labelled to avoid overlap. Use “Read the exact values” for every sample.`:'';
        note.hidden=!note.textContent;
      }
    }
    const tbl=make('table'), named=rows.some(r=>!bars&&r.object);
    const columns=[...(bars?['Bar']:[]),v.x.label+unit(v.x.unit),...(named?['Linked part']:[]),v.y.label+unit(v.y.unit)];
    tbl.append(make('caption',`${v.title} · exact supplied values`),add(make('thead'),add(make('tr'),...columns.map(s=>{const n=make('th',s);n.scope='col';return n;}))));
    const body=make('tbody');
    rows.forEach((r,i)=>{
      const name=bars ? add(make('th'),isolate(names[i])) : make('th',names[i]); name.scope='row';
      const ordinal=bars ? add(make('td'),isolate(i+1)) : null;
      if (ordinal) ordinal.className='vax2-bar-ordinal';
      body.append(tag(add(make('tr'),ordinal,name,named?make('td',r.object?.label ?? '—'):null,make('td',String(r.y))),'entity',r.entity));
    });
    tbl.append(body);
    if (bars) { tbl.dir='ltr'; tbl.className='vax2-bar-table'; }
    const axes=add(make('p',null,'vax2-chart-axes'),make('strong','Horizontal: '),`${v.x.label}${unit(v.x.unit)} · `,make('strong','Vertical: '),`${v.y.label}${unit(v.y.unit)}`);
    return [make('h4',v.title),axes,bars?make('p','Bar lengths share a zero baseline.'):null,
      ...register(rail('Data chart',g,floor,parts,layout)),key,
      bars?null:make('p','Points use actual x positions. Lines guide the eye between supplied points.'),bars?null:note,disclose('Read the exact values',tbl)];
  }
  function photo(v, a, writer) {
    const withheld=writer && ['model-ingestion-deny','model-ingestion-unknown'].includes(a?.withheld) && !Object.hasOwn(a,'base64');
    if (!a || a.sha256!==v.basis.sha256 || a.mime!==v.basis.mime || !['image/jpeg','image/png'].includes(a.mime) ||
      (!withheld && (Object.hasOwn(a,'withheld') || typeof a.base64!=='string' || !/^[A-Za-z0-9+/]+=*$/.test(a.base64)))) throw new Error('Missing admitted media projection.');
    const [w,h]=v.size, g=canvas(w,h);
    g.setAttribute('class','vax2-photo'); g.setAttribute('data-decoding',withheld?'withheld':'pending');
    const msg=withheld ? make('p',`Image withheld from writer preview: model ingestion ${a.withheld==='model-ingestion-deny'?'denied':'not confirmed'}. The blank frame preserves the viewport and any marker positions; it does not show source pixels.`,'vax2-withheld') :
      make('p','Image unavailable. Use the description or ask the host for another view.');
    if (!withheld) {
      const raster=svg('image',{width:v.basis.width,height:v.basis.height,transform:`matrix(${v.matrix.join(' ')})`,preserveAspectRatio:'none'});
      msg.hidden=true;
      raster.addEventListener('error',()=>{g.setAttribute('data-decoding','failed');g.setAttribute('hidden','');msg.hidden=false;});
      raster.addEventListener('load',()=>g.setAttribute('data-decoding','loaded'));
      raster.setAttribute('href',`data:${a.mime};base64,${a.base64}`); g.append(raster);
    }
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
    const meta=v.provenance;
    const owner=writer ? (withheld ? null : make('p','For writer inspection only. Source and rights details remain with the host.','vax2-credit')) :
      v.kind==='photo' ? make('p',null,'vax2-credit') : make('p',`${meta.provenance.simulation ? 'Simulated adapter output' : 'Generated illustration'} · fictional, not documentary. ${meta.alt}`,'vax2-credit');
    if (!writer && v.kind==='photo') {
      const link=make('a','Source and rights');link.href=meta.sourceUrl;link.rel='noreferrer';
      owner.append(`${meta.attribution} · ${meta.displayRights.label}. `,link,
        v.presentation ? ` · ${v.presentation}. Original source bytes retained.` : '',
        v.pins.length ? ' · Separate markers refer to the admitted frame.' : '');
    }
    return [withheld?msg:null,g,withheld?null:msg,key.children.length?key:null,owner];
  }
  function mount(target,projection,options={}) {
    const spec=structuredClone(projection?.spec), writer=projection?.audience==='writer';
    if (!(target instanceof Element) || spec?.version!==2 || !['preview','released'].includes(spec.phase) || (writer && (spec.phase!=='preview' || spec.followUp || options.state!==undefined))) throw new TypeError('Expected a trusted v2 render projection and mount element.');
    const verified=options.state===undefined ? {ok:true,state:blank(spec)} : validateState(spec,options.state);
    if (!verified.ok) throw Object.assign(new Error(verified.message),{code:verified.code});
    let state=verified.state, disposed=false;
    const root=make('section',null,'vax2'), updates=[], rails=[], supportDetails=new Map();
    const register=r=>{rails.push(r);return r.nodes;};
    let focusedEntities=new Set();
    root.setAttribute('aria-label',spec.title); root.dataset.revision=spec.revision;
    for (const [k,value] of Object.entries(spec.theme)) root.style.setProperty(`--vax2-${k}`,value);
    const pushEvent = (kind) => {
      if (spec.phase==='released' && typeof options.onEvent==='function') options.onEvent({version:2,kind,revision:spec.revision,stage:state.stage});
    };
    root.append(make('p',writer?'Writer preview · not approved':spec.phase==='preview'?'Author preview · not approved · human only — do not share with a model':'VisualAid · task companion','vax2-kicker'),make('h2',spec.title),make('p',spec.objective,'vax2-objective'),make('p',spec.prompt,'vax2-prompt'));
    if (writer && projection.redacted.length) root.append(make('p','Some content is withheld from model input. A human reviewer must check the complete view.','vax2-withheld'));
    if (spec.assumptions.length || spec.gaps.length) root.append(add(make('div',null,'vax2-scope'),...spec.assumptions.map(t=>make('p',t)),...spec.gaps.map(t=>make('p',`Not established: ${t}`))));
    if (spec.stages.length) {
      const select=make('select');
      for (const s of spec.stages) { const opt=make('option',s.label);opt.value=s.id;select.append(opt); }
      let status=make('p',null,'vax2-stage-note');status.setAttribute('aria-live','polite');
      root.append(add(make('div',null,'vax2-stage'),add(make('label','Focus of the view'),select),status));
      select.addEventListener('change',()=>{
        if (disposed || !spec.stages.some(s=>s.id===select.value) || select.value===state.stage) return;
        state={...state,stage:select.value}; refresh(true); pushEvent('stage');
      });
      updates.push(s=>{select.value=s.id;status.textContent=s.note;});
    }
    if (spec.correspondence) root.append(make('p',`${spec.correspondence.text} Shared parts: ${spec.correspondence.entities.map(e=>e.label).join(', ')}.`,'vax2-link'));
    const media=new Map(projection.media.map(a=>[a.id,a]));
    for (const [i,v] of spec.views.entries()) {
      const figure=make('figure',null,'vax2-view'); figure.dataset.view=v.id;
      const raster=v.type==='image'?media.get(v.asset):null;
      const kind=v.type==='image'?(raster?.withheld?'Image placeholder':v.kind==='photo'?(v.pins.length?'Source photograph · annotated':'Source photograph · plain'):'Fictional illustration'):
        v.type==='chart'?(v.withheld?'Chart placeholder':'Supplied data'):'Schematic';
      figure.append(add(make('figcaption'),make('p',`${String(i+1).padStart(2,'0')}  /  ${kind}`,'vax2-kicker'),make('p',v.caption)));
      add(figure,...(v.type==='scene'?scene(v,register):v.type==='chart'?chart(v,register):photo(v,raster,writer)));
      root.append(figure);
    }
    for (const word of spec.words) root.append(make('p',word,'vax2-words'));
    if (Object.keys(spec.supports).length) {
      const supports=make('section',null,'vax2-support'); supports.append(make('h3','Optional support'));
      for (const k of scopes) if (spec.supports[k]) {
        const d=disclose(supportNames[k],make('p',spec.supports[k]));
        supportDetails.set(k,d);d.addEventListener('toggle',readAssistance);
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
        const link=make(s.url?'a':'span',s.label??s.id);if (s.url) {link.href=s.url;link.rel='noreferrer';}
        list.append(add(make('li'),link,` — ${s.locator} (${s.revision})`));
      }
      root.append(disclose('Sources and scope',add(make('div'),spec.illustrative?make('p','Includes illustrative material; this is not observational evidence.'):null,list.children.length?list:null)));
    }
    function readAssistance() {
      if (disposed) return;
      // The native disclosure opens synchronously; its toggle event arrives later.
      const newOpens=[...supportDetails].filter(([k,d])=>d.open&&!state.opened.includes(k)).map(([k])=>k);
      if (newOpens.length) state={...state,opened:[...state.opened,...newOpens]};
    }
    function snapshot() { readAssistance(); return structuredClone(state); }
    function refresh(reveal) {
      const s=spec.stages.find(x=>x.id===state.stage);
      if (s) {
        focusedEntities=new Set(s.entities);
        const relations=new Set(s.relations);
        root.querySelectorAll('[data-entity], [data-relation]').forEach(n=>{
          const on=focusedEntities.has(n.dataset.entity)||relations.has(n.dataset.relation);
          n.toggleAttribute('data-focused',on);
          const cell=n.matches('li') ? n : n.matches('tr') ? n.querySelector('.vax2-bar-ordinal, th') : null;
          if (cell) {
            cell.querySelector('.vax2-focus-text')?.remove();
            if (on) cell.prepend(make('span','In focus: ','vax2-focus-text'));
          }
        });
        updates.forEach(fn=>fn(s));
      }
      rails.forEach(r=>r.update(focusedEntities,reveal));
    }
    target.append(root); refresh(true);
    const stopObserving=rails.map(r=>r.observe(()=>focusedEntities));
    return Object.freeze({
      snapshot,
      async save(store,key,expectedToken) {
        if (disposed || spec.phase!=='released') return {ok:false,code:'not-live',message:'Only a mounted released aid can save learner state.'};
        if (!globalThis.VisualAidStoreV2) return {ok:false,code:'missing-store-helper',message:'Load the packaged host store helper before saving.'};
        return globalThis.VisualAidStoreV2.writeStored(store,key,expectedToken,snapshot());
      },
      inspect:()=>({phase:spec.phase,revision:spec.revision,stateKey:spec.stateKey,stage:state.stage,
        scrollViews:[...root.querySelectorAll('.vax2-rail')].map(n=>({view:n.closest('figure').dataset.view,width:n.clientWidth,contentWidth:n.scrollWidth})),
        media:[...root.querySelectorAll('[data-decoding]')].map(n=>({view:n.closest('figure').dataset.view,status:n.dataset.decoding})),
        note:'Browser observations only; inspect pixels, semantic fit and correspondence separately.'}),
      destroy(){disposed=true;stopObserving.forEach(stop=>stop());root.remove();}
    });
  }
  globalThis.VisualAidExplainerV2=Object.freeze({mount,validateState});
})();
