import { escape } from '../drawing.mjs';

// `mark` is a single trusted SVG shape in the renderer, never proposal markup.
// The shape itself supplies the outline and bounds; anchors and optional hit
// bands are in the owner SVG's viewBox coordinates.
export function datum(mark, record) {
  return mark.replace(/^<[a-z]+/, tag => `${tag} data-va-datum="${escape(JSON.stringify(record))}"`);
}

export const inspectionPlot = ({ axis = 'xy', crosshair, together } = {}) =>
  `data-va-plot="${axis}"${crosshair ? ` data-va-crosshair="${crosshair.join(' ')}"` : ''}${together ? ' data-va-together=""' : ''}`;

// Self-contained so the atlas and other offline hosts can serialize the same
// trusted mount function as the live registry. No proposal is evaluated.
export function mount(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, cls, text) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const shape = (tag, attrs) => {
    const el = doc.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const amount = ([, value, unit], space = ' ') => `${value}${!unit || unit === '1' ? '' : unit === '%' ? '%' : `${space}${unit}`}`;
  const reading = (r, includeName = true) => [includeName ? r.name : null, ...r.rows.map(row => `${row[0]}: ${amount(row)}`)].filter(Boolean).join(' · ');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const overlaps = (a, b, pad = 0) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  const point = (m, x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
  const cleanup = [];
  const containers = root.matches('[data-va-inspection]') ? [root] : [...root.querySelectorAll('[data-va-inspection]')];
  for (const host of containers) {
    const parts = host.hasAttribute('data-va-part-inspection');
    const keyNodes = parts ? [...host.querySelectorAll('[data-va-inspect-key]')] : [];
    const keyOf = r => String(r.key ?? r.order ?? r.i);
    const plots = [...host.querySelectorAll('svg[data-va-plot]')].filter(svg => svg.closest('[data-va-inspection]') === host).map(svg => {
      const records = [...svg.querySelectorAll('[data-va-datum]')].map((el, i) => ({ ...JSON.parse(el.dataset.vaDatum), el, i }));
      const order = records.slice().sort((a, b) => (a.order ?? a.x) - (b.order ?? b.x) || a.series - b.series || a.i - b.i);
      const surface = parts && svg.hasAttribute('data-va-projected') ? svg.parentElement.querySelector('canvas') ?? svg : svg;
      return { svg, surface, records, order, axis: svg.dataset.vaPlot, crosshair: svg.dataset.vaCrosshair?.split(' ').map(Number), together: svg.hasAttribute('data-va-together') };
    });
    if (!plots.some(p => p.records.length)) continue;
    const visible = () => plots.find(p => p.svg.getBoundingClientRect().width > 0);
    const listen = (node, type, fn) => {
      node.addEventListener(type, fn);
      cleanup.push(() => node.removeEventListener(type, fn));
    };
    const tip = make('div', 'va-inspect-tip');
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    const status = make('div', 'va-inspect-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-atomic', 'true');
    const stage = make('div', 'va-inspect-stage');
    stage.textContent = parts ? 'Point at a part, or use the arrow keys to inspect.' : 'Point at or tab to the chart to read values.';
    stage.setAttribute('aria-hidden', 'true');
    host.append(stage, status, tip);
    const prior = new Map(['tabindex', 'role', 'aria-label', 'aria-description'].map(k => [k, host.getAttribute(k)]));
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', plots[0].svg.getAttribute('aria-label') || 'Inspect values');
    host.setAttribute('aria-description', parts ? 'Arrow keys inspect parts. Shift and left or right traces a selected curve. Enter pins; Escape releases.' : 'Arrow keys read values. Home and End jump to the first and last value. Enter pins; Escape releases.');
    let plot, active, overlay, pinned = false, cursor;
    const selectKeys = r => keyNodes.forEach(el => el.toggleAttribute('data-va-key-focused', !!r && el.dataset.vaInspectKey === keyOf(r)));
    const traceCache = new WeakMap();
    const obstacleSelector = `.va-axis text, .q-axis-title, [data-va-axis-label], .va-legend li, .q-part-key li${parts ? ', [data-va-inspect-key], svg text:not(.va-inspect-axis-value)' : ''}`;
    function clear() {
      if (active) active.el.removeAttribute('data-va-focused');
      active = undefined;
      selectKeys();
      tip.classList.remove('va-inspect-docked');
      overlay?.remove(); overlay = undefined;
      tip.hidden = true;
      status.textContent = '';
      stage.hidden = false;
      host.removeAttribute('data-va-pinned');
      host.removeAttribute('data-va-status-only');
    }
    function label(text, x, y, anchor) {
      const el = shape('text', { x, y, 'text-anchor': anchor, class: 'va-inspect-axis-value' });
      el.textContent = text;
      overlay.append(el);
      return el;
    }
    // A rectangle's collision count only changes at the edges of the
    // forbidden intervals for its top-left corner. Sweep those intervals so
    // the fallback counts overlap, rather than guessing from eight samples.
    function sweep(items, bounds, w, h, anchor, limit) {
      const [left,right,top,bottom] = bounds;
      const xs = new Map([[left,[]],[right+1,[]]]), yy = new Set([top,bottom+1]);
      for (const [b, weight] of items) {
        const x0=Math.max(left,Math.floor(b.left-w)+1), x1=Math.min(right+1,Math.ceil(b.right));
        const y0=Math.max(top,Math.floor(b.top-h)+1), y1=Math.min(bottom+1,Math.ceil(b.bottom));
        if (x0>=x1 || y0>=y1) continue;
        for (const [x,k] of [[x0,weight],[x1,-weight]]) {
          if (!xs.has(x)) xs.set(x,[]);
          xs.get(x).push([y0,y1,k]);
        }
        yy.add(y0); yy.add(y1);
      }
      const xx=[...xs.keys()].sort((a,b)=>a-b), ys=[...yy].sort((a,b)=>a-b);
      const idx = new Map(ys.map((y,i)=>[y,i]));
      const weights = new Int32Array(ys.length);
      let best = null, score = limit, d = Infinity;
      for (let i=0;i<xx.length-1;i++) {
        for (const [y0,y1,k] of xs.get(xx[i])) { weights[idx.get(y0)]+=k; weights[idx.get(y1)]-=k; }
        const x=clamp(Math.round(anchor.x-w/2),xx[i],xx[i+1]-1);
        let total=0;
        for (let j=0;j<ys.length-1;j++) {
          total+=weights[j];
          if (total>score) continue;
          const y=clamp(Math.round(anchor.y-h/2),ys[j],ys[j+1]-1);
          const distance=Math.hypot(x+w/2-anchor.x,y+h/2-anchor.y);
          if (total<score || distance<d) { score=total; d=distance; best=[x,y,score]; }
        }
      }
      return best;
    }
    function place(r, p, anchor, avoid) {
      const bounds = host.getBoundingClientRect();
      const mark = r.el.getBoundingClientRect();
      const expanded = cursor ? { left: cursor.x - 9, right: cursor.x + 9, top: cursor.y - 9, bottom: cursor.y + 9 } : null;
      const near = p.records.filter(q=>q!==r && !q.el.hasAttribute('hidden')).map(q=>[q, q.el.getBoundingClientRect()]);
      if(parts) for(const el of host.querySelectorAll('[data-va-inspect-obstacle]')) near.push([el,el.getBoundingClientRect()]);
      const neighbours = new Set(near.slice().sort(([,a],[,b])=>
        Math.hypot(a.x+a.width/2-anchor.x,a.y+a.height/2-anchor.y) - Math.hypot(b.x+b.width/2-anchor.x,b.y+b.height/2-anchor.y)).slice(0,2).map(([q])=>q));
      const hard = 2_000_000;
      const padded = (b,n)=>({left:b.left-n,right:b.right+n,top:b.top-n,bottom:b.bottom+n});
      const controls = parts ? [...host.querySelectorAll('button,summary,input,output')].map(el=>el.getBoundingClientRect()).filter(b=>b.width&&b.height) : [];
      const hardBoxes = [padded(mark,6),status.getBoundingClientRect(), ...avoid, ...controls, ...(expanded ? [expanded] : [])];
      const marks = [...near.map(([q,b])=>[b, 16 + 3*Number(neighbours.has(q))]),
        ...[...p.svg.querySelectorAll('.q-value, .q-heat-number')].map(el=>[el.getBoundingClientRect(), 2])];
      const occupied = [...hardBoxes.map(b=>[b,hard]), ...marks];
      function find(limit) {
        const { width: w, height: h } = tip.getBoundingClientRect();
        const left = Math.ceil(bounds.left + 2), right = Math.floor(bounds.right - w - 2), top = Math.ceil(bounds.top + 2), bottom = Math.floor(bounds.bottom - h - 2);
        if (left > right || top > bottom) return null;
        const cx = clamp(anchor.x - w / 2, left, right), cy = clamp(anchor.y - h / 2, top, bottom);
        const gap = 7;
        const above = mark.top - h - gap, below = mark.bottom + gap, west = mark.left - w - gap, east = mark.right + gap;
        const options = [[cx, above], [cx, below], [west, cy], [east, cy], [west, anchor.y - h - gap], [east, anchor.y - h - gap],
          [left, above], [right, above], [left, below], [right, below], [west, top], [east, top], [west, bottom], [east, bottom],
          [left, top], [right, top], [left, bottom], [right, bottom]];
        const preferred = options.find(([x,y])=>x>=left && x<=right && y>=top && y<=bottom &&
          !occupied.some(([b])=>overlaps({left:x,right:x+w,top:y,bottom:y+h},b)));
        return preferred ? [...preferred,0] : sweep(occupied,[left,right,top,bottom],w,h,anchor,limit);
      }
      let slot, bestWidth;
      for (const width of ['', '220px', '185px', '155px']) {
        tip.style.inlineSize = width;
        const next = find(slot ? slot[2]-1 : hard-1);
        if (next) { slot=next; bestWidth=width; }
        if (slot?.[2]===0) break;
      }
      if (parts && (!slot || slot[2] > 0)) {
        const lane = status.getBoundingClientRect();
        tip.classList.add('va-inspect-docked');
        tip.style.inlineSize = `${lane.width}px`;
        tip.style.left = `${lane.left - bounds.left}px`;
        tip.style.top = `${lane.top - bounds.top}px`;
        return;
      }
      if (!slot) { tip.hidden = true; host.setAttribute('data-va-status-only',''); return; }
      host.removeAttribute('data-va-status-only');
      tip.style.inlineSize = bestWidth;
      tip.style.left = `${slot[0] - bounds.left}px`;
      tip.style.top = `${slot[1] - bounds.top}px`;
    }
    function show(p, r) {
      if (parts && r.el.hasAttribute('hidden')) return;
      if (!r.traceAt && parts && r.el.hasAttribute('data-va-trace')) r.traceAt = tracePoint(r,{x:r.x,y:r.y});
      const ctm = p.svg.getScreenCTM();
      if (!ctm) return;
      const anchor = point(ctm, r.traceAt?.x ?? r.x, r.traceAt?.y ?? r.y);
      tip.classList.remove('va-inspect-docked');
      if (active && active !== r) active.el.removeAttribute('data-va-focused');
      plot = p; active = r;
      r.el.setAttribute('data-va-focused', '');
      selectKeys(r);
      host.toggleAttribute('data-va-pinned', pinned);
      overlay?.remove();
      overlay = shape('g', { class: 'va-inspect-overlay', 'aria-hidden': 'true' });
      p.svg.append(overlay);
      const avoid = [...host.querySelectorAll(obstacleSelector)]
        .map(el => (el.querySelector('bdi') ?? el).getBoundingClientRect()).filter(b=>b.width && b.height);
      if (p.crosshair) {
        const [left, bottom, top = r.y] = p.crosshair;
        overlay.append(shape('path', { class: 'va-inspect-guide', d: `M ${left} ${r.y} H ${r.x} M ${r.x} ${top} V ${bottom}` }));
        // Put guide values just inside the plot so they don't replace static
        // scale labels or move between touch and pointer inspection.
        const box = p.svg.viewBox.baseVal;
        const mark = r.el.getBoundingClientRect();
        const addValue = (row, slots) => {
          if (!row) return;
          for (const [x,y,a] of slots) {
            const node = label(amount(row),x,y,a);
            const b = node.getBoundingClientRect();
            if (!overlaps(b,mark,5) && !avoid.some(other=>overlaps(b,other,4))) { avoid.push(b); return; }
            node.remove();
          }
        };
        const x = clamp(r.x, left + 18, box.width - 30);
        addValue(r.rows[0], [[x,bottom-8,'middle'],[x+13,bottom-8,'start'],[x-13,bottom-8,'end'],[x,bottom-26,'middle']]);
        const y = clamp(r.y+5, 22, bottom-9);
        addValue(r.rows[1], [[left+9,y,'start'],[left+9,y-16,'start'],[left+9,y+17,'start']]);
      }
      if (r.traceAt) {
        const { x, y } = r.traceAt;
        overlay.append(shape('circle', { cx: x, cy: y, r: 5, class: 'va-inspect-halo' }));
        r.traceDot = shape('circle', { cx: x, cy: y, r: 5, class: 'va-inspect-ring' });
        overlay.append(r.traceDot);
      } else {
        r.traceDot = undefined;
        const shapes = r.el.localName === 'g' && parts ? [...r.el.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')] : [r.el];
        for (const cls of ['va-inspect-halo', 'va-inspect-ring']) for (const el of shapes) {
          const matrix = ctm.inverse().multiply(el.getScreenCTM());
          const attrs = Object.fromEntries([...el.attributes].filter(a => /^(d|points|cx|cy|r|rx|ry|x|y|width|height|x1|x2|y1|y2)$/.test(a.name)).map(a => [a.name, a.value]));
          overlay.append(shape(el.localName, { ...attrs, class: cls, transform: `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})` }));
        }
      }
      const head = make('div', 'va-inspect-heading');
      const swatch = make('span', 'va-inspect-swatch');
      if (r.hue) swatch.dataset.vaHue = r.hue;
      head.append(swatch, make('bdi', '', r.name));
      const peers = p.together ? p.records.filter(q => q.x === r.x && q.series !== r.series) : [];
      const compare = peers.length && peers.length < 4 ? peers : [];
      const row = (key, value) => {
        const node = make('div', 'va-inspect-row');
        const title = make('bdi', '', key);
        const data = make('bdi', /^[+−-]?\d|^\[/.test(value) ? 'va-inspect-number' : '', value);
        if (parts) {
          title.style.minWidth = 'min-content';
          data.style.minWidth = '0';
          data.style.overflowWrap = 'anywhere';
        }
        node.append(title,data);
        return node;
      };
      const rows = r.traceAt?.rows ?? r.rows;
      tip.replaceChildren(head, ...rows.map(v => row(v[0], amount(v, '\u00a0'))), ...compare.map(q => row(q.name, amount(q.rows[1], '\u00a0'))));
      const exact = [reading({ ...r, rows }), ...compare.map(q => `${q.name}: ${amount(q.rows[1])}`)].join(' · ');
      if (status.textContent !== exact) status.textContent = exact;
      stage.hidden = true;
      tip.hidden = false;
      place(r, p, anchor, avoid);
    }
    // Interpolate on the rendered segment, never between disconnected paths.
    function tracePoint(r, local) {
      if (!traceCache.has(r)) traceCache.set(r, JSON.parse(r.el.dataset.vaTrace));
      const { segments, axes } = traceCache.get(r);
      let best;
      for (const part of segments) for (let i = 1; i < part.length; i++) {
        const a = part[i-1], b = part[i];
        const dx = b[0]-a[0], dy = b[1]-a[1];
        const t = clamp(((local.x-a[0])*dx+(local.y-a[1])*dy)/(dx*dx+dy*dy || 1),0,1);
        const x = a[0]+t*dx, y = a[1]+t*dy, d = Math.hypot(local.x-x,local.y-y);
        if (!best || d < best.d) best = { x, y, d, a, b, t };
      }
      if (best) best.rows = axes.map(([label, unit], i) => [label, Number((best.a[i+2]+best.t*(best.b[i+2]-best.a[i+2])).toPrecision(5)), unit]);
      return best;
    }
    function pick(e, p) {
      const fromKey = parts && e.target.closest?.('[data-va-inspect-key]');
      if (fromKey && host.contains(fromKey)) return p.records.find(r => !r.el.hasAttribute('hidden') && keyOf(r) === fromKey.dataset.vaInspectKey);
      const m = p.svg.getScreenCTM();
      if (!m) return;
      const local = point(m.inverse(), e.clientX, e.clientY);
      const hinted = parts && p.surface.dataset.vaHit;
      let nearest, best = Infinity;
      for (const r of p.records) {
        if (parts && r.el.hasAttribute('hidden')) continue;
        const at = parts && r.el.hasAttribute('data-va-trace') ? tracePoint(r, local) : null;
        const a = point(m, at?.x ?? r.x, at?.y ?? r.y);
        const dx = Math.abs(a.x - e.clientX), dy = Math.abs(a.y - e.clientY);
        const hit = r.hit && local.x >= r.hit[0] && local.y >= r.hit[1] && local.x < r.hit[2] && local.y < r.hit[3];
        // A true band hit takes precedence. For ordinary points the 40px
        // cutoff uses CSS-pixel distance, not the dominant-axis score.
        const distance = Math.hypot(dx, dy);
        let geometryHit = false;
        if (parts && r.geometry) {
          const nodes = r.el.localName === 'g' ? [...r.el.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')] : [r.el];
          geometryHit = nodes.some(el => {
            const c = el.getScreenCTM();
            if (!c) return false;
            const uv = point(c.inverse(), e.clientX, e.clientY);
            return (r.geometry === 'fill' && el.isPointInFill(uv)) || el.isPointInStroke(uv);
          });
        }
        const limit = parts ? (at || r.geometry ? 12 : 24) : 40;
        const matches = hinted !== undefined && hinted !== false && keyOf(r) === hinted;
        if (!hit && !geometryHit && !matches && distance > limit) continue;
        const score = (hit ? -1000 : geometryHit ? 12 : at ? 8 : 0) + (geometryHit ? Math.min(6, distance/30) : Math.hypot(dx * (p.axis === 'y' ? .01 : 1), dy * (p.axis === 'x' ? .01 : 1)));
        // A mark's exact anchor wins over an enclosing region or tracer.
        const priority = parts && distance < 2 && !at && !hit ? distance - 20 : matches ? -12 : score;
        if (priority < best) { best = priority; nearest = r; if (at) r.traceAt = at; }
      }
      return nearest;
    }
    for (const p of plots) {
      listen(p.surface, 'pointermove', e => {
        if (pinned || e.pointerType === 'touch' || (p.surface !== p.svg && e.buttons)) return;
        cursor = { x: e.clientX, y: e.clientY };
        const next = pick(e, p);
        if (!next) { if (active) clear(); return; }
        if (next !== active || next.traceAt || tip.hidden || overlaps(tip.getBoundingClientRect(), {left:cursor.x-9,right:cursor.x+9,top:cursor.y-9,bottom:cursor.y+9})) show(p, next);
      });
      let down;
      if (p.surface !== p.svg) listen(p.surface, 'pointerdown', e => { down = [e.clientX,e.clientY]; });
      listen(p.surface, 'pointerleave', () => { cursor = undefined; if (!pinned) clear(); });
      listen(p.surface, 'click', e => {
        if (e.button !== 0 || (down && Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>5)) return;
        const next = pick(e, p);
        cursor = e.pointerType === 'touch' ? undefined : { x: e.clientX, y: e.clientY };
        pinned = !!next && !(pinned && next === active);
        if (pinned) show(p, next); else clear();
      });
    }
    for (const el of keyNodes.filter(el => !el.closest('svg[data-va-plot]'))) {
      listen(el, 'pointermove', e => {
        const p = visible(), next = p && pick(e,p);
        if (!pinned && next && next !== active) { cursor = { x:e.clientX,y:e.clientY }; show(p,next); }
      });
      listen(el, 'pointerleave', () => { cursor = undefined; if (!pinned) clear(); });
      listen(el, 'click', e => {
        const p = visible(), next = p && pick(e,p);
        if (!next) return;
        pinned = !(pinned && next === active);
        if (pinned) show(p,next); else clear();
      });
    }
    if (parts) listen(host, 'va-inspect-project', () => {
      for (const p of plots) for (const r of p.records) {
        const xy = r.el.dataset.vaAnchor?.split(' ').map(Number);
        if (xy?.length === 2) [r.x, r.y] = xy;
        if (r.el.dataset.vaReading) r.rows = JSON.parse(r.el.dataset.vaReading);
      }
      if (active?.el.hasAttribute('hidden')) { pinned = false; clear(); }
      else if (active) show(plot,active);
    });
    listen(doc, 'pointerdown', e => {
      if (pinned && !(parts && e.target.closest?.('[data-va-inspect-key]') && host.contains(e.target)) && !plots.some(p => p.surface.contains(e.target))) { pinned = false; clear(); }
    });
    listen(host, 'focus', () => { if (!active) stage.hidden = false; });
    listen(host, 'blur', () => { if (!pinned) clear(); });
    listen(host, 'keydown', e => {
      if (e.target !== host || e.altKey || e.metaKey || e.ctrlKey) return;
      const p = visible();
      if (!p) return;
      const order = parts ? p.order.filter(r => !r.el.hasAttribute('hidden')) : p.order;
      if (!order.length) return;
      if (parts && active?.traceAt && e.shiftKey && ['ArrowLeft','ArrowRight'].includes(e.key)) {
        const data=traceCache.get(active);
        const samples=data.segments.flat();
        const t=active.traceAt.a[2]+active.traceAt.t*(active.traceAt.b[2]-active.traceAt.a[2]);
        const next=e.key==='ArrowRight' ? samples.find(a=>a[2]>t+1e-9) ?? samples.at(-1) : samples.findLast(a=>a[2]<t-1e-9) ?? samples[0];
        active.traceAt={x:next[0],y:next[1],a:next,b:next,t:0,rows:data.axes.map(([label,unit],j)=>[label,Number(next[j+2].toPrecision(5)),unit])};
        e.preventDefault(); cursor=undefined; show(p,active); return;
      }
      const current = plot === p ? active : undefined;
      const i = order.indexOf(current);
      let next;
      if (e.key === 'Escape') { pinned = false; clear(); return; }
      if (e.key === 'Enter' || e.key === ' ') { next = current ?? order[0]; pinned = !pinned; }
      else if (e.key === 'Home') next = order[0];
      else if (e.key === 'End') next = order.at(-1);
      else if (e.key === 'ArrowRight') next = order[Math.min(order.length - 1, i + 1)];
      else if (e.key === 'ArrowLeft') next = i < 0 ? order.at(-1) : order[Math.max(0, i - 1)];
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const dir = e.key === 'ArrowUp' ? -1 : 1;
        const candidates = current && order.filter(r => dir * (r.series - current.series) > 0).sort((a, b) =>
          Math.abs(a.series - current.series) - Math.abs(b.series - current.series) || Math.abs(a.x - current.x) - Math.abs(b.x - current.x));
        next = candidates?.[0] ?? current ?? order[0];
      } else return;
      e.preventDefault(); cursor = undefined; show(p, next);
    });
    const observer = new win.ResizeObserver(() => {
      if (!active) return;
      const p = visible();
      if (p === plot) show(p, active);
      else if (p?.records[active.i]) show(p, p.records[active.i]);
      else { pinned = false; clear(); }
    });
    observer.observe(host);
    cleanup.push(() => {
      observer.disconnect(); clear(); tip.remove(); status.remove(); stage.remove();
      for (const [k, v] of prior) if (v === null) host.removeAttribute(k); else host.setAttribute(k, v);
    });
  }
  return () => cleanup.splice(0).forEach(fn => fn());
}
