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
  const parentOf=n=>n.assignedSlot??n.parentElement??n.getRootNode().host;
  const hostRepair='Check host styles for visible, contrasting names, keys, values and relationships on a solid background. For missing outlines, zero marks or routes, try a solid stroke. Retry in a supported reader browser and font.';
  // Paint uses only this snapshot; the change signature samples the very same
  // inputs. Typography/layout have separate inputs for the fit and glyph passes.
  const paintProperties=('display visibility opacity contentVisibility filter backdropFilter mixBlendMode maskImage clipPath clip transform scale rotate translate zoom '+
    'backgroundColor backgroundImage backgroundClip color webkitTextFillColor webkitTextStrokeWidth textShadow fill fillOpacity stroke strokeOpacity strokeWidth paintOrder '+
    'overflowX overflowY transformOrigin webkitLineClamp fontSize').split(' ');
  const layoutProperties=('font fontFamily fontWeight fontStyle fontFeatureSettings fontVariationSettings fontVariantLigatures fontVariantCaps fontVariantNumeric fontSizeAdjust fontStretch '+
    'direction writingMode letterSpacing wordSpacing fontKerning textRendering textTransform whiteSpace textOverflow transformBox textIndent').split(' ');
  function paintInputs(n,s) {
    const paint=Object.fromEntries(paintProperties.map(p=>[p,s[p]]));
    paint.animated=!!n.getAnimations?.().length;
    paint.object=n.namespaceURI===NS&&n.hasAttribute('data-object');
    paint.authored=paint.object?n.getAttribute('transform'):null;
    return paint;
  }
  // The same geometry inputs feed admission and freshness, even if the mark is
  // currently hidden by our text fallback. Translation is not stroke length.
  function strokeInputs(n,s) {
    // These renderer primitives have one continuous subpath. Do not assume
    // the dash phase continues across moves in a general SVG path.
    if (!['rect','ellipse','polygon','polyline','line'].includes(n.localName)) return null;
    const {strokeWidth,strokeDasharray,strokeDashoffset,strokeLinecap,vectorEffect}=s;
    try {
      const m=n.getScreenCTM(), length=n.getTotalLength();
      return {strokeWidth,strokeDasharray,strokeDashoffset,strokeLinecap,vectorEffect,
        pathLength:n.hasAttribute('pathLength'),length,
        // Some engines still return the inherently 2D legacy SVGMatrix.
        linear:m&&m.is2D!==false?[m.a,m.b,m.c,m.d]:null};
    } catch { return null; }
  }
  const pixels=value=>/^-?(?:\d+(?:\.\d+)?|\.\d+)px$/.test(value)?Number(value.slice(0,-2)):NaN;
  function hasStrokeGeometry(input) {
    if (!input) return false;
    const {strokeWidth,strokeDasharray,strokeDashoffset,strokeLinecap,vectorEffect,pathLength,length,linear}=input;
    const width=pixels(strokeWidth);
    if (!(width>0&&Number.isFinite(width)&&length>0&&Number.isFinite(length))||pathLength||!linear?.every(Number.isFinite)||
        !['none','non-scaling-stroke'].includes(vectorEffect)||!['butt','round','square'].includes(strokeLinecap)) return false;
    const [a,b,c,d]=linear;
    // Smallest singular value: a lower bound on stretch in *any* direction.
    const stretch=Math.abs(a*d-b*c)/((Math.hypot(a+d,b-c)+Math.hypot(a-d,b+c))/2);
    if (!(stretch>0&&Number.isFinite(stretch))) return false;
    if (strokeDasharray==='none') return true;
    if (!strokeDasharray||strokeDasharray.length>512) return false;
    const dash=strokeDasharray.split(/[,\s]+/).map(pixels), offset=pixels(strokeDashoffset);
    if (dash.length>32||!dash.every(v=>Number.isFinite(v)&&v>=0)||!Number.isFinite(offset)) return false;
    if (dash.length%2) dash.push(...dash);
    const period=dash.reduce((sum,v)=>sum+v,0);
    if (!(period>0&&Number.isFinite(period))) return false;
    // For non-scaling stroke require evidence even on the shorter of the
    // local path and a lower bound on its viewport length. No dash-unit guess.
    const limit=vectorEffect==='none'?length:length*Math.min(1,stretch);
    let phase=offset%period;
    if (phase<0) phase+=period;
    let start=-phase;
    for (let i=0;i<dash.length;i++) {
      const end=start+dash[i];
      if (i%2===0) {
        // Ignore extensions of nonzero dashes. Only a round cap witnesses a
        // zero-length dash, and only strictly inside the path, not at a seam.
        const at=end<=0?start+period:start;
        if (dash[i]>0 ? Math.max(0,at)<Math.min(limit,at+dash[i]) : strokeLinecap==='round'&&at>0&&at<limit) return true;
      }
      start=end;
    }
    return false;
  }
  function styleReader() {
    const cache=new Map();
    return n=>{
      if (!cache.has(n)) {
        const s=getComputedStyle(n);
        if (!s) throw new Error('No computed style');
        cache.set(n,s);
      }
      return cache.get(n);
    };
  }
  function styleSignature(nodes,spatial=[]) {
    try {
      const read=styleReader(), seen=new Set(), values=[];
      for (let n of nodes) for (;n&&!seen.has(n);n=parentOf(n)) {
        seen.add(n);
        const s=read(n);
        values.push(Object.values(paintInputs(n,s)),layoutProperties.map(p=>s[p]),n.getAttribute('lang'));
      }
      return JSON.stringify([values,spatial.filter(([,mark])=>mark==='stroke').map(([n])=>strokeInputs(n,read(n)))]);
    } catch { return null; }
  }
  // Computed solid sRGB only. Canvas below qualifies glyphs, not this paint.
  function rgba(value) {
    const m=/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(value);
    return m&&[+m[1],+m[2],+m[3],+(m[4]??1)];
  }
  function contrast(a,b) {
    const light=c=>c.slice(0,3).map(x=>x/255).reduce((l,x,i)=>l+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);
    const x=light(a), y=light(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  function authoredTransform(s) {
    if (s.authored===null||s.transformOrigin!=='0px 0px') return false;
    const expected=s.authored.slice(7,-1).split(' ').map(Number), actual=new DOMMatrixReadOnly(s.transform);
    return actual.is2D&&['a','b','c','d','e','f'].every((k,i)=>Math.abs(actual[k]-expected[i])<=1e-5*Math.max(1,Math.abs(expected[i])));
  }
  function plainPaint(s,focusShadow=false) {
    return s.display!=='none' && s.visibility==='visible' && +s.opacity===1 && (!s.contentVisibility||s.contentVisibility==='visible') &&
      (s.filter==='none'||focusShadow&&/^drop-shadow\(rgba?\([^)]+\) 0px 0px 1\.25px\)$/.test(s.filter)) &&
      (!s.backdropFilter||s.backdropFilter==='none') && s.mixBlendMode==='normal' && s.maskImage==='none' && s.clipPath==='none' && s.clip==='auto' &&
      (s.object ? authoredTransform(s) : s.transform==='none') &&
      [s.scale,s.rotate,s.translate].every(x=>!x||x==='none') && (!s.zoom||s.zoom==='1'||s.zoom==='normal') && !s.animated;
  }
  function paintWitness() {
    const computed=styleReader(), cache=new Map();
    const read=n=>{
      if (!cache.has(n)) cache.set(n,paintInputs(n,computed(n)));
      return cache.get(n);
    };
    return (n,{frame=null,mark=null}={})=>{
      const s=read(n), isSVG=n.namespaceURI===NS;
      let back=null;
      const b=n.getBoundingClientRect();
      if (frame) {
        const f=read(frame), box=frame.getBoundingClientRect();
        back=rgba(f.fill);
        if (!plainPaint(f)||back?.[3]!==1||+f.fillOpacity!==1||!box.width||!box.height||
            b.left<box.left||b.right>box.right||b.top<box.top||b.bottom>box.bottom) return false;
      }
      for (let p=n;p;p=parentOf(p)) {
        const a=read(p);
        if (!plainPaint(a,p===n&&mark==='fill'&&n.matches('.vax2-bar,.vax2-point'))) return false;
        if (p.namespaceURI!==NS&&!p.matches('.vax2-rail')&&[a.overflowX,a.overflowY].some(v=>v==='hidden'||v==='clip') ||
            a.webkitLineClamp&&a.webkitLineClamp!=='none') return false;
        if (back) continue;
        if (a.backgroundImage!=='none') return false;
        const c=rgba(a.backgroundColor);
        if (!c||c[3]!==0&&c[3]!==1) return false;
        if (c[3]===1) {
          if (!['border-box','padding-box','content-box'].includes(a.backgroundClip)) return false;
          back=c;
        }
      }
      if (!back||(!b.width&&!b.height)||(!mark&&(!b.width||!b.height))) return false;
      const stroke=mark==='stroke', ink=rgba(isSVG?(stroke?s.stroke:s.fill):(s.webkitTextFillColor||s.color));
      if (ink?.[3]!==1 || isSVG&&+(stroke?s.strokeOpacity:s.fillOpacity)!==1 || contrast(ink,back)<4.5) return false;
      if (stroke) return hasStrokeGeometry(strokeInputs(n,computed(n)));
      if (mark) return true;
      if (isSVG) {
        const halo=rgba(s.stroke);
        if (s.stroke!=='none'&&+s.strokeOpacity!==0&&halo?.[3]!==0 &&
            (halo?.[3]!==1||contrast(halo,back)!==1||!(s.paintOrder.startsWith('stroke')||s.paintOrder.startsWith('markers stroke'))||parseFloat(s.strokeWidth)>3)) return false;
      } else if (s.textShadow!=='none'||parseFloat(s.webkitTextStrokeWidth)>0) return false;
      return parseFloat(s.fontSize)>=8;
    };
  }
  // Direct text nodes include e.g. value units, instance qualifiers and verbs,
  // not just the nested spans that contain names. Exclude our own hidden aids.
  function textSurfaces(root) {
    const surfaces=new Set(), walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n=walker.currentNode.parentElement;
      if (walker.currentNode.data.trim()&&!n.closest('.vax2-focus-text,.vax2-sr-only,.vax2-name-note')) surfaces.add(n);
    }
    return [...surfaces];
  }
  function textInk() {
    let last, valid;
    return (nodes,fontChanged,distinct=false)=>{
      const names=nodes.map(n=>[...n.childNodes].filter(t=>t.nodeType===Node.TEXT_NODE).map(t=>t.data).join(''));
      const types=nodes.map(n=>({type:labelType(n,undefined,true)}));
      const next=JSON.stringify([names,types,distinct]);
      if (fontChanged||next!==last) {
        const {blanks,pairs}=compareLabelInk([types],names,true);
        valid=!blanks.length&&(!distinct||!pairs.length);
        last=next;
      }
      return valid;
    };
  }
  let cueId=0;
  function rail(label,image,minWidth,parts,layout,{probes=[],fallback=null,sampleStyle=null}={}) {
    const n=add(make('div',null,'vax2-rail'),image,fallback), cue=make('div',null,'vax2-rail-cue');
    image.style.setProperty('--vax2-drawing',`${minWidth}px`);
    n.setAttribute('role','region'); n.setAttribute('aria-label',label); n.dir='ltr'; n.tabIndex=0;
    cue.hidden=true; cue.id=`vax2-rail-cue-${++cueId}`;
    let previous='', knownStyle, knownWidth, stopped=false, pageAway=false;
    const active=()=>!stopped&&n.isConnected&&!document.hidden&&!pageAway;
    function sync(reveal=false) {
      if (!n.clientWidth || n.hasAttribute('data-scene-fallback')) {
        cue.hidden=true; n.removeAttribute('aria-describedby'); return;
      }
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
    const update=(entities,reveal,fontChanged,viewportChanged)=>{
      if (!active()) return;
      const next=sampleStyle?.(), width=n.clientWidth, changed=next!==knownStyle;
      if (!changed&&!fontChanged&&!viewportChanged&&!reveal&&width===knownWidth) return;
      layout?.(width,entities,changed,viewportChanged||width!==knownWidth,reveal,fontChanged);
      if (sampleStyle) knownStyle=sampleStyle();
      knownWidth=n.clientWidth;
      sync(reveal);
    };
    // Keep the cue on the same native scroll delivery, not a later frame.
    // This path only reads bounds; it does not re-check style or glyphs.
    const onScroll=()=>{ if (active()) sync(); };
    n.addEventListener('scroll',onScroll,{passive:true});
    return {nodes:[cue,n],update,active,
      observe(entities){
        let pending=0, timer=0;
        const fonts=()=>update(entities(),false,true);
        const reconcile=()=>update(entities(),false);
        const resized=()=>update(entities(),false,false,true);
        const queue=fn=>{ if (active()&&!pending) pending=requestAnimationFrame(()=>{pending=0;fn();}); };
        const observer=typeof ResizeObserver==='function' ? new ResizeObserver(()=>queue(reconcile)) : null;
        for (const el of [n,image,...probes]) observer?.observe(el);
        const attributes=typeof MutationObserver==='function' ? new MutationObserver(()=>queue(reconcile)) : null;
        for (let el=n;el;el=parentOf(el)) attributes?.observe(el,{attributes:true,attributeFilter:['class','style','dir','hidden','lang']});
        const windowResize=()=>queue(resized);
        window.addEventListener('resize',windowResize);
        document.fonts?.addEventListener('loadingdone',fonts);
        document.fonts?.addEventListener('loadingerror',fonts);
        // CSSOM/adopted rules have no universal event. Unchanged samples do not
        // run the SVG fit or canvas passes. Hidden pages don't sample at all.
        function schedule() { if (active()&&!timer&&sampleStyle) timer=setTimeout(tick,800); }
        function tick() {
          timer=0;
          if (!n.isConnected) { stop();return; }
          if (active()) reconcile();
          schedule();
        }
        const visibility=()=>{
          if (!active()) { clearTimeout(timer);timer=0; }
          else { fonts();schedule(); }
        };
        const hide=()=>{pageAway=true;visibility();}, show=()=>{pageAway=false;visibility();};
        document.addEventListener('visibilitychange',visibility);
        window.addEventListener('pagehide',hide); window.addEventListener('pageshow',show);
        function stop() {
          stopped=true;observer?.disconnect();attributes?.disconnect();
          document.fonts?.removeEventListener('loadingdone',fonts);document.fonts?.removeEventListener('loadingerror',fonts);
          window.removeEventListener('resize',windowResize);document.removeEventListener('visibilitychange',visibility);
          window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);
          n.removeEventListener('scroll',onScroll);cancelAnimationFrame(pending);clearTimeout(timer);
        }
        schedule();
        return stop;
      }};
  }
  // All boxes below are in scene coordinates. Keep stroke/underline clearance
  // explicit; getBBox() alone describes layout, not every painted pixel.
  const boxOf=n=>{const {x,y,width,height}=n.getBBox();return [x,y,x+width,y+height];};
  const grow=([l,t,r,b],d)=>[l-d,t-d,r+d,b+d];
  const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
  const hits=(a,b)=>a[0]<=b[2]&&a[1]<=b[3]&&a[2]>=b[0]&&a[3]>=b[1];
  const corners=([l,t,r,b])=>[[l,t],[r,t],[r,b],[l,b]];
  function pathHits(box,path,closed) {
    // Clip each segment against the box, then check whether the path encloses it.
    let inside=false;
    for (let i=closed?0:1;i<path.length;i++) {
      const a=path.at(i-1), b=path[i];
      let enter=0, exit=1;
      for (let k=0;k<2;k++) {
        const d=b[k]-a[k];
        if (!d) { if (a[k]<box[k] || a[k]>box[k+2]) exit=-1; continue; }
        const p=(box[k]-a[k])/d, q=(box[k+2]-a[k])/d;
        enter=Math.max(enter,Math.min(p,q)); exit=Math.min(exit,Math.max(p,q));
      }
      if (exit>=enter) return true;
      const [x,y]=box;
      if (closed && (a[1]>y)!==(b[1]>y) && x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])) inside=!inside;
    }
    return inside;
  }
  function markFocus(root,entities,relations) {
    root.querySelectorAll('[data-entity], [data-relation]').forEach(n=>{
      const on=entities.has(n.dataset.entity)||relations.has(n.dataset.relation);
      n.toggleAttribute('data-focused',on);
      const cell=n.matches('li') ? n : n.matches('tr') ? n.querySelector('.vax2-bar-ordinal, th') : null;
      if (cell) {
        cell.querySelector('.vax2-focus-text')?.remove();
        if (on) cell.prepend(make('span','In focus: ','vax2-focus-text'));
      }
    });
  }
  function scene(view,register,preview,focus) {
    const g = canvas(...view.size);
    const marks=svg('g'), routes=svg('g'), labels=svg('g'), badges=svg('g'), probes=svg('g',{class:'vax2-scene-probes'}), parts=new Map();
    const entries=[], markGeometry=[], routeGeometry=[];
    const key=add(make('section',null,'vax2-scene-key'),make('h4','Scene label key'),make('p','Match each boxed key in the drawing to its part below.'));
    const rows=add(key,make('ul')).lastChild;
    const fallback=make('p','Drawing unavailable. Read the parts and relationships below.','vax2-scene-unavailable');
    const note=make('p',null,'vax2-scene-review'); note.hidden=true;note.setAttribute('role','status');
    const textHasInk=textInk();
    const objects=new Map(), groups=new Map();
    for (const [position,o] of view.objects.entries()) if (o.entity) {
      const group=groups.get(o.entity.id) ?? [];
      group.push(o.id); groups.set(o.entity.id,group);
      objects.set(o.id,{o,index:group.length,position:position+1,group});
    }
    const ordinal=({index,group})=>group.length>1 ? ` (authored instance ${index} of ${group.length})` : '';
    const unlabelled=[...objects.values()].filter(({o})=>!o.labelAt);
    const affected=new Set(), fingerprints=new Map();
    for (const instance of objects.values()) {
      const {o,group}=instance, name=categoryFingerprint(o.entity.label), others=fingerprints.get(name) ?? [];
      if (!name || group.length>1) affected.add(o.id);
      others.push(instance); fingerprints.set(name,others);
    }
    const nameRepair='Use distinct, visible names; review the exact objects with the brief owner and recheck in the reader’s font.';
    const similar=[...fingerprints.values()].filter(group=>new Set(group.map(({o})=>o.entity.id)).size>1);
    for (const group of similar) group.forEach(({o})=>affected.add(o.id));
    const unresolved=make('section',null,'vax2-scene-unresolved');
    if (unlabelled.length) {
      const list=make('ul');
      for (const instance of unlabelled) {
        const {o}=instance;
        list.append(tag(add(make('li'),isolate(o.entity.label),ordinal(instance),` (object ${instance.position}: `,isolate(o.id),') — ',isolate(o.entity.description)),'entity',o.entity.id));
      }
      add(unresolved,make('h4','Drawn objects without labels'),make('p','Their locations are unresolved. This list does not locate these shapes in the drawing.'),list);
    } else unresolved.hidden=true;
    for (const o of view.objects) {
      const s=o.shape, attrs={transform:`matrix(${o.matrix.join(' ')})`,class:'vax2-object','vector-effect':'non-scaling-stroke'};
      const n = s.type==='rect' ? svg('rect',{...attrs,width:s.width,height:s.height}) : s.type==='ellipse' ?
        svg('ellipse',{...attrs,cx:s.width/2,cy:s.height/2,rx:s.width/2,ry:s.height/2}) : svg(s.type,{...attrs,points:points(s.points)});
      marks.append(tag(tag(role(n,o.role),'object',o.id),'entity',o.entity?.id));
      if (o.entity) {
        const [a,b,c,d,x,y]=o.matrix;
        const outline=(s.points ?? corners([0,0,s.width,s.height])).map(([u,v])=>[a*u+c*v+x,b*u+d*v+y]);
        markGeometry.push({o,n,outline,closed:s.type!=='polyline'});
      }
      if (o.labelAt) {
        const [x,y]=o.labelAt, e=o.entity, code=`K${entries.length+1}`;
        const attrs={x,y,class:'vax2-label'};
        const label=tag(svg('text',{...attrs,'data-label-object':o.id},e.label),'entity',e.id);
        const plain=svg('text',attrs,e.label), bold=svg('text',{...attrs,'data-focused':''},e.label);
        const badge=tag(svg('g',{class:'vax2-scene-badge','data-label-object':o.id}),'entity',e.id);
        const frame=svg('rect',{rx:4}), glyph=svg('text',{x,y},code);
        badge.append(frame,glyph);
        const token=make('bdi',code,'vax2-scene-token'); token.dir='ltr';token.dataset.key=code;
        const description=make('bdi',e.description);description.dataset.description='';
        const blank=make('em',' Name has no visible ink.','vax2-name-note');
        const strong=add(make('strong'),isolate(e.label),ordinal(objects.get(o.id)));
        const row=tag(add(make('li'),token,add(make('span'),strong,description)),'entity',e.id);
        row.dataset.labelObject=o.id;
        const part=[`object:${o.id}`,`${e.label}${ordinal(objects.get(o.id))}`];
        labels.append(label); badges.append(badge); probes.append(plain,bold);rows.append(row);
        const entry={o,code,label,plain,bold,badge,frame,glyph,row,part,blank,strong};
        entries.push(entry);
      }
    }
    for (const r of view.relations) {
      if (!r.points) continue;
      const route=tag(role(svg('g'),r.role),'relation',r.id);
      route.append(svg('polyline',{class:'vax2-route',points:points(r.points),'vector-effect':'non-scaling-stroke'}));
      let arrow=null;
      if (r.kind==='flow') {
        const [a,b]=r.points.slice(-2), dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        const ux=dx/len,uy=dy/len,L=Math.min(11,len*.8);
        arrow=[b,[b[0]-L*ux-4*uy,b[1]-L*uy+4*ux],[b[0]-L*ux+4*uy,b[1]-L*uy-4*ux]];
        route.append(svg('polygon',{class:'vax2-arrow',points:points(arrow)}));
      }
      routeGeometry.push({r,arrow,route});
      routes.append(route);
    }
    g.append(marks,routes,labels,badges,probes);
    const verbs={flow:'to',linked:'linked to',inside:'inside',above:'above',separate:'separate from'};
    const alternative=make('div',null,'vax2-scene-alternative'), visibleRelations=make('div',null,'vax2-scene-relations');
    const words=make('div'), details=disclose('Read the parts and relationships',words);
    // A legacy projection can lack ends. Only a sole instance can be inferred;
    // never guess which repeated object an old route meant.
    const endpoint=(r,side)=>r.ends?.[side] ?? (groups.get(r[side])?.length===1 ? groups.get(r[side])[0] : null);
    const endpoints=(r,fn)=>[fn(endpoint(r,'from'),r.from),fn(endpoint(r,'to'),r.to)];
    function labelsFor(mode,keyed) {
      const keys=new Map(keyed.map(({o,code})=>[o.id,code]));
      return id=>{
        const i=objects.get(id);
        return {object:id,instance:i?.index??null,count:i?.group.length??null,key:keys.get(id)??null,
          status:!i?'unknown':!i.o.labelAt?'unlabelled':mode==='text'||mode==='unmeasured'?'text':keys.has(id)?'keyed':'labelled'};
      };
    }
    function renderWords(mode,keyed,distinguish) {
      const textOnly=mode==='text', labelFor=labelsFor(mode,keyed), list=make('ul'), rels=make('ul');
      function copy(id,entity) {
        const i=objects.get(id), label=labelFor(id), name=i?.o.entity.label ?? objects.get(groups.get(entity)?.[0])?.o.entity.label;
        return [isolate(name),...(i ? [ordinal(i)] : []),...(label.key ? [' [',isolate(label.key),']'] :
          i && (distinguish.has(id)||!i.o.labelAt) ? [` (object ${i.position}: `,isolate(id),')'] : []),
          ...(!i?[' — authored endpoint unresolved']:!i.o.labelAt?[' — unlabelled; not locatable from the labels']:[])];
      }
      const relationshipRow=r=>{
        const [from,to]=endpoints(r,copy);
        return tag(add(make('li'),add(make('strong'),...from,` ${verbs[r.kind]} `,...to),' — ',isolate(r.text)),'relation',r.id);
      };
      for (const {o} of objects.values()) list.append(tag(tag(add(make('li'),add(make('strong'),...copy(o.id,o.entity.id)),
        ' — ',isolate(o.entity.description)),'entity',o.entity.id),'object',o.id));
      for (const r of view.relations) rels.append(relationshipRow(r));
      words.replaceChildren(make('h4','Parts'),list,...(rels.childElementCount?[make('h4','Relationships'),rels]:[]));
      alternative.replaceChildren(...(textOnly?[...words.children].map(n=>n.cloneNode(true)):[]));
      const special=view.relations.filter(r=>endpoints(r,id=>!id||distinguish.has(id)||!objects.get(id)?.o.labelAt||labelFor(id).key).some(Boolean));
      const hasVisibleRelations=!textOnly&&special.length>0;
      visibleRelations.hidden=!hasVisibleRelations;
      visibleRelations.replaceChildren(...(!hasVisibleRelations?[]:[make('h4','Relationship endpoints'),add(make('ul'),...special.map(relationshipRow))]));
      const {entities,relations}=focus();
      for (const node of [words,alternative,visibleRelations]) markFocus(node,entities,relations);
      for (const {o,n} of markGeometry) {
        const label=labelFor(o.id);
        parts.set(n,[`object:${o.id}`,`${label.key ? label.key+' — ' : ''}${o.entity.label}${ordinal(objects.get(o.id))}`]);
      }
      for (const {r,route} of routeGeometry) {
        const [from,to]=endpoints(r,(id,entity)=>copy(id,entity).map(x=>typeof x==='string'?x:x.textContent).join(''));
        parts.set(route,[`relation:${r.id}`,`${from} ${verbs[r.kind]} ${to}`]);
      }
    }
    const [w,h]=view.size;
    const minWidth=width=>Math.ceil(width*12/14); // Keep 14-unit labels at least 12 CSS px.
    let viewport=g.getAttribute('viewBox'), camera, observation, signature, drawingVisible=false;
    const spatial=[...markGeometry.map(({n})=>[n,'stroke']),
      ...routeGeometry.flatMap(({route})=>[...route.children].map(n=>[n,n.matches('polygon')?'fill':'stroke']))];
    const sampleStyle=()=>styleSignature([...entries.flatMap(({label,glyph,frame})=>[label,glyph,frame]),
      ...spatial.map(([n])=>n), ...[key,unresolved,visibleRelations,alternative].flatMap(textSurfaces),g],spatial);
    const railView=rail('Spatial or process view',g,minWidth(w),parts,layout,{
      probes:entries.flatMap(({plain,bold,glyph})=>[plain,bold,glyph]),fallback,sampleStyle
    });
    const unlabelledFindings=unlabelled.map(({o})=>({kind:'object/unlabelled',object:o.id,
      repair:'Add a usable labelAt to this exact object, or remove the entity binding if it is decorative.'}));
    const report=(measured,mode,findings=[],keyed=[])=>{
      const lookup=labelsFor(mode,keyed);
      return {view:view.id,measured,mode,findings,association:{verified:false},keyed:keyed.map(({o,code})=>({object:o.id,entity:o.entity.id,key:code})),identity:{
        unlabelled:unlabelled.map(({o})=>o.id), repeated:[...groups].filter(([,ids])=>ids.length>1).map(([entity,objects])=>({entity,objects})),
        relationships:view.relations.map(r=>{const [from,to]=endpoints(r,lookup);return {id:r.id,from,to};})}};
    };
    const unavailableStyle={kind:'association/verification-unavailable',repair:hostRepair};
    railView.inspect=()=> drawingVisible&&railView.active() ? structuredClone(observation) : report(false,'unmeasured',[{kind:'not-visible',repair:hostRepair}]);
    const nameWarning=make('p',null,'vax2-scene-name-warning');
    function present(mode,findings=[],keyed=[],distinguish=affected) {
      const textOnly=mode==='text';
      findings=[...findings,...unlabelledFindings];
      observation=report(!findings.some(f=>f.kind==='not-visible'||f.kind.endsWith('unavailable')),mode,findings,keyed);
      const next=JSON.stringify(observation);
      if (next===signature) return;
      signature=next;
      const keyedSet=new Set(keyed), blank=new Set(findings.filter(f=>f.kind==='name/blank').map(f=>f.object));
      for (const entry of entries) {
        const {label,badge,row,part}=entry, on=keyedSet.has(entry);
        label.toggleAttribute('data-scene-inactive',on||textOnly);
        badge.toggleAttribute('data-scene-inactive',!on);
        row.hidden=!on;
        if (blank.has(entry.o.id)) entry.strong.append(entry.blank);
        else entry.blank.remove();
        parts.delete(label);parts.delete(badge);
        if (!textOnly) parts.set(on ? badge : label,on?[part[0],`${entry.code} — ${part[1]}`]:part);
      }
      key.hidden=!keyed.length;
      renderWords(mode,keyed,distinguish);
      fallback.hidden=alternative.hidden=!textOnly;
      g.parentElement.toggleAttribute('data-scene-fallback',textOnly);
      const ambiguous=findings.some(f=>['name/blank','name/paint-collision','name/similar'].includes(f.kind));
      nameWarning.hidden=!ambiguous;
      nameWarning.textContent=ambiguous ? 'Object identifiers distinguish drawing instances, not what the names mean. Missing or indistinguishable names may need author clarification.' : '';
      review(mode,findings);
    }
    function review(mode,findings) {
      note.hidden=!preview || !findings.length;
      if (!note.hidden) {
        const clues=findings.slice(0,4).map(({kind,object,with:other})=>[kind,object,other].filter(Boolean).join(' / '));
        const more=findings.length>4 ? ` (+${findings.length-4}; see layout inspection)` : '';
        const repairs=[...new Set(findings.map(f=>f.repair).filter(Boolean))].join(' ');
        const summary=mode==='text' ? `Drawing not verified (${clues.join('; ')}${more}). Check in a visible browser with SVG text measurement. For placement conflicts, revise the named objects’ labelAt anchors with room around parts and arrows, then review the actual drawing.` :
          repairs ? `Review these scene findings (${clues.join('; ')}${more}).` :
            `Review these possible crossings in the drawing (${clues.join('; ')}${more}). Intentional overlaps may be fine; check which part each label names and whether the route is still readable.`;
        note.textContent=`${summary}${repairs?' '+repairs:''}`;
      }
    }
    // Read the actual attached labels, not copies missing host selectors. Restore
    // both focus and visibility before yielding so only the decided mode paints.
    function measureNames() {
      const saved=entries.map(({label,badge})=>[label.hasAttribute('data-focused'),label.hasAttribute('data-scene-inactive'),badge.hasAttribute('data-scene-inactive'),badge.hasAttribute('data-focused')]);
      g.setAttribute('data-scene-measuring','');
      const boxes=[], badgeBoxes=[], unsafe=new Set();
      try {
        for (const {label,badge} of entries) {
          label.removeAttribute('data-scene-inactive');badge.removeAttribute('data-scene-inactive');
        }
        const passes=[false,true].map(focused=>{
          for (const {label} of entries) label.toggleAttribute('data-focused',focused);
          const visible=paintWitness();
          return entries.map(({label},i)=>{
            const type=labelType(label), b=boxOf(label), stroke=parseFloat(getComputedStyle(label).strokeWidth);
            if (!visible(label)) unsafe.add(entries[i]);
            const pad=Math.max(2,stroke/2,type.size*.22);
            if (![...b,pad].every(Number.isFinite)) throw new Error('Invalid label bounds');
            boxes[i]=boxes[i] ? {name:union(boxes[i].name,b),pad:Math.max(boxes[i].pad,pad)} : {name:b,pad};
            return {type,advance:label.getComputedTextLength()};
          });
        });
        const glyphs=[false,true].map(focused=>{
          for (const {badge} of entries) badge.toggleAttribute('data-focused',focused);
          return entries.map(({glyph},i)=>{
            const b=boxOf(glyph);
            badgeBoxes[i]=badgeBoxes[i] ? union(badgeBoxes[i],b) : b;
            return {type:labelType(glyph),advance:glyph.getComputedTextLength()};
          });
        });
        return {boxes,passes,glyphs,badgeBoxes,unsafe};
      } finally {
        entries.forEach(({label,badge},i)=>{
          const [focus,inactive,badgeInactive,badgeFocus]=saved[i];
          label.toggleAttribute('data-focused',focus);label.toggleAttribute('data-scene-inactive',inactive);
          badge.toggleAttribute('data-scene-inactive',badgeInactive);badge.toggleAttribute('data-focused',badgeFocus);
        });
        g.removeAttribute('data-scene-measuring');
      }
    }
    const inkCache=new Map();
    function ink(passes,names,differentNamesOnly=false) {
      const signature=JSON.stringify([passes,names]);
      const cacheKey=differentNamesOnly?'names':'keys', cached=inkCache.get(cacheKey);
      if (cached?.signature===signature) return cached.result;
      const result=compareLabelInk(passes,names,differentNamesOnly,differentNamesOnly?2**21:2**22);
      inkCache.set(cacheKey,{signature,result});return result;
    }
    function layout(_available,_entities,remeasure,viewportChanged,reveal,fontChanged) {
      if (!remeasure&&!viewportChanged&&!reveal&&observation) return;
      try {
        drawingVisible=!!g.parentElement.clientWidth && getComputedStyle(g.parentElement).visibility==='visible';
      } catch { drawingVisible=true; } // The individual evidence reads fail closed below.
      if (!drawingVisible) { present('text',[{kind:'not-visible',repair:hostRepair}]);return; }
      if (fontChanged) inkCache.clear();
      chooseLayout();
      let overBudget=false;
      const check=()=>{
        const visible=paintWitness();
        const textOnly=observation.mode==='text';
        const selected=new Set(observation.keyed.map(k=>k.object));
        const html=textOnly?[fallback,...textSurfaces(alternative)]:[
          ...entries.filter(e=>selected.has(e.o.id)).flatMap(e=>textSurfaces(e.row)),
          ...[unresolved,visibleRelations].flatMap(textSurfaces)];
        if (!html.every(n=>visible(n))) return false;
        if (!textOnly&&(!spatial.every(([n,mark])=>visible(n,{mark}))||!entries.every(({o,label,frame,glyph})=>
          selected.has(o.id) ? visible(glyph,{frame}) : visible(label)))) return false;
        try { return !html.length||textHasInk(html,fontChanged); }
        catch (error) {
          overBudget=error instanceof InkBudgetError;
          return false;
        }
      };
      const supported=()=>{try { return check(); } catch { return false; }};
      if (!supported()) {
        if (overBudget) {
          // Keep the existing association available for human review when the
          // text pass exhausts its budget. Switching modes isn't proof either.
          observation.measured=false;
          observation.findings=[unavailableStyle,...observation.findings];
          review(observation.mode,observation.findings);
        } else {
          const findings=observation.findings.filter(f=>f.kind!=='object/unlabelled');
          present('text',[unavailableStyle,...findings],[],new Set(objects.keys()));
          if (supported()&&!findings.some(f=>/name\/|unavailable/.test(f.kind))) observation.association.verified=true;
        }
      } else {
        observation.association.verified=observation.measured && !observation.findings.some(f=>f.kind.startsWith('name/')||f.kind==='object/unlabelled');
      }
    }
    function chooseLayout() {
      if (!entries.length) { present('direct');return; }
      if (typeof ResizeObserver!=='function') { present('text',[{kind:'measurement-unavailable'}]);return; }
      const distinguish=new Set(affected), identityFindings=similar.map(group=>({kind:'name/similar',object:group[0].o.id,objects:group.map(({o})=>o.id),repair:nameRepair}));
      let paint;
      const unverified=()=>{
        inkCache.clear();
        present('text',[{kind:'name/verification-unavailable',repair:'Check the label paint in a supported reader browser and font; verify host styles leave names and keys visible.'},...identityFindings],[],new Set(objects.keys()));
      };
      try {
        paint=measureNames();
        // Ignore byte-equal copies of the same string here: repeats and matching
        // name strings were already grouped; this pass finds new painted collisions.
        const inkResult=ink(paint.passes,entries.map(({o})=>o.entity.label),true);
        for (const i of inkResult.blanks) {
          const object=entries[i-1].o.id;
          distinguish.add(object);identityFindings.push({kind:'name/blank',object,repair:nameRepair});
        }
        for (const [i,j] of inkResult.pairs) {
          const object=entries[i-1].o.id, other=entries[j-1].o.id;
          distinguish.add(object);distinguish.add(other);identityFindings.push({kind:'name/paint-collision',object,with:other,repair:nameRepair});
        }
      } catch { unverified();return; }
      try {
        for (const [i,e] of entries.entries()) {
          const {frame}=e, {name,pad}=paint.boxes[i], b=paint.badgeBoxes[i];
          if (!b.every(Number.isFinite) || b[2]<=b[0] || b[3]<=b[1]) {
            present('text',[{kind:'measurement-unavailable',object:e.o.id},...identityFindings],[],distinguish); return;
          }
          e.nameBox=name; e.clearance=grow(name,pad);
          const [l,t,r,B]=grow(b,4);
          for (const [k,v] of Object.entries({x:l,y:t,width:r-l,height:B-t})) if (+frame.getAttribute(k)!==v) frame.setAttribute(k,v);
          e.badgeBox=grow([l,t,r,B],2); // includes the focused outline
        }
        // Close the set over name/name and then badge/name intersections. A key
        // never moves; if the resulting keys cannot coexist, show text instead.
        const keyed=new Set(entries.filter(e=>distinguish.has(e.o.id)||paint.unsafe.has(e)));
        if (paint.unsafe.size) identityFindings.push({kind:'association/host-style',repair:hostRepair});
        entries.forEach((e,i)=>{for(let j=i+1;j<entries.length;j++) if(hits(e.clearance,entries[j].clearance)) { keyed.add(e);keyed.add(entries[j]); }});
        for (const e of keyed) for (const other of entries) if (!keyed.has(other) && hits(e.badgeBox,other.clearance)) keyed.add(other);
        const findings=[];
        const conflict=(kind,e,other)=>present('text',[{kind,object:e.o.id,with:other},...identityFindings],[],distinguish);
        for (const [i,e] of entries.entries()) {
          const {o}=e, isKey=keyed.has(e), b=isKey ? e.badgeBox : e.clearance;
          if (isKey) for(let j=i+1;j<entries.length;j++) if(keyed.has(entries[j])&&hits(b,entries[j].badgeBox)) return conflict('key/key',e,entries[j].o.id);
          // Check the topmost entity fill at the anchor, not a transformed bounding box.
          // Parent parts are allowed; an arbitrary foreign part underneath is ambiguous.
          const top=markGeometry.findLast(({o:mark,n,closed})=>{
            if (!closed) return false;
            const [a,b,c,d,x,y]=mark.matrix, [X,Y]=o.labelAt, det=a*d-b*c;
            return n.isPointInFill(new DOMPoint((d*(X-x)-c*(Y-y))/det,(-b*(X-x)+a*(Y-y))/det));
          });
          const foreign=id=>id!==o.id && !o.ancestors?.includes(id);
          if (top && foreign(top.o.id)) return conflict('anchor/foreign part',e,top.o.id);
          for (const {r,arrow} of routeGeometry) {
            const arrowHit=arrow&&pathHits(b,arrow,true), routeHit=pathHits(grow(b,3),r.points,false);
            if (isKey && (arrowHit || routeHit)) return conflict(arrowHit?'key/arrowhead':'key/route',e,r.id);
            if (arrowHit || routeHit) findings.push({kind:arrowHit?'name/arrowhead':'name/route',object:o.id,with:r.id});
          }
          for (const m of markGeometry) if (foreign(m.o.id) && pathHits(b,m.outline,m.closed)) {
            // Ellipse outlines here are conservative bounds, not a pixel intersection.
            if (isKey) return conflict('key/possible foreign part',e,m.o.id);
            findings.push({kind:'name/possible foreign part',object:o.id,with:m.o.id});
          }
        }
        // Hold both name weights in the camera calculation even when only a key
        // is painted. Geometry and the key decision do not depend on the stage.
        let clearance=[0,0,w,h], margins=clearance;
        for (const e of entries) {
          clearance=union(clearance,grow(e.clearance,2));
          margins=union(margins,grow(e.nameBox,8));
          if (keyed.has(e)) clearance=union(clearance,grow(e.badgeBox,2));
        }
        const nextEdges=union(clearance,margins).map((v,i)=>i<2 ? Math.floor(v) : Math.ceil(v));
        // Rescaling SVG can change getBBox() by a fraction of a unit. Do not
        // chase one-unit rounding at the margins when the painted area still fits.
        if (!camera || !camera.every((v,i)=>Math.abs(v-nextEdges[i])<=1 && (i<2?v<=clearance[i]:v>=clearance[i]))) {
          camera=nextEdges;
          const [l,t,r,b]=camera, width=r-l,height=b-t,next=`${l} ${t} ${width} ${height}`;
          if (next!==viewport) {
            viewport=next;g.setAttribute('viewBox',next);g.setAttribute('width',width);g.setAttribute('height',height);
            g.style.setProperty('--vax2-drawing',`${minWidth(width)}px`);
          }
        }
        const special=entries.filter(e=>keyed.has(e));
        if (special.length) {
          try {
            const indices=entries.flatMap((e,i)=>keyed.has(e)?[i]:[]);
            const glyphInk=ink(paint.glyphs.map(pass=>indices.map(i=>pass[i])),special.map(({code})=>code));
            if (glyphInk.blanks.length||glyphInk.pairs.length) return unverified();
          } catch { return unverified(); }
        }
        present(keyed.size?'keyed':'direct',[...findings,...identityFindings],special,distinguish);
      } catch {
        // Some engines/hosts expose an SVG node without usable metrics or hit tests.
        present('text',[{kind:'measurement-unavailable'},...identityFindings],[],distinguish);
      }
    }
    return [...register(railView),unresolved,key,nameWarning,visibleRelations,alternative,note,details];
  }
  // Ink evidence is local, ephemeral and separate from the SVG fit test. Compare
  // exact glyph pixels at a common baseline; don't count the halo or focus
  // underline as part of the name. Capture typography from the attached nodes,
  // not theme defaults. Similar strings/boxes are not paint findings.
  function labelType(node,direction,tabular=false) {
    const s=getComputedStyle(node), size=parseFloat(s.fontSize);
    if (!Number.isFinite(size) || size<=0 ||
        s.fontFeatureSettings!=='normal' || s.fontVariationSettings!=='normal' ||
        s.textTransform!=='none' || s.writingMode!=='horizontal-tb' || s.fontVariantLigatures!=='normal' ||
        s.fontVariantCaps!=='normal' || s.fontVariantNumeric!=='normal'&&!(tabular&&s.fontVariantNumeric==='tabular-nums') || s.fontSizeAdjust!=='none' || s.fontStretch!=='100%') throw new Error('Unsupported label typography');
    let lang='';
    for (let n=node;n&&!lang;n=parentOf(n)) lang=n.getAttribute('lang')||'';
    return {font:`${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`,size,direction:direction??s.direction,lang,
      letterSpacing:s.letterSpacing==='normal'?'0px':s.letterSpacing,wordSpacing:s.wordSpacing==='normal'?'0px':s.wordSpacing,
      fontKerning:s.fontKerning,textRendering:({geometricprecision:'geometricPrecision',optimizelegibility:'optimizeLegibility',optimizespeed:'optimizeSpeed'})[s.textRendering]??s.textRendering};
  }
  class InkBudgetError extends Error {}
  function compareLabelInk(passes,names,differentNamesOnly=false,pixelsLeft=2**21) {
    const canvas=make('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
    if (!ctx) throw new Error('No paint context');
    // Budget readback, not rows. Large/custom glyphs or fonts that cannot be
    // verified within this budget still get a complete, untruncated key.
    const qualified=new Set(), cache=new Map(), blanks=new Set(), pairs=new Map();
    const equal=(a,b)=>a.length===b.length&&a.every((byte,i)=>byte===b[i]);
    const apply=({font,direction,lang,letterSpacing,wordSpacing,fontKerning,textRendering})=>{
      ctx.font='1px monospace'; ctx.font=font;
      if (ctx.font==='1px monospace' && font!=='normal 400 1px monospace') throw new Error('Font not applied');
      ctx.direction=direction;ctx.textAlign='left';ctx.textBaseline='alphabetic';
      for (const [k,value,fallback] of [['lang',lang,''],['letterSpacing',letterSpacing,'0px'],['wordSpacing',wordSpacing,'0px'],['fontKerning',fontKerning,'auto'],['textRendering',textRendering,'auto']]) {
        if (k in ctx) ctx[k]=value || 'inherit';
        else if (k!=='lang' && value!==fallback) throw new Error('Incomplete canvas typography');
      }
    };
    function paint(name,type) {
      apply(type);
      const m=ctx.measureText(name);
      const {width,actualBoundingBoxLeft:l,actualBoundingBoxRight:r,actualBoundingBoxAscent:t,actualBoundingBoxDescent:b}=m;
      if (![width,l,r,t,b].every(Number.isFinite)) throw new Error('No ink bounds');
      const left=Math.floor(Math.min(0,-l))-2, right=Math.ceil(Math.max(width,r,1))+2;
      const top=Math.floor(Math.min(-type.size,-t))-2, bottom=Math.ceil(Math.max(1,type.size/2,b))+2;
      const w=right-left,h=bottom-top;
      if (w>4096 || h>1024 || (pixelsLeft-=2*w*h)<0) throw new InkBudgetError('Paint budget exceeded');
      if (canvas.width<w || canvas.height<h) {
        canvas.width=Math.max(w,canvas.width);canvas.height=Math.max(h,canvas.height);apply(type);
      }
      const read=()=>{
        ctx.clearRect(0,0,w,h);
        ctx.fillText(name,-left,-top);
        const d=ctx.getImageData(0,0,w,h).data;
        if (d.length!==w*h*4) throw new Error('Incomplete readback');
        return d;
      };
      const first=read(), second=read();
      if (!equal(first,second)) throw new Error('Unstable readback');
      let x0=w,x1=0,y0=h,y1=0;
      for (let i=3;i<first.length;i+=4) if (first[i]) {
        const x=(i>>2)%w,y=Math.floor((i>>2)/w);
        x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
      }
      const ink=x1>0;
      // Catch clipped paint, fabricated transparent glyphs and readback with
      // noise outside the measured ink. Allow a pixel for antialias rounding.
      if (ink ? x0===0||y0===0||x1===w||y1===h||x0+left<-l-1||x1+left>r+1||y0+top<-t-1||y1+top>b+1 : r+l>0&&t+b>0) throw new Error('Readback disagrees with ink bounds');
      const bytes=new Uint8Array(ink?(x1-x0)*(y1-y0)*4:0);
      let hash=2166136261;
      for (let y=y0,k=0;y<y1;y++) {
        const row=first.subarray((y*w+x0)*4,(y*w+x1)*4);bytes.set(row,k);k+=row.length;
        for (const v of row) hash=Math.imul(hash^v,16777619);
      }
      // Keep paint placement relative to the common baseline, not the canvas pad.
      return {key:`${x0+left}/${y0+top}/${x1-x0}/${y1-y0}/${hash}`,bytes,width};
    }
    for (const pass of passes) {
      const seen=new Map();
      pass.forEach(({type,advance},i)=>{
        const id=JSON.stringify(type);
        if (!qualified.has(id)) {
          const a=paint('A',type), b=paint('B',type), empty=paint('',type);
          if (!a.bytes.length || !b.bytes.length || empty.bytes.length || a.key===b.key&&equal(a.bytes,b.bytes)) throw new Error('Paint controls failed');
          qualified.add(id);
        }
        const cacheKey=JSON.stringify([id,names[i]]);
        if (!cache.has(cacheKey)) cache.set(cacheKey,paint(names[i],type));
        const p=cache.get(cacheKey);
        // Canvas has no SVG plaintext bidi mode. Use the DOM's resolved base
        // direction and cross-check shaping against the attached SVG advance.
        // CSS/user-unit and per-glyph rounding can differ by fractions of a px.
        if (advance!==undefined && (!Number.isFinite(advance) || Math.abs(advance-p.width)>1)) throw new Error('SVG and canvas advances disagree');
        if (!p.bytes.length) { blanks.add(i+1);return; }
        const bucket=seen.get(p.key)??[];
        for (const [j,q] of bucket) if ((!differentNamesOnly||names[j-1]!==names[i]) && equal(p.bytes,q.bytes)) pairs.set(`${j}:${i+1}`,[j,i+1]);
        if (!differentNamesOnly || !bucket.some(([j,q])=>names[j-1]===names[i]&&equal(p.bytes,q.bytes))) bucket.push([i+1,p]);
        seen.set(p.key,bucket);
      });
    }
    return {blanks:[...blanks].sort((a,b)=>a-b),pairs:[...pairs.values()].sort(([a,b],[c,d])=>a-c||b-d)};
  }
  function chart(v,register,preview) {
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
    const keyNames=[], keyRows=[], blankNotes=[], ordinals=rows.map((_,i)=>i+1);
    const keyIntro=bars ? make('p') : null, key=bars ? barKey() : null;
    const review=bars ? make('div',null,'vax2-chart-note') : null;
    if (review) {review.hidden=true;review.setAttribute('role','status');}
    let observation, paintResult, typography, reported;
    const badges=[], ticks=[], dormant=svg('defs'), textHasInk=textInk(), keyHasInk=textInk(), tableHasInk=textInk();
    const unavailable={kind:'verification-unavailable',bars:ordinals,
      message:'Unable to verify the chart association in the current host styles or browser.',repair:hostRepair};
    function barKey() {
      const heading='Bar categories and values', list=make('ol');
      list.setAttribute('role','list');
      for (const [i,r] of rows.entries()) {
        const badge=make('span',i+1,'vax2-bar-badge'); badge.setAttribute('aria-hidden','true');
        const missing=make('em',' Name has no visible ink in at least one chart or key style.','vax2-name-note');missing.hidden=true;blankNotes.push(missing);
        const name=isolate(names[i]);keyNames.push(name);
        const copy=add(make('span',null,'vax2-bar-copy'),name,missing);
        const amount=make('span',String(r.y),'vax2-bar-amount');
        if (unit(v.y.unit)) amount.append(' ',isolate(v.y.unit));
        const value=add(make('span','Value: ','vax2-bar-value'),amount);
        const row=tag(add(make('li'),make('span',`Bar ${i+1}: `,'vax2-sr-only'),badge,add(make('span',null,'vax2-bar-entry'),copy,value)),'entity',r.entity);
        row.dataset.bar=i+1; list.append(row);keyRows.push(row);
      }
      const section=add(make('section',null,'vax2-bar-key'),make('h4',heading),keyIntro,list);
      section.setAttribute('aria-label',heading); section.dir='ltr'; section.tabIndex=0;
      return section;
    }
    const y=value=>B-(B-T)*(value-min)/(max-min);
    function present(useNames,measured,findings,verified=false) {
      observation={view:v.id,measured,mode:useNames?'direct':'keyed',findings,association:{verified},
        keyed:useNames?[]:ordinals.map(bar=>({bar,key:String(bar)}))};
      const signature=JSON.stringify(observation);
      if (signature===reported) return;
      reported=signature;
      const blanks=new Set(findings.filter(f=>f.kind==='blank').map(f=>f.bars[0]));
      blankNotes.forEach((n,i)=>{ n.hidden=!blanks.has(i+1); });
      const ambiguous=findings.some(f=>f.kind!=='verification-unavailable');
      review.hidden=!ambiguous&&(!preview||!findings.length);
      review.replaceChildren();
      if (ambiguous) review.append(make('p','Numbers identify bars and values, not what the categories mean. The author needs to clarify missing or indistinguishable names.'));
      if (preview) for (const f of findings) review.append(make('p',`${f.message} ${f.repair}`));
    }
    const spatial=()=>marks.map(m=>{
      const n=m.firstElementChild;
      return [n,n.matches('line')?'stroke':'fill'];
    });
    function checkLabels(slot,fontChanged,focus) {
      let measured=false,fits=false,namesVisible=true,findings=[];
      const repair='Use distinct, visible category names, then preview the chart again in the reader’s font.';
      try {
        const gBox=g.getBoundingClientRect();
        if (!gBox.width || !gBox.height || !(g.parentElement.checkVisibility?.({visibilityProperty:true,opacityProperty:true,contentVisibilityAuto:true}) ?? true)) throw new Error('Chart not visible');
        const passes=[];
        fits=true;
        for (const focused of [false,true]) {
          [...marks,...keyRows].forEach(m=>m.toggleAttribute('data-focused',focused));
          const visible=paintWitness();
          const keyPass=keyNames.map(label=>({type:labelType(label)}));
          passes.push(labels.map((label,i)=>{
            // dir=auto on the isolated key name resolves the original paragraph
            // direction without rewriting or stripping any bidi controls.
            const type=labelType(label,keyPass[i].type.direction);
            namesVisible=visible(label)&&namesVisible;
            const {x,y,width,height}=label.getBBox(), center=+label.getAttribute('x');
            fits &&= type.size>=12 && width>0 && x>=center-slot/2+3 && x+width<=center+slot/2-3 && y>=B+4 && y+height<=h-3;
            return {type,advance:label.getComputedTextLength()};
          }),keyPass);
        }
        const next=JSON.stringify(passes);
        if (fontChanged || !paintResult || next!==typography) {
          paintResult=compareLabelInk(passes,names); typography=next;
        }
        findings=paintResult.blanks.map(bar=>({kind:'blank',bars:[bar],message:`Bar ${bar}: the category name has no visible ink in at least one chart or key style in this browser.`,repair}));
        findings.push(...paintResult.pairs.map(bars=>({kind:'collision',bars,message:`Bars ${bars.join(' and ')}: the category names paint identically in at least one chart or key style in this browser.`,repair})));
        measured=true;
      } catch {
        paintResult=null;
        findings=[unavailable];
      } finally {
        marks.forEach((m,i)=>m.toggleAttribute('data-focused',focus[i]));
        keyRows.forEach((m,i)=>m.toggleAttribute('data-focused',focus[i]));
      }
      const useNames=measured&&fits&&!similar&&!findings.length&&namesVisible;
      g.dataset.categoryMode=useNames?'names':'key';
      keyIntro.textContent=useNames ? 'Match each name beneath a bar to the same category below. List numbers show the bars’ left-to-right order.' :
        'Match each numbered badge to its category and value below. Bars are numbered left to right.';
      if (!useNames) labels.forEach((label,i)=>{
        label.replaceWith(badges[i]);parts.set(marks[i],[`sample:${i}`,`Bar ${i+1}`]);
      });
      let visible=false;
      try {
        const hasPaint=paintWitness();
        // A qualified blank already has its ordinal finding. Its zero-width
        // box is not a second, unavailable measurement.
        const blankNames=new Set(findings.filter(f=>f.kind==='blank').map(f=>keyNames[f.bars[0]-1]));
        const html=[...ticks,...textSurfaces(axes),...textSurfaces(key)].filter(n=>!blankNames.has(n));
        const badgeText=badges.map(b=>b.lastElementChild);
        visible=html.every(n=>hasPaint(n)) &&
          spatial().every(([n,mark])=>hasPaint(n,{mark})) &&
          (useNames?labels.every(n=>hasPaint(n)):badges.every(b=>hasPaint(b.lastElementChild,{frame:b.firstElementChild}))) &&
          (!findings.length ? textHasInk(html,fontChanged) && (useNames||keyHasInk(badgeText,fontChanged,true)) : true);
      } catch { /* Unavailable evidence is not an author-name defect. */ }
      if (!visible&&!findings.includes(unavailable)) findings.push(unavailable);
      if (!visible&&measured&&!findings.some(f=>f.kind==='blank'||f.kind==='collision')) {
        offerExactValues();
        if (offered&&exactValues.open) keyIntro.textContent='Read the exact values table below. The drawing or key may be difficult to match in this view.';
      }
      const verified=measured&&visible&&!similar&&!findings.length;
      // Keep unresolved candidates non-rendering and attached for local font
      // diagnosis. They are not a second channel in the drawing or the AX tree.
      if (!useNames&&!verified) dormant.append(...labels);
      present(useNames,measured&&visible,findings,verified);
    }
    let drawn=0,previousAvailable;
    function layout(available,entities,styleChanged,viewportChanged,reveal,fontChanged) {
      if (!available&&!bars) return;
      const w=Math.max(available,floor), R=w-24, width=R-L, slot=width/rows.length;
      const focused=rows.map(r=>entities.has(r.entity));
      if (drawn!==w || bars && available!==previousAvailable) {
        drawn=w;previousAvailable=available;
        g.setAttribute('viewBox',`0 0 ${w} ${h}`);g.setAttribute('width',w);
        const grid=svg('g'), x=(r,i)=>L+width*(bars?(i+.5)/rows.length:(r.x-rows[0].x)/(rows.at(-1).x-rows[0].x));
        ticks.length=0;
        for (const val of tickSet) {
          const tick=svg('text',{x:L-8,y:y(val),class:'vax2-tick','text-anchor':'end','dominant-baseline':'middle'},String(val));
          ticks.push(tick);
          grid.append(svg('line',{x1:L,y1:y(val),x2:R,y2:y(val),class:val===0?'vax2-base':'vax2-grid'}),tick);
        }
        grid.append(svg('path',{d:`M ${L} ${T} V ${B} H ${R}`,fill:'none',class:'vax2-base'}));
        dormant.replaceChildren();g.replaceChildren(grid,dormant);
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
          if (bars) {
            mark.dataset.bar=i+1;
            badges[i]=add(svg('g',{class:'vax2-bar-badge'}),svg('rect',{x:X-10,y:B+8,width:20,height:20,rx:4}),
              svg('text',{x:X,y:B+18,'text-anchor':'middle','dominant-baseline':'central'},i+1));
          }
          mark.append(labels[i]);marks[i]=mark;g.append(mark);parts.set(mark,[`sample:${i}`,names[i]]);
        });
        previousAvailable=available;
      }
      if (bars && (!observation||styleChanged||fontChanged||viewportChanged||reveal)) {
        badges.forEach((b,i)=>{ if(b.isConnected) b.replaceWith(labels[i]); parts.set(marks[i],[`sample:${i}`,names[i]]); });
        g.dataset.categoryMode='names';
        checkLabels(slot,fontChanged,focused);
      }
      marks.forEach((m,i)=>m.toggleAttribute('data-focused',focused[i]));
      keyRows.forEach((m,i)=>m.toggleAttribute('data-focused',focused[i]));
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
    const exactValues=disclose('Read the exact values',tbl);
    let offered=false;
    function offerExactValues() {
      if (offered||exactValues.open) return;
      exactValues.open=true;
      try {
        // Do not assert that the same host makes an alternative readable.
        const hasPaint=paintWitness();
        const text=textSurfaces(exactValues);
        if (text.every(n=>hasPaint(n))&&tableHasInk(text,true)) { offered=true;return; }
      } catch { /* Keep the ordinary disclosure available for a later retry. */ }
      exactValues.open=false;
    }
    const sampleStyle=()=>{
      const surfaces=spatial();
      const current=[...ticks,...textSurfaces(axes),...surfaces.map(([n])=>n),...textSurfaces(key),...textSurfaces(exactValues),
        ...labels.filter(n=>n.parentElement!==dormant&&n.isConnected),...badges.flatMap(b=>b.isConnected?[...b.children]:[])];
      const selected=styleSignature(current,surfaces);
      if (!badges.some(b=>b.isConnected)) return selected;
      // Probe the alternate mode under its real selectors without displaying it.
      const prev=g.dataset.categoryMode, unresolved=dormant.hasChildNodes();
      g.dataset.categoryMode='names';
      badges.forEach((b,i)=>b.replaceWith(labels[i]));
      try { return JSON.stringify([selected,styleSignature(labels)]); }
      finally {
        labels.forEach((n,i)=>n.replaceWith(badges[i]));
        if (unresolved) dormant.append(...labels);
        g.dataset.categoryMode=prev;
      }
    };
    const railView=rail('Data chart',g,floor,parts,layout,{sampleStyle:bars?sampleStyle:null});
    if (bars) railView.inspectChart=()=>railView.active() ? structuredClone(observation) : {
      view:v.id,measured:false,mode:observation?.mode??'keyed',keyed:structuredClone(observation?.keyed??[]),findings:[structuredClone(unavailable)],association:{verified:false}};
    return [make('h4',v.title),axes,bars?make('p','Bar lengths share a zero baseline.'):null,
      ...register(railView),key,review,
      bars?null:make('p','Points use actual x positions. Lines guide the eye between supplied points.'),bars?null:note,exactValues];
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
    let focusedEntities=new Set(), focusedRelations=new Set();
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
      add(figure,...(v.type==='scene'?scene(v,register,spec.phase==='preview',()=>({entities:focusedEntities,relations:focusedRelations})):v.type==='chart'?chart(v,register,spec.phase==='preview'):photo(v,raster,writer)));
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
        focusedRelations=new Set(s.relations);
        markFocus(root,focusedEntities,focusedRelations);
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
      inspect:()=>{
        rails.forEach(r=>r.update(focusedEntities,false));
        return {phase:spec.phase,revision:spec.revision,stateKey:spec.stateKey,stage:state.stage,
        scrollViews:[...root.querySelectorAll('.vax2-rail')].map(n=>({view:n.closest('figure').dataset.view,width:n.clientWidth,contentWidth:n.hasAttribute('data-scene-fallback')?n.clientWidth:n.scrollWidth})),
        media:[...root.querySelectorAll('[data-decoding]')].map(n=>({view:n.closest('figure').dataset.view,status:n.dataset.decoding})),
        labels:rails.filter(r=>r.inspect).map(r=>r.inspect()),
        charts:rails.filter(r=>r.inspectChart).map(r=>r.inspectChart()),
        note:'Bounded browser observations only; review rendered placement, correspondence and assistive technology separately.'};
      },
      destroy(){disposed=true;stopObserving.forEach(stop=>stop());root.remove();}
    });
  }
  globalThis.VisualAidExplainerV2=Object.freeze({mount,validateState});
})();
