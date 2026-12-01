// This declaration is also the offline browser bundle: no external bindings.
export function mount(root, spec, runtime) {
  const spatial = root.querySelector('.spatial');
  const stage = spatial?.querySelector('.sp-stage');
  const svg = stage?.querySelector('.sp-static');
  if (!svg) return () => {};
  const doc = root.ownerDocument, win = doc.defaultView;
  const data = JSON.parse(spatial.querySelector('[data-sp-buffers]').content.textContent);
  const canvas = doc.createElement('canvas');
  const ns='http://www.w3.org/2000/svg', overlay=doc.createElementNS(ns,'svg');
  overlay.classList.add('sp-inspection');
  overlay.setAttribute('data-va-plot','xy'); overlay.setAttribute('data-va-projected','');
  overlay.setAttribute('aria-label',svg.querySelector('title')?.textContent??'3D plot');
  const probes=(data.probes??[]).map((p,i)=>{
    const el=doc.createElementNS(ns,'circle');
    el.dataset.vaDatum=JSON.stringify({key:i,order:i,series:0,x:0,y:0,name:p.name,hue:p.hue??'blue',rows:p.rows});
    el.setAttribute('r',p.glyph?'6.5':'4');el.setAttribute('fill','transparent');
    overlay.append(el);
    return {...p,el};
  });
  let uninspect;
  canvas.className = 'sp-canvas';
  canvas.setAttribute('aria-hidden','true');
  const labels = doc.createElement('div');
  labels.className = 'sp-labels';
  labels.setAttribute('aria-hidden', 'true');
  const media = win.matchMedia('(forced-colors: active)');
  let yaw = data.yaw, pitch = data.pitch, zoom = 1;
  let drawnYaw = yaw, drawnPitch = pitch, drawnZoom = zoom, animation = 0;
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  let selected = -1, preview = -1, state = 0, gl, program, gpu, u;
  const clean = [], shaders = [], buffers = [], pointers = new Map();
  const states = spec.states ?? [], key = spec.key ?? [];
  const parts = [...spatial.querySelectorAll('[data-sp-part]')], stateButtons = [...spatial.querySelectorAll('[data-sp-state]')];
  const stateControls = spatial.querySelector('.sp-state-buttons');
  const controls = spatial.querySelector('.sp-controls'), reset = controls.querySelector('button');
  const detail = spatial.querySelector('[data-sp-detail]');
  const stateNote = spatial.querySelector('[data-sp-state-note]');
  const passive = [...spatial.querySelectorAll('.sp-states .sp-passive')];
  const isolate = spatial.hasAttribute('data-sp-isolate');
  const liveElements = [canvas, labels, overlay, controls, ...parts, stateControls, stateNote, detail].filter(Boolean);
  let live = false;
  function show(value, preserveLayout=false) {
    if (!value && live && liveElements.some(el => el.contains(doc.activeElement))) {
      const disclosure = root.closest('.va-frame')?.querySelector('.va-alt summary');
      disclosure?.focus({preventScroll: true});
    }
    live = value;
    liveElements.forEach(el => {
      const reserve = !value && preserveLayout && el===controls;
      el.hidden = !value && !reserve;
      if (el === controls) {
        el.toggleAttribute('inert',reserve);
        el.style.visibility=reserve?'hidden':'';
      }
    });
    spatial.toggleAttribute('data-sp-frozen', !value && preserveLayout);
    [svg,...passive].forEach(el => el.toggleAttribute('hidden',value));
    if (value) refreshDetail();
  }
  function on(el, event, fn, options) {
    el.addEventListener(event, fn, options);
    clean.push(() => el.removeEventListener(event, fn, options));
  }
  function release() {
    if (!gl) return;
    buffers.forEach(b => gl.deleteBuffer(b));
    shaders.forEach(s => gl.deleteShader(s));
    if (program) gl.deleteProgram(program);
  }
  function stop() {
    clean.splice(0).reverse().forEach(fn => fn());
    win.cancelAnimationFrame(animation);
    show(false);
    release();
    uninspect?.(); canvas.remove(); labels.remove(); overlay.remove();
    parts.forEach(b => b.setAttribute('aria-pressed','false'));
    stateButtons.forEach((b,i) => b.setAttribute('aria-pressed',String(i === 0)));
    if (detail) detail.textContent = '';
    if (stateNote) stateNote.textContent = '';
  }
  const vertex = `
    attribute vec3 pos, normal;
    attribute float level;
    uniform vec3 center, right, up, eye;
    uniform vec2 scale;
    uniform float dist, near, far, pointSize;
    varying float light, height;
    void main() {
      vec3 p = pos - center;
      float z = dist - dot(p, eye);
      gl_Position = vec4(dot(p,right)*scale.x,dot(p,up)*scale.y,
        z*(far+near)/(far-near) - 2.0*far*near/(far-near),z);
      gl_PointSize = pointSize * clamp(1.0+(dist-z)/dist, .80, 1.15);
      light = max(0.0, dot(normal,vec3(-0.42,-0.56,0.71)));
      height = level;
    }`;
  const fragment = `
    precision mediump float;
    uniform vec3 base, ink, tint;
    uniform int mode, glyph;
    uniform float accent;
    varying float light, height;
    void main() {
      vec2 p = gl_PointCoord*2.0 - 1.0;
      vec2 a = abs(p);
      if (mode == 3) {
        bool keep = (glyph == 0 && max(a.x,a.y) < 0.69)
          || (glyph == 1 && a.x < 0.88 && a.y < 0.34)
          || (glyph == 2 && a.y < 0.75 && a.x + 0.58*a.y < 0.875)
          || (glyph == 3 && p.x < 0.875-1.72*a.y && p.x > -0.25-0.43*a.y)
          || (glyph == 4 && length(p) < 0.73)
          || (glyph == 5 && length(vec2(max(0.0,a.x-.25),a.y)) < .53);
        if (!keep) discard;
      }
      float t = mode == 1 ? 0.03 + 0.22*(1.0-light) + accent : 0.0;
      vec3 paint = base;
      if (mode == 2) {
        paint = mix(tint,base,min(1.0,.42+height*1.18));
        t = min(1.0,.05*(1.0-light) + max(0.0,2.0*height-1.0)*.74);
      }
      gl_FragColor = vec4(mix(paint,ink,t),1.0);
    }`;
  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  const paints = Object.fromEntries(Object.entries(data.palette).map(([k,v]) => [k,rgb(v)]));
  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: true });
    if (!gl) return () => {};
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const s = gl.createShader(type);
      shaders.push(s); gl.shaderSource(s,source); gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error('Shader unavailable');
      gl.attachShader(program,s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('Program unavailable');
    gl.useProgram(program);
    u = Object.fromEntries('center right up eye scale dist near far pointSize base ink tint mode glyph accent'.split(' ').map(k => [k,gl.getUniformLocation(program,k)]));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.clearColor(...paints['paper-2'],1);
    gl.uniform3fv(u.center,data.center);
    gl.uniform3fv(u.ink,paints['family-ink']);
    gl.uniform3fv(u.tint,paints['family-tint']);
    gpu = data.batches.map(b => {
      const buffer = gl.createBuffer(); buffers.push(buffer);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.vertices),gl.STATIC_DRAW);
      return {...b,buffer,count:b.vertices.length/(b.kind === 'mesh' ? 7 : 3)};
    });
  } catch { stop(); return () => {}; }

  const attr = ['pos','normal','level'].map(name => gl.getAttribLocation(program,name));
  const glyphs = ['square','bar','hexagon','chevron','circle','capsule'];
  const vb = data.labels.map(label => {
    const el = doc.createElement('span');
    el.className = `sp-overlay sp-${label.kind}-label`;
    el.textContent = label.text;
    let leader;
    if (label.kind === 'key' || label.kind === 'point') el.dataset.vaInspectKey=label.index;
    if (label.kind === 'key' || label.kind === 'point') {
      leader = doc.createElement('span'); leader.className = 'sp-overlay-leader';
      labels.append(leader);
    }
    if (label.kind==='tick') el.dataset.spTickAxis=label.axis;
    if(label.kind==='tick'||label.kind==='axis') el.setAttribute('data-va-axis-label','');
    labels.append(el);
    return {el,leader};
  });
  const orthogonal = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  function draw() {
    animation = 0;
    if (!live || gl.isContextLost()) return;
    const blend = (a,b) => motion.matches || Math.abs(a-b) < .001 ? b : a + .32*(b-a);
    drawnYaw = blend(drawnYaw,yaw); drawnPitch = blend(drawnPitch,pitch); drawnZoom = blend(drawnZoom,zoom);
    if (drawnYaw !== yaw || drawnPitch !== pitch || drawnZoom !== zoom) queue();
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const pixelRatio = Math.min(2, win.devicePixelRatio || 1, 3200 / Math.max(w,h));
    const pw = Math.max(1,Math.round(w*pixelRatio)), ph = Math.max(1,Math.round(h*pixelRatio));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    gl.viewport(0,0,pw,ph);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const c = Math.cos(drawnYaw), s = Math.sin(drawnYaw), p = Math.sin(drawnPitch), q = Math.cos(drawnPitch);
    const right = [-s,c,0], up = [-c*p,-s*p,q], eye = [c*q,s*q,p];
    const initial = data.radius*5, dist = initial/drawnZoom;
    const focal = data.zoom * .93 * initial;
    const sx = focal*2/data.width, sy = focal*2/data.height;
    for (const [name,values] of Object.entries({right,up,eye})) gl.uniform3fv(u[name],values);
    gl.uniform2f(u.scale,sx,sy);
    gl.uniform1f(u.dist,dist); gl.uniform1f(u.near,data.radius*.2); gl.uniform1f(u.far,data.radius*16);
    const current = states[state];
    const hover = preview >= 0 ? preview : selected;
    for (const item of gpu) {
      if (isolate && selected >= 0 && (item.route !== undefined || (item.part !== undefined && item.part !== selected))) continue;
      if (item.route !== undefined && current?.live.includes(item.route) !== item.active) continue;
      const mesh = item.kind === 'mesh';
      const mode = mesh ? item.surface ? 2 : 1 : item.kind === 'point' ? 3 : 0;
      const highlighted = current?.highlight.includes(item.part);
      gl.bindBuffer(gl.ARRAY_BUFFER,item.buffer);
      gl.enableVertexAttribArray(attr[0]);
      gl.vertexAttribPointer(attr[0],3,gl.FLOAT,false,mesh ? 28 : 12,0);
      if (mesh) {
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1,1);
        gl.enableVertexAttribArray(attr[1]); gl.enableVertexAttribArray(attr[2]);
        gl.vertexAttribPointer(attr[1],3,gl.FLOAT,false,28,12);
        gl.vertexAttribPointer(attr[2],1,gl.FLOAT,false,28,24);
      } else {
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.disableVertexAttribArray(attr[1]); gl.disableVertexAttribArray(attr[2]);
      }
      gl.uniform1i(u.mode,mode);
      gl.uniform1i(u.glyph,glyphs.indexOf(item.glyph));
      gl.uniform1f(u.pointSize,(mode === 3 && item.index === hover ? 1.55 : 1)*data.pointSize*pixelRatio);
      gl.uniform1f(u.accent,highlighted ? .30 : 0);
      gl.uniform3fv(u.base,paints[item.paint ?? (item.surface ? 'family-mark' : 'family-tint')]);
      gl.drawArrays(mesh || item.kind === 'strip' ? gl.TRIANGLES : mode === 3 ? gl.POINTS : gl.LINES,0,item.count);
    }
    function project(pos) {
      const v = pos.map((n,i) => n-data.center[i]);
      const d = dist - orthogonal(v,eye);
      return d > data.radius*.2 ? [(1+orthogonal(v,right)*sx/d)*w/2,(1-orthogonal(v,up)*sy/d)*h/2] : null;
    }
    overlay.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const samplePositions=probes.map(p=>project(p.p));
    probes.forEach(({el},i)=>{
      const a=samplePositions[i];
      el.toggleAttribute('hidden',!a||a[0]<4||a[0]>w-4||a[1]<4||a[1]>h-4);
      if (!a) return;
      el.setAttribute('cx',a[0]);el.setAttribute('cy',a[1]);el.dataset.vaAnchor=a.join(' ');
    });
    const used = [];
    const surface=probes.some(p=>!p.glyph);
    if(surface){
      // Keep axis text outside conservative projected surface extents.
      const rows=new Map();
      for (const a of samplePositions.filter(Boolean)) {
        const k=Math.floor(a[1]/16), current=rows.get(k)??[Infinity,-Infinity];
        rows.set(k,[Math.min(current[0],a[0]),Math.max(current[1],a[0])]);
      }
      for (const [k,[left,right]] of rows) used.push([left-12,k*16-10,right-left+24,32]);
    }
    if (spatial.hasAttribute('data-sp-dense')) {
      // Reserve point glyphs as well as the label boxes: a number for one
      // point must not obscure the mark of a neighbouring point.
      for (const { p, kind } of data.labels) {
        const point = (kind === 'key' || kind === 'point') && project(p);
        if (point) used.push([point[0] - 6, point[1] - 6, 12, 12]);
      }
    }
    const numbered=w<460&&spatial.hasAttribute('data-sp-direct')&&probes.length>12;
    spatial.toggleAttribute('data-sp-numbered',numbered);
    const priority = data.labels.map((l,i) => ({...l,i}));
    if (surface && w<460) for (const axis of [0,1,2]) {
      const ticks = priority.filter(l=>l.kind==='tick' && l.axis===axis);
      for (const i of [0, Math.floor(ticks.length/2), ticks.length-1]) if (ticks[i]) ticks[i].essential=true;
    }
    const score = l => l.kind === 'axis' ? 0 : l.index !== undefined && l.index === hover ? 1 : l.essential ? 2 : l.kind === 'tick' ? 3 : 4;
    priority.sort((a,b) => score(a)-score(b));
    for (const {p,text,kind,index,i,from,essential} of priority) {
      const {el,leader} = vb[i], point = project(p);
      el.hidden = true;
      if (leader) leader.hidden = true;
      if (!point || (isolate && selected >= 0 && index !== selected)) continue;
      const ordinal=numbered&&kind==='point';
      const label=ordinal?String(index+1):text, slotRecord=vb[i];
      // Measure the house face once for each display mode, so phone gutters
      // aren't wasted on character counts and orbit doesn't force reflow.
      if(slotRecord.measured!==label){
        el.textContent=label;
        el.style.visibility='hidden'; el.hidden=false;
        slotRecord.width=Math.max(16,Math.ceil(el.getBoundingClientRect().width));
        slotRecord.measured=label;
        el.hidden=true; el.style.visibility='';
      }
      const tw=slotRecord.width, [x,y]=point, th=21;
      const slots = kind === 'key' || kind === 'point' ? [[10,-th-6],[-tw-10,-th-6],[10,8],[-tw-10,8],[-tw/2,-th-11],[11,-th/2],[-tw-11,-th/2],[-tw/2,11]] :
        [[-tw/2,2],[5,-th/2],[-tw-5,-th/2],[-tw/2,-th-3]];
      if (kind === 'axis' || kind === 'tick') slots.push([8,4],[-tw-8,4],[11,-th-7],[-tw-11,-th-7]);
      if (kind === 'axis') slots.push([-tw/2,20],[-tw/2,-th-20],[14,-th/2],[-tw-14,-th/2]);
      if (kind === 'point') slots.push([14,-th-10],[-tw-14,-th-10],[20,8],[-tw-20,8],[18,-th/2],[-tw-18,-th/2],[-tw/2,22],[-tw/2,-th-21]);
      if (ordinal) for (const r of [19,27,35,43]) for (let k=0;k<16;k++) {
        const a=k*Math.PI/8;
        slots.push([r*Math.cos(a)-tw/2,r*Math.sin(a)-th/2]);
      }
      if (kind==='tick'&&from&&w<460) {
        const a=project(from);
        if (a) {
          const dx=x-a[0],dy=y-a[1],len=Math.hypot(dx,dy)||1;
          const outward = (essential ? [7,11,16,23,30,38,46] : [7,11]).map(gap=>[dx/len*(gap+tw/2)-tw/2,dy/len*(gap+th/2)-th/2]);
          if (!essential) slots.splice(0,slots.length,...outward);
          else {
            slots.unshift(...outward);
            for (const gap of [16,24,32,44,60]) for (const offset of [0,-9,9]) {
              slots.push([dx/len*(gap+tw/2)-tw/2 - dy/len*offset,dy/len*(gap+th/2)-th/2 + dx/len*offset]);
            }
          }
        }
      }
      const slot = slots.map(([dx,dy]) => [x+dx,y+dy]).find(([a,b]) => a >= 0 && a+tw <= w && b >= 0 && b+th <= h &&
        !used.some(([px,py,pw,ph]) => a < px+pw+3 && a+tw+3 > px && b < py+ph+3 && b+th+3 > py));
      if (!slot) continue;
      used.push([...slot,tw,th]);
      el.classList.toggle('sp-highlight', !!current?.highlight.includes(index) || (index !== undefined && index === hover));
      el.style.left = `${slot[0]}px`; el.style.top = `${slot[1]}px`; el.hidden = false;
      if (leader) {
        const dx = slot[0]+tw/2-x, dy = slot[1]+th/2-y;
        leader.style.left = `${x}px`; leader.style.top = `${y}px`;
        leader.style.width = `${Math.hypot(dx,dy)}px`;
        leader.style.transform = `rotate(${Math.atan2(dy,dx)}rad)`;
        leader.hidden = false;
      }
    }
    spatial.dispatchEvent(new win.Event('va-inspect-project'));
  }
  function refreshDetail() {
    if (!detail) return;
    const i = preview < 0 ? selected : preview;
    detail.hidden = !live || !key[i];
    detail.textContent = key[i]?.detail ?? '';
  }
  function refreshState() {
    const active = states[state];
    if (!active) return;
    stateButtons.forEach((b,i) => b.setAttribute('aria-pressed',String(i === state)));
    stateNote.textContent = `${active.label} · ${active.note}`;
  }
  function queue() { if (!animation) animation = win.requestAnimationFrame(draw); }
  function changeZoom(factor) { zoom = Math.max(.56,Math.min(1.75,zoom*factor)); }
  function orbit(dx,dy) {
    yaw += dx;
    pitch = Math.max(-1.45,Math.min(1.45,pitch+dy));
  }
  on(spatial,'keydown',event => {
    if (event.target!==spatial || event.altKey || event.ctrlKey || event.metaKey || (event.key.startsWith('Arrow')&&!event.shiftKey)) return;
    switch (event.key) {
      case 'ArrowLeft': orbit(-.13,0); break;
      case 'ArrowRight': orbit(.13,0); break;
      case 'ArrowUp': orbit(0,.13); break;
      case 'ArrowDown': orbit(0,-.13); break;
      case '+': case '=': changeZoom(1.13); break;
      case '-': case '−': changeZoom(1/1.13); break;
      default: return;
    }
    event.preventDefault(); event.stopImmediatePropagation(); queue();
  });
  on(canvas,'wheel',event => {
    // Keep notebook scrolling unless the learner has focused the viewport.
    if (doc.activeElement !== spatial || event.ctrlKey) return;
    event.preventDefault();
    const delta = event.deltaY * ([1,16,120][event.deltaMode] ?? 1);
    changeZoom(Math.exp(-Math.max(-100,Math.min(100,delta))*.003)); queue();
  },{passive:false});
  on(canvas,'pointerdown',event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    spatial.focus({preventScroll:true}); canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,[event.clientX,event.clientY]);
  });
  on(canvas,'pointermove',event => {
    const old = pointers.get(event.pointerId);
    if (!old) return;
    const now = [event.clientX,event.clientY];
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
      const gap = pt => Math.max(6,Math.hypot(pt[0]-other[0],pt[1]-other[1]));
      changeZoom(gap(now)/gap(old));
    } else orbit((old[0]-now[0])*.01,(now[1]-old[1])*.01);
    pointers.set(event.pointerId,now); queue();
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) on(canvas,event,e => pointers.delete(e.pointerId));
  on(reset,'click',() => { yaw = data.yaw; pitch = data.pitch; zoom = 1; queue(); });
  stateButtons.forEach((b,i) => on(b,'click',() => { state = i; refreshState(); draw(); }));
  parts.forEach((b,i) => {
    on(b,'click',() => { selected = selected === i ? -1 : i; parts.forEach((p,j) => p.setAttribute('aria-pressed',String(j === selected))); refreshDetail(); draw(); });
    const start = () => { preview = i; refreshDetail(); draw(); };
    const end = () => { if (preview === i && !b.matches(':focus,:hover')) { preview = -1; refreshDetail(); draw(); } };
    for (const event of ['focus','pointerenter']) on(b,event,start);
    for (const event of ['blur','pointerleave']) on(b,event,end);
  });
  on(canvas,'webglcontextlost',event => {
    event.preventDefault();
    spatial.dispatchEvent(new win.Event('va-inspection-reset'));
    show(false,true);
  });
  function visibility() { show(!media.matches && !gl.isContextLost()); draw(); }
  on(media,'change',visibility);
  const observer = new win.ResizeObserver(draw);
  observer.observe(stage); clean.push(() => observer.disconnect());
  stage.append(canvas,labels,overlay);
  // coordinate-plane re-exports the shared inspector. Use the existing
  // trusted mount dispatcher so this function remains standalone offline.
  uninspect=runtime?.mountKind('coordinate-plane',spatial,{});
  refreshState(); visibility();
  return stop;
}
