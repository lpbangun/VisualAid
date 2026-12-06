import { escape } from '../drawing.mjs';

// `mark` is a single trusted SVG shape in the renderer, never proposal markup.
// The shape itself supplies the outline and bounds; anchors and optional hit
// bands are in the owner SVG's viewBox coordinates.
export function datum(mark, record) {
  return mark.replace(/^<[a-z]+/, tag => `${tag} data-va-datum="${escape(JSON.stringify(record))}"`);
}

// DOM marks use the same engine with screen-space bounds rather than an SVG proxy.
export const inspectPart = record => `data-va-part-datum="${escape(JSON.stringify(record))}"`;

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
  const spatialFormat = new Intl.NumberFormat('en', {useGrouping:false,maximumFractionDigits:3});
  const shortNumber = v => spatialFormat.format(v).replace(/^-0$/, '0').replace(/^-/, '−');
  const amount = ([label, value, unit], space = ' ') => {
    const text = String(value).replace(/(^|[[(,]\s*)[-−]0(?:\.0+)?(?=$|[,)\]])/g,'$10').replace(/(^|[[(,]\s*)-(?=\d)/g,'$1−');
    if (!unit || unit === '1' || unit === 'count' || unit.toLowerCase() === label?.toLowerCase()) return text;
    return unit === '%' || unit === '°' ? `${text}${unit}` : unit.endsWith('$') ? `$${text}${unit === '$' ? '' : space + unit.slice(0,-1).trimEnd()}` : `${text}${space}${unit}`;
  };
  // A mark name may end in literal punctuation (for example, a tokenizer's period).
  const joinReading = fields => fields.filter(Boolean).map((value, i, list) =>
    i > 0 && i < list.length - 1 ? value.replace(/\.$/u, '') : value).join(' · ');
  const reading = r => joinReading([r.name, ...r.rows.map(row => row[0] ? `${row[0]}: ${amount(row,'\u00a0')}` : amount(row,'\u00a0'))]);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const overlaps = (a, b, pad = 0) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  const point = (m, x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
  const cleanup = [];
  const containers = root.matches('[data-va-inspection]') ? [root] : [...root.querySelectorAll('[data-va-inspection]:not([data-va-relation-tracks])')];
  for (const host of containers) {
    const parts = host.hasAttribute('data-va-part-inspection');
    const dedicated = host.hasAttribute('data-va-inspect-lane');
    const direct = host.hasAttribute('data-va-direct');
    const owns = el => el.closest('[data-va-inspection]') === host;
    const keys = '[data-va-inspect-key], [data-va-link]';
    const keyNodes = [...host.querySelectorAll(keys)].filter(owns);
    const keyOf = r => String(r.key ?? r.order ?? r.i);
    const linked = (el, r) => el.hasAttribute('data-va-inspect-key') ? el.dataset.vaInspectKey === keyOf(r) :
      el.dataset.vaLink === String(r.key) || el.dataset.vaLink === r.group;
    const record = (el, i) => ({ ...JSON.parse(el.dataset.vaDatum ?? el.dataset.vaPartDatum), el, i });
    const plots = [...host.querySelectorAll('svg[data-va-plot], [data-va-plot="dom"]')].filter(owns).map(surface => {
      const svg = surface.namespaceURI === ns ? surface : null;
      const records = [...surface.querySelectorAll('[data-va-datum]')].filter(owns).map(record);
      const order = records.slice().sort((a, b) => (a.order ?? a.x ?? a.i) - (b.order ?? b.x ?? b.i) || (a.series ?? 0) - (b.series ?? 0) || a.i - b.i);
      const target = svg?.hasAttribute('data-va-projected') ? svg.parentElement.querySelector('canvas') ?? svg : surface;
      return { svg, surface: target, records, order, axis: surface.dataset.vaPlot, crosshair: surface.dataset.vaCrosshair?.split(' ').map(Number), together: surface.hasAttribute('data-va-together') };
    });
    const dom = [...host.querySelectorAll('[data-va-part-datum]')].filter(owns).map(record);
    if (dom.length) plots.push({ surface: host, records: dom, order: dom });
    if (!plots.some(p => p.records.length)) continue;
    const isVisible = el => {
      const closed = el.closest('details:not([open])');
      if (closed && el !== closed && el.closest('summary')?.parentElement !== closed) return false;
      return !el.hasAttribute('hidden') && el.getClientRects().length && win.getComputedStyle(el).visibility === 'visible';
    };
    const visible = () => plots.find(p => isVisible(p.surface) && p.order.some(r => isVisible(r.el)));
    const media = host.classList.contains('im-figure');
    const silent = host.hasAttribute('data-va-inspect-silent');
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
    const stage = make('div', 'va-inspect-stage', 'Point at a part, or use the arrow keys to inspect.');
    stage.setAttribute('aria-hidden', 'true');
    const pin = make('span', 'va-inspect-pin');
    pin.setAttribute('role', 'img');
    pin.setAttribute('aria-label', 'Pinned');
    pin.hidden = true;
    const panel = make('div', 'va-inspect-panel');
    panel.append(stage, status, pin);
    // Keep one live region. The row reserves one line; only its panel can
    // move, leaving the figure and the idle hit surfaces in normal flow.
    const readout = make('div', 'va-inspect-readout');
    readout.append(panel);
    readout.hidden = silent;
    host.append(tip, readout);
    const prior = new Map(['tabindex', 'role', 'aria-label', 'aria-description'].map(k => [k, host.getAttribute(k)]));
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', prior.get('aria-label') || plots[0].svg?.getAttribute('aria-label') || 'Inspect figure');
    const traces = plots.some(p => p.records.some(r => r.el.hasAttribute('data-va-trace')));
    host.setAttribute('aria-description', `Arrow keys inspect parts. Home and End jump to the first and last part.${traces ? ' Shift and left or right traces the selected curve.' : ''} Enter pins; Escape releases.`);
    let plot, active, overlay, edgeOverlay, pinned = false, cursor;
    const visual = host.closest('.va-probe-inner, .va-visual') ?? host;
    const bandFrame = host.closest('.va-control-panel') ?? visual;
    const allPlots=direct || host.hasAttribute('data-va-inspect-all') || dom.some(r=>r.relationMark);
    const removeOverlay = () => { overlay?.remove(); edgeOverlay?.remove(); overlay = edgeOverlay = undefined; };
    const selectKeys = r => keyNodes.forEach(el => {
      el.toggleAttribute(el.hasAttribute('data-va-inspect-key') ? 'data-va-key-focused' : 'data-va-linked', !!r && linked(el, r));
    });
    const traceCache = new WeakMap();
    const obstacleSelector = `svg text:not(.va-inspect-axis-value), foreignObject, .va-legend, .q-part-key, ${keys}, button, summary, input, select, textarea, output, canvas, img`;
    const padBox = (b, n) => ({ left:b.left-n, right:b.right+n, top:b.top-n, bottom:b.bottom+n });
    const hasArea = b => b.right > b.left && b.bottom > b.top;
    function visibleMediaBox(el) {
      const b = el.getBoundingClientRect();
      let {left,right,top,bottom} = b;
      for (let parent=el.parentElement; parent && parent!==host; parent=parent.parentElement) {
        const {overflowX,overflowY} = win.getComputedStyle(parent);
        const p = parent.getBoundingClientRect();
        if (overflowX!=='visible') {left=Math.max(left,p.left); right=Math.min(right,p.right);}
        if (overflowY!=='visible') {top=Math.max(top,p.top); bottom=Math.min(bottom,p.bottom);}
      }
      return {left,right,top,bottom};
    }
    const contains = (a,b) => a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom;
    let edge, scrollFrame;
    function setEdge(next, shift = 0, inset = 0, width = '') {
      edge = next;
      if (next) {
        panel.dataset.vaEdge = next;
        panel.style.setProperty('--va-readout-shift', `${shift}px`);
        if (width) {
          panel.style.left = `${inset}px`;
          panel.style.width = `${width}px`;
        }
      } else {
        panel.removeAttribute('data-va-edge');
        panel.style.removeProperty('--va-readout-shift');
        panel.style.removeProperty('left');
        panel.style.removeProperty('width');
      }
    }
    const viewport = () => ({ left:0, right:doc.documentElement.clientWidth,
      top:parseFloat(win.getComputedStyle(visual).getPropertyValue('--va-inspect-viewport-top')) || 0,
      bottom:doc.documentElement.clientHeight });
    function positionReadout() {
      if (!active || silent) return;
      const row = readout.getBoundingClientRect();
      const view = viewport();
      const frame = bandFrame.getBoundingClientRect();
      const top = Math.max(view.top, frame.top + bandFrame.clientTop);
      const bottom = Math.min(view.bottom, frame.bottom - bandFrame.clientTop);
      panel.hidden = bottom <= top;
      if (panel.hidden) return;
      panel.style.removeProperty('left');
      panel.style.removeProperty('width');
      const height = panel.getBoundingClientRect().height;
      const natural = {left:row.left, right:row.right, top:row.top, bottom:row.top+height};
      const m = plot.svg?.getScreenCTM(), b = active.el.getBoundingClientRect();
      const anchor = m ? point(m, active.traceAt?.x ?? active.x, active.traceAt?.y ?? active.y) :
        {x:(b.left+b.right)/2, y:(b.top+b.bottom)/2};
      const rings = [...(overlay?.querySelectorAll('.va-inspect-ring') ?? []), ...(edgeOverlay?.querySelectorAll('.va-inspect-ring') ?? [])];
      const ringBoxes = rings.length ? rings.map(el => padBox(el.getBoundingClientRect(), 3)) : [padBox(markBounds(plot,active),6)];
      const keepClear = [...ringBoxes, ...[...visual.querySelectorAll('[data-va-readout-obstacle]')].filter(isVisible).map(el=>el.getBoundingClientRect())];
      const clear = box => !keepClear.some(obstacle => overlaps(box, obstacle, 1));
      if (contains(view,natural) && clear(natural)) {
        setEdge();
        return;
      }
      const candidate = y => ({left:row.left, right:row.right, top:y, bottom:y+height});
      const options = {top:candidate(top), bottom:candidate(bottom-height)};
      const grade = box => Number(contains(view,box))*4 + Number(clear(box))*2 + Number(anchor.y < box.top || anchor.y > box.bottom || anchor.x < box.left || anchor.x > box.right);
      const partTop = Math.min(...ringBoxes.map(b=>b.top));
      const partBottom = Math.max(...ringBoxes.map(b=>b.bottom));
      const preference = ((bottom-partBottom) - (partTop-top)) / -2;
      // A legal edge always beats one covering the ring. Remember the last
      // edge near the midpoint, but never preserve a collision for hysteresis.
      const next = grade(options.top) !== grade(options.bottom) ? (grade(options.top) > grade(options.bottom) ? 'top' : 'bottom') :
        (edge && Math.abs(preference) < 12 ? edge : preference >= 0 ? 'top' : 'bottom');
      if (!clear(options[next])) {
        // In a short sliver, a compact bar can still fit alongside a small
        // mark at the same edge. Use it only if the entire text fits there.
        const left = Math.min(...ringBoxes.map(b=>b.left))-5;
        const right = Math.max(...ringBoxes.map(b=>b.right))+5;
        const rails = [[row.left,left],[right,row.right]].sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));
        for (const [start,end] of rails) {
          const width = end-start;
          if (width<140 || start<view.left || end>view.right) continue;
          panel.style.width = `${width}px`;
          const h = panel.getBoundingClientRect().height;
          if (h > bottom-top) continue;
          const y = next==='top' ? top : bottom-h;
          const box = {left:start,right:end,top:y,bottom:y+h};
          if (!clear(box)) continue;
          setEdge(next,box.top-row.top,start-row.left,width);
          return;
        }
        panel.style.removeProperty('width');
      }
      if (!clear(options[next]) || bottom-top < height) {
        // A sliver of card may be shorter than the reading. Prefer available
        // viewport space outside the card to covering the selected part.
        const outside = [[next, next==='top' ? view.top : view.bottom-height],
          [next==='top' ? 'bottom' : 'top', next==='top' ? view.bottom-height : view.top]];
        for (const [side,y] of outside) {
          const box = candidate(y);
          if (contains(view,box) && clear(box)) { setEdge(side,y-row.top); return; }
        }
      }
      setEdge(next, options[next].top-row.top);
    }
    function onScroll() {
      if (scrollFrame) return;
      scrollFrame = win.requestAnimationFrame(() => {
        scrollFrame = undefined;
        positionReadout();
        if (!tip.hidden && (!contains(viewport(),tip.getBoundingClientRect()) || overlaps(tip.getBoundingClientRect(), panel.getBoundingClientRect(), 5))) {
          tip.hidden = true;
          host.setAttribute('data-va-status-only', '');
          readout.setAttribute('data-va-docked', '');
        }
      });
    }
    function clear() {
      win.removeEventListener('scroll', onScroll, true);
      win.removeEventListener('resize', onScroll);
      if (scrollFrame) win.cancelAnimationFrame(scrollFrame);
      scrollFrame = undefined;
      setEdge();
      panel.hidden = false;
      pin.hidden = true;
      if (active) active.el.removeAttribute('data-va-focused');
      active = undefined;
      selectKeys();
      removeOverlay();
      tip.hidden = true;
      tip.removeAttribute('data-va-docked');
      readout.removeAttribute('data-va-docked');
      status.textContent = '';
      stage.hidden = false;
      host.removeAttribute('data-va-pinned');
      host.removeAttribute('data-va-status-only');
    }
    // Lines and polylines leave real empty space inside their bounding boxes.
    // Clip their segments against the candidate instead of blocking that space.
    const crosses = (a, b, box) => {
      let lo = 0, hi = 1;
      for (const [start, delta, min, max] of [[a.x,b.x-a.x,box.left,box.right],[a.y,b.y-a.y,box.top,box.bottom]]) {
        if (!delta) { if (start < min || start > max) return false; continue; }
        const u = (min-start)/delta, v = (max-start)/delta;
        lo = Math.max(lo, Math.min(u,v)); hi = Math.min(hi, Math.max(u,v));
        if (lo > hi) return false;
      }
      return true;
    };
    function place(r, p, anchor, avoid, marks) {
      const origin = host.getBoundingClientRect(), view = viewport();
      const plotRect = (p.svg ?? p.surface).getBoundingClientRect();
      const bounds = { left:Math.max(view.left,origin.left,plotRect.left)+2, right:Math.min(view.right,origin.right,plotRect.right)-2,
        top:Math.max(view.top,origin.top,plotRect.top)+2, bottom:Math.min(view.bottom,plotRect.bottom)-2 };
      const mark = markBounds(p,r);
      const cursorBox = cursor && padBox({left:cursor.x,right:cursor.x,top:cursor.y,bottom:cursor.y},7);
      const occupied = [...avoid, ...marks, mark, panel.getBoundingClientRect(), ...(cursorBox ? [cursorBox] : [])];
      const segments = [];
      for (const el of p.svg?.querySelectorAll('polyline.q-trace, line[data-va-inspect-obstacle], polyline[data-va-inspect-obstacle], .va-axis path, line.q-base, path[data-va-inspect-obstacle]') ?? []) {
        if (!isVisible(el)) continue;
        const m = el.getScreenCTM();
        if (!m) continue;
        const points = el.points ? Array.from(el.points, q => point(m,q.x,q.y)) : el.x1 ?
          [point(m,el.x1.baseVal.value,el.y1.baseVal.value),point(m,el.x2.baseVal.value,el.y2.baseVal.value)] :
          (() => {
            const length = el.getTotalLength(), steps = Math.max(1,Math.min(64,Math.ceil(length/12)));
            return Array.from({length:steps+1},(_,i)=>{const q=el.getPointAtLength(length*i/steps);return point(m,q.x,q.y);});
          })();
        for (let i = 1; i < points.length; i++) segments.push([points[i-1],points[i]]);
      }
      const clearOfInk = box => !occupied.some(b => overlaps(box,b,4)) && !segments.some(([a,b]) => crosses(a,b,padBox(box,4)));
      tip.removeAttribute('data-va-docked');
      tip.removeAttribute('data-va-caret');
      const distance = box => Math.hypot(Math.max(box.left-anchor.x,0,anchor.x-box.right),Math.max(box.top-anchor.y,0,anchor.y-box.bottom));
      let slot;
      // Eight local anchors; clamp only the cross-axis for cardinal positions.
      // A candidate with any overlap is ineligible, not merely penalized.
      if (!r.readoutOnly && !media && !p.surface.matches('canvas')) for (const width of ['', '205px']) {
        tip.style.inlineSize = width;
        const {width:w,height:h} = tip.getBoundingClientRect();
        if (w > bounds.right-bounds.left || h > bounds.bottom-bounds.top || tip.scrollWidth > tip.clientWidth) continue;
        const gap = 10, N = mark.top-h-gap, S = mark.bottom+gap, W = mark.left-w-gap, E = mark.right+gap;
        const cx = clamp(anchor.x-w/2,bounds.left,bounds.right-w), cy = clamp(anchor.y-h/2,bounds.top,bounds.bottom-h);
        const options = [[cx,N,'bottom'],[cx,S,'top'],[W,cy,'right'],[E,cy,'left'],[W,N,'right'],[E,N,'left'],[W,S,'right'],[E,S,'left']];
        for (const [left,top,side] of options) {
          const box = {left,top,right:left+w,bottom:top+h};
          const d = distance(box);
          if (d > 120 || (slot && d >= slot.distance) || !contains(bounds,box) || !clearOfInk(box)) continue;
          const horizontal = side === 'top' || side === 'bottom';
          const offset = horizontal ? clamp(anchor.x-left,10,w-10) : clamp(anchor.y-top,10,h-10);
          const caretX = horizontal ? left+offset : box[side], caretY = horizontal ? box[side] : top+offset;
          const caret = padBox({left:caretX,right:caretX,top:caretY,bottom:caretY},5);
          if (occupied.some(b => overlaps(caret,b,1)) || segments.some(([a,b]) => crosses(a,b,caret))) continue;
          slot = {box,side,offset,distance:d,width};
        }
      }
      if (slot) {
        tip.style.inlineSize = slot.width;
        tip.dataset.vaCaret = slot.side;
        tip.style.setProperty('--va-caret-at',`${slot.offset}px`);
      }
      tip.hidden = !slot;
      host.toggleAttribute('data-va-status-only',!slot);
      readout.toggleAttribute('data-va-docked',!slot);
      if (!slot) return;
      tip.style.left = `${slot.box.left-origin.left-host.clientLeft}px`;
      tip.style.top = `${slot.box.top-origin.top-host.clientTop}px`;
    }
    function markBounds(p, r) {
      const box = r.el.dataset.vaOutline?.split(' ').map(Number);
      const m = box && p.svg?.getScreenCTM();
      if (!m) return r.el.getBoundingClientRect();
      const [x,y,w,h] = box;
      const corners = [point(m,x,y),point(m,x+w,y),point(m,x+w,y+h),point(m,x,y+h)];
      return { left: Math.min(...corners.map(q=>q.x)), top: Math.min(...corners.map(q=>q.y)),
        right: Math.max(...corners.map(q=>q.x)), bottom: Math.max(...corners.map(q=>q.y)) };
    }
    const markCache = new WeakMap();
    function plotMarks(p) {
      if (!p.svg?.classList.contains('q-chart')) return p.records.filter(r=>isVisible(r.el)).flatMap(r=>[r.el.getBoundingClientRect(),markBounds(p,r)]);
      const {x,y,width,height} = p.svg.getBoundingClientRect();
      let cache = markCache.get(p);
      if (cache?.width!==width || cache?.height!==height) {
        cache = {width,height,boxes:p.records.map(r=>{
          const b=r.el.getBoundingClientRect();
          return {left:b.left-x,right:b.right-x,top:b.top-y,bottom:b.bottom-y};
        })};
        markCache.set(p,cache);
      }
      return cache.boxes.map(b=>({left:b.left+x,right:b.right+x,top:b.top+y,bottom:b.bottom+y}));
    }
    function show(p, r, reveal = false, restoredScroll = false) {
      if (!isVisible(r.el)) return;
      const scrollY = win.scrollY;
      if (!r.traceAt && r.el.hasAttribute('data-va-trace')) r.traceAt = tracePoint(r,{x:r.x,y:r.y});
      const ctm = p.svg?.getScreenCTM();
      if (p.svg && !ctm) return;
      const b = r.el.getBoundingClientRect();
      const anchor = ctm ? point(ctm, r.traceAt?.x ?? r.x, r.traceAt?.y ?? r.y) : { x:b.x+b.width/2, y:b.y+b.height/2 };
      if (active && active !== r) active.el.removeAttribute('data-va-focused');
      plot = p; active = r;
      r.el.setAttribute('data-va-focused', '');
      selectKeys(r);
      host.toggleAttribute('data-va-pinned', pinned);
      pin.hidden = !pinned;
      removeOverlay();
      if (p.svg) {
        overlay = shape('g', { class: 'va-inspect-overlay', 'aria-hidden': 'true' });
        p.svg.insertBefore(overlay, p.svg.querySelector(':scope > :is([data-va-arrowheads], .q-event, .q-scatter-count)'));
      }
      const avoid = [...host.querySelectorAll(`${obstacleSelector}, [data-va-inspect-obstacle]:not(line,polyline)`)]
        .filter(isVisible).map(el => el.matches('img,canvas') ? visibleMediaBox(el) : el.getBoundingClientRect()).filter(hasArea);
      // HTML titles, labels and notes need their actual ink boxes, not the
      // full width of their block. Ignore the inspector's own live region.
      const walker = doc.createTreeWalker(host, win.NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode());) {
        const el = node.parentElement;
        if (!node.textContent.trim() || el.closest('svg, .va-inspect-tip, .va-inspect-readout, script, style, option') || !isVisible(el)) continue;
        const box = el.getBoundingClientRect();
        if (box.width <= 1 && box.height <= 1 && win.getComputedStyle(el).overflow === 'hidden') continue;
        const range = doc.createRange(); range.selectNodeContents(node);
        avoid.push(...[...range.getClientRects()].filter(hasArea));
      }
      const marks = plots.filter(q=>isVisible(q.surface)).flatMap(plotMarks);
      if (p.crosshair && !r.relationMark) {
        const [left, bottom, top = r.axisY ?? r.y] = p.crosshair;
        const x=r.axisX ?? r.x, y=r.axisY ?? r.y;
        // The axes remain readable at every datum. Give exact values in the
        // readout instead of showing chips only at some positions.
        const inverse = ctm.inverse();
        const labels = [...p.svg.querySelectorAll('text, foreignObject')].filter(isVisible).map(el => {
          const b=padBox(el.getBoundingClientRect(),4);
          return [point(inverse,b.left,b.top),point(inverse,b.right,b.bottom)];
        });
        const guide = (start,end,blocked,segment) => {
          let d='';
          for (const [a,b] of blocked.sort((u,v)=>u[0]-v[0])) {
            if (b<=start || a>=end) continue;
            if (a>start) d+=segment(start,a);
            start=Math.max(start,b);
          }
          return d+(start<end ? segment(start,end) : '');
        };
        const h=guide(left,x,labels.filter(([a,b])=>a.y<=y&&y<=b.y).map(([a,b])=>[a.x,b.x]),(a,b)=>`M ${a} ${y} H ${b} `);
        const v=guide(top,bottom,labels.filter(([a,b])=>a.x<=x&&x<=b.x).map(([a,b])=>[a.y,b.y]),(a,b)=>`M ${x} ${a} V ${b} `);
        overlay.append(shape('path', { class: 'va-inspect-guide', d:h+v }));
      }
      if (r.traceAt) {
        const { x, y, labelRadius = 5 } = r.traceAt;
        overlay.append(shape('circle', { cx: x, cy: y, r: labelRadius, class: 'va-inspect-halo' }));
        overlay.append(shape('circle', { cx: x, cy: y, r: labelRadius, class: 'va-inspect-ring' }));
      } else if (overlay && r.el.dataset.vaSilhouette) {
        const front = p.svg.querySelector('[data-va-callout-layer]');
        if (front) p.svg.insertBefore(overlay,front);
        for (const cls of ['va-inspect-halo', 'va-inspect-ring']) overlay.append(shape('path', {d:r.el.dataset.vaSilhouette,class:cls,'stroke-linecap':'round'}));
      } else if (overlay && (r.route || r.geometry === 'stroke' || r.el.classList.contains('scene-component'))) {
        const nodes=r.el.matches('g') ? [...r.el.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect')].filter(el=>!r.el.hasAttribute('data-va-edge-only')||el.hasAttribute('data-va-part-edge')) : [r.el];
        edgeOverlay=shape('g',{class:'va-inspect-overlay va-inspect-edge-ink','aria-hidden':'true'});
        // Keep the untouched centre and arrowhead in their original stacking
        // context. This layer cannot paint over labels drawn after the edge.
        r.el.before(edgeOverlay);
        const parentMatrix=r.el.parentNode.getScreenCTM().inverse();
        for (const el of nodes) for (const layer of [0,1,2]) {
          if (!(el instanceof win.SVGGeometryElement)) continue;
          const css=win.getComputedStyle(el), m=el.getScreenCTM(), x=parentMatrix.multiply(m);
          const base=css.stroke==='none' ? 0 : Number.parseFloat(css.strokeWidth) || 1;
          const scale=css.vectorEffect==='non-scaling-stroke' ? 1 : 1/(Math.hypot(m.a,m.b)||1);
          const dashed=css.strokeDasharray !== 'none';
          if (dashed && layer===1) continue;
          const paint=['var(--va-blue-mark)','var(--va-paper)',base ? css.stroke : css.fill][layer];
          const width=base+[5,2.5,.75][layer]*scale;
          const copy=el.cloneNode(false);
          for (const a of [...copy.attributes]) if (!/^(d|points|cx|cy|r|rx|ry|x|y|width|height|x1|x2|y1|y2)$/.test(a.name)) copy.removeAttribute(a.name);
          copy.setAttribute('transform',`matrix(${x.a} ${x.b} ${x.c} ${x.d} ${x.e} ${x.f})`);
          if (!layer) copy.classList.add('va-inspect-ring');
          if (!layer && dashed) copy.setAttribute('data-va-soft-ring','');
          Object.assign(copy.style,{fill:'none',stroke:paint,strokeWidth:`${width}px`,strokeDasharray:!layer&&dashed?'none':css.strokeDasharray,strokeDashoffset:css.strokeDashoffset,
            strokeLinecap:layer===2 ? css.strokeLinecap : dashed ? 'round' : 'butt',strokeLinejoin:css.strokeLinejoin,vectorEffect:css.vectorEffect,pointerEvents:'none'});
          edgeOverlay.append(copy);
        }
      } else if (overlay && r.el.dataset.vaOutline) {
        const [x,y,width,height] = r.el.dataset.vaOutline.split(' ').map(Number);
        for (const cls of ['va-inspect-halo', 'va-inspect-ring']) overlay.append(shape('rect', { x,y,width,height,rx:4,class:cls }));
      } else if (overlay) {
        const shapes = r.el.localName === 'g' ? [...r.el.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')] : [r.el];
        let ringLayer=overlay, ringMatrix=ctm;
        if ((parts && r.geometry==='fill') || r.el.hasAttribute('data-va-ring-under')) {
          ringLayer=edgeOverlay=shape('g',{class:'va-inspect-overlay','aria-hidden':'true'});
          // A polygon with a stroke can hide its whole 2px ring when it
          // paints after it. Keep that ring above its boundary, but below
          // the rest of the plot (notably points and annotations).
          if (r.el.localName==='polygon') r.el.after(ringLayer);
          else r.el.before(ringLayer);
          ringMatrix=ringLayer.getScreenCTM();
        }
        for (const cls of ['va-inspect-halo', 'va-inspect-ring']) for (const el of shapes) {
          const transform = el.getScreenCTM();
          if (!transform) continue;
          const matrix = ringMatrix.inverse().multiply(transform);
          const attrs = Object.fromEntries([...el.attributes].filter(a => /^(d|points|cx|cy|r|rx|ry|x|y|width|height|x1|x2|y1|y2|fill-rule)$/.test(a.name)).map(a => [a.name, a.value]));
          const transformAttr = `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`;
          const pad = 3.5 / (Math.hypot(transform.a,transform.b) || 1);
          if (el.localName==='rect') {
            // A dense cell owns only its own ink. Centre the focus stroke
            // just inside its boundary instead of extending to other cells.
            const n = r.cell ? -Math.min(1.5 / (Math.hypot(transform.a,transform.b) || 1), Number(attrs.width)/4, Number(attrs.height)/4) : pad;
            for (const k of ['x','y']) attrs[k]=Number(attrs[k]??0)-n;
            for (const k of ['width','height']) attrs[k]=Number(attrs[k])+2*n;
          } else if (el.localName==='circle') attrs.r=Number(attrs.r)+pad;
          else if (el.localName==='ellipse') for (const k of ['rx','ry']) attrs[k]=Number(attrs[k])+pad;
          else if (el.hasAttribute('data-va-ring-expand')) {
            const b=el.getBBox();
            const sx=1+2*pad/b.width, sy=1+2*pad/b.height;
            attrs.transform=`translate(${b.x+b.width/2} ${b.y+b.height/2}) scale(${sx} ${sy}) translate(${-b.x-b.width/2} ${-b.y-b.height/2})`;
          }
          ringLayer.append(shape(el.localName, { ...attrs, class:cls, ...(r.cell ? {'data-va-cell-ring':''} : {}), transform:`${transformAttr}${attrs.transform ? ` ${attrs.transform}` : ''}`,
            ...(el.hasAttribute('data-va-region-highlight') ? {'data-va-region-highlight':el.dataset.vaRegionHighlight} : {}) }));
        }
      }
      if (overlay && r.el.classList.contains('q-scatter-point')) {
        const ownMark = r.el.cloneNode(false), style = win.getComputedStyle(r.el);
        for (const key of [...ownMark.attributes]) if (key.name.startsWith('data-va-')) ownMark.removeAttribute(key.name);
        Object.assign(ownMark.style,{fill:style.fill,fillOpacity:'1',pointerEvents:'none'});
        overlay.append(ownMark);
      }
      if (overlay && r.spotlight) {
        overlay.append(shape('circle',{cx:r.x,cy:r.y,r:4,class:'va-inspect-spotlight'}));
      }
      const head = make('div', 'va-inspect-heading');
      const swatches = (r.swatches ?? [r.hue ?? 'blue']).map(hue => {
        const swatch = make('span', 'va-inspect-swatch');
        swatch.hidden = !!r.omitSwatch;
        swatch.dataset.vaHue = media || hue==='neutral' ? 'blue' : hue;
        swatch.toggleAttribute('data-va-neutral', !!r.neutral || hue==='neutral');
        swatch.dataset.vaGlyph = media ? 'pin' : r.glyph ?? ({green:'chevron',violet:'diamond',amber:'frame',magenta:'bar',orange:'hexagon',teal:'circle',red:'triangle'}[hue] ?? 'square');
        if (r.lineDash) {
          const sample=shape('svg',{width:32,height:12,viewBox:'0 0 32 12','aria-hidden':'true'});
          sample.append(shape('path',{d:'M1 6H31',stroke:'var(--va-hue-mark)','stroke-width':2.5,'stroke-dasharray':r.lineDash}));
          const marker = make('span','va-inspect-swatch'); marker.dataset.vaGlyph=swatch.dataset.vaGlyph;
          swatch.removeAttribute('data-va-glyph');
          swatch.classList.add('va-inspect-trace');
          swatch.append(sample, marker);
        }
        return swatch;
      });
      head.append(...swatches, make('bdi', '', r.name || r.rows.at(-1)?.[0] || 'Reading'));
      const peers = p.together && !r.relationMark ? p.records.filter(q => !q.relationMark && q.x === r.x && q.series !== r.series).sort((a,b)=>a.series-b.series) : [];
      const compare = peers.length && peers.length < 4 ? peers : [];
      const row = (key, value) => {
        const node = make('div', 'va-inspect-row');
        const title = key && make('bdi', '', key);
        const data = make('bdi', /^[+−-]?\d|^[[(]/.test(value) ? 'va-inspect-number' : '', value);
        if (title) node.append(title);
        node.append(data);
        return node;
      };
      const rows = (r.traceAt?.rows ?? r.rows).filter(v => v[1] != null && v[1] !== '' && (String(v[1]) !== r.name || v[2]))
        .map(([label,value,unit])=>[label,parts&&typeof value==='number'?shortNumber(value):value,unit]);
      const values = make('div','va-inspect-values');
      values.append(...rows.map(v => row(v[0], amount(v, '\u00a0'))));
      const comparisons = make('div','va-inspect-peers');
      comparisons.append(...compare.map(q => row(q.name, amount(q.rows[1], '\u00a0'))));
      tip.replaceChildren(head, values, ...(compare.length ? [comparisons] : []));
      const exact = joinReading([reading({ ...r, rows }), ...compare.map(q => `${q.name}: ${amount(q.rows[1],'\u00a0')}`)]);
      if (status.textContent !== exact || status.childElementCount !== swatches.length+1 || swatches.some((swatch,i)=>!status.children[i]?.isEqualNode(swatch))) {
        const prefix = r.name ? exact.split(' · ',1)[0] : '';
        status.replaceChildren(...swatches.map(swatch=>swatch.cloneNode(true)), make('strong','va-inspect-status-name',prefix), doc.createTextNode(exact.slice(prefix.length)));
      }
      stage.hidden = true;
      tip.hidden = silent;
      const visibleCopy = [r.el,...keyNodes.filter(el=>linked(el,r) && isVisible(el))].map(el=>
        (el.innerText ?? el.textContent).replace(/\s+/g,' ').trim());
      const repeats = compare.length===0 && rows.every(v=>visibleCopy.some(s=>s.includes(amount(v).replace(/\s+/g,' '))));
      if (!silent) {
        // Move only on deliberate selection. Remeasure after moving so a
        // near-mark tip never uses stale pre-scroll geometry.
        if (reveal && revealMark(p, r, anchor)) return show(p, r);
        positionReadout();
        // Some Chromium layouts compensate for a longer row synchronously
        // despite overflow-anchor. A pointer reading must stay at its hit.
        if (cursor && !reveal && !restoredScroll && win.scrollY!==scrollY) {
          win.scrollTo({top:scrollY,behavior:'instant'});
          return show(p,r,false,true);
        }
        place(repeats ? {...r,readoutOnly:true} : r, p, anchor, avoid, marks);
        win.addEventListener('scroll', onScroll, {capture:true, passive:true});
        win.addEventListener('resize', onScroll, {passive:true});
      }
    }
    function revealMark(p, r, anchor) {
      const box = markBounds(p, r);
      const view = viewport();
      const bottom = view.bottom - 6;
      // A long edge/curve may span more than the available window. In that
      // case bring its selected reading anchor into view, not the whole path.
      const useAnchor = r.traceAt || box.bottom-box.top > bottom-view.top-6;
      const top = useAnchor ? anchor.y-6 : box.top;
      const end = useAnchor ? anchor.y+6 : box.bottom;
      const delta = top < view.top+6 ? top-view.top-6 : Math.max(0, end-bottom);
      const clipped = visibleMediaBox(r.el);
      const clippedWithinHost = !contains(clipped,box);
      if (!delta && !clippedWithinHost) return false;
      // A visible mark no longer needs to move away from a dock. Native
      // scrolling reveals marks clipped by a strip or other local scroller.
      if (clippedWithinHost) r.el.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
      else if (delta) win.scrollBy({top:delta, behavior:'instant'});
      cursor = undefined;
      return true;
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
      if (best) best.rows = axes.map(([label, unit], i) => [label, shortNumber(best.a[i+2]+best.t*(best.b[i+2]-best.a[i+2])), unit]);
      return best;
    }
    function pick(e, p) {
      const fromKey = e.target.closest(keys);
      const linkedRecord = fromKey && owns(fromKey) && p.records.find(r=>linked(fromKey,r) && isVisible(r.el));
      const relationHit = e.target.closest('[data-va-relation][data-va-datum]');
      const relation = linkedRecord?.relationMark ? linkedRecord : relationHit && p.records.find(r=>r.el===relationHit && r.relationMark);
      if (relation && p.svg) {
        // Protect actual data paint, not the 40px proximity target. Compare
        // distances in screen space, including the four-pixel point halo.
        let closest, best = Infinity;
        for (const r of p.records) {
          if (r.relationMark || !isVisible(r.el)) continue;
          const el = r.el, pointMark = el.matches('circle,ellipse,.q-dot-mark');
          const matrix = el.getScreenCTM();
          if (!matrix) continue;
          const local = point(matrix.inverse(), e.clientX, e.clientY);
          if (pointMark && Number.isFinite(r.x) && Number.isFinite(r.y)) {
            const svgMatrix = p.svg.getScreenCTM();
            const a = point(svgMatrix,r.x,r.y), b = el.getBoundingClientRect();
            const d = Math.hypot(a.x-e.clientX,a.y-e.clientY);
            const radius = Math.max(b.width,b.height)/2;
            if (d <= radius+4 && d < best) { best=d; closest=r; }
          } else if (el instanceof win.SVGGeometryElement && el.isPointInFill(local) &&
            el.matches('rect')) {
            if (!closest) closest=r;
          }
        }
        if (closest) return closest;
      }
      if (linkedRecord && !(media && fromKey.matches('.im-region-hit'))) {
        if (p.svg && fromKey.ownerSVGElement===p.svg && linkedRecord.el.hasAttribute('data-va-trace')) {
          const anchor = fromKey.dataset.vaTraceAnchor?.split(' ').map(Number);
          linkedRecord.traceAt = tracePoint(linkedRecord, anchor ? {x:anchor[0],y:anchor[1]} :
            point(p.svg.getScreenCTM().inverse(), e.clientX, e.clientY));
          if (anchor && linkedRecord.traceAt) {
            const b=fromKey.getBBox();
            linkedRecord.traceAt.labelRadius=Math.max(12,Math.hypot(b.width/2,b.height/2)+4);
          }
        }
        return linkedRecord;
      }
      if (relation) return relation;
      if (direct || dedicated || !p.svg) {
        const target = e.target.closest('[data-va-datum], [data-va-part-datum]');
        const r = p.records.find(r => r.el === target);
        if (r || !p.svg || (direct && !p.svg.hasAttribute('data-va-proximity'))) return r;
        let nearest, best = 7;
        for (const r of p.records) if (r.route && isVisible(r.el)) {
          const m = r.el.getScreenCTM();
          if (!m) continue;
          for (let i = 1; i < r.route.length; i++) {
            const a = point(m, ...r.route[i - 1]), b = point(m, ...r.route[i]);
            const dx = b.x - a.x, dy = b.y - a.y;
            const t = clamp(((e.clientX - a.x) * dx + (e.clientY - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
            const d = Math.hypot(e.clientX - a.x - t * dx, e.clientY - a.y - t * dy);
            if (d < best) { best = d; nearest = r; }
          }
        }
        if (nearest || !p.svg.hasAttribute('data-va-proximity')) return nearest;
      }
      const m = p.svg.getScreenCTM();
      if (!m) return;
      const local = point(m.inverse(), e.clientX, e.clientY);
      if (media) {
        // The badge can be offset from the evidence. Nearby evidence points
        // and smaller containing regions beat a broad enclosing region.
        const nearby = p.records.filter(r=>r.feature && isVisible(r.el)).map(r=>{
          const a=point(m,...r.feature);
          return {r,d:Math.hypot(a.x-e.clientX,a.y-e.clientY)};
        }).filter(({r,d})=>d<=(r.featureRadius??18)).sort((a,b)=>a.d-b.d)[0];
        if (nearby) return nearby.r;
        const region = [...p.svg.querySelectorAll('.im-region-hit')].filter(el=>el.isPointInFill(local)).map(el=>{
          const b=el.getBBox(); return {key:el.dataset.vaLink,area:b.width*b.height};
        }).sort((a,b)=>a.area-b.area)[0];
        if (region) return p.records.find(r=>r.key===region.key);
      }
      const hinted = parts && p.surface.dataset.vaHit;
      let nearest, best = Infinity;
      for (const r of p.records) {
        if (r.relationMark || r.el.hasAttribute('hidden')) continue;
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
        const limit = 40;
        const matches = hinted !== undefined && hinted !== false && keyOf(r) === hinted;
        if (!hit && !geometryHit && !matches && distance > limit) continue;
        const score = (hit ? -1000 - (r.hitRank ?? 0) : geometryHit ? (r.geometry === 'stroke' ? -8 : 12) : at ? 8 : 0) + (geometryHit ? Math.min(6, distance/30) : Math.hypot(dx * (p.axis === 'y' ? .01 : 1), dy * (p.axis === 'x' ? .01 : 1)));
        // A mark's exact anchor wins over an enclosing region or tracer.
        const priority = matches ? -1100 : parts && distance < 2 && !at && !hit ? distance - 20 : score;
        if (priority < best) { best = priority; nearest = r; if (at) r.traceAt = at; }
      }
      return nearest ?? (linkedRecord || undefined);
    }
    function target(e) {
      if (!owns(e.target)) return [];
      const hitPlots = plots.filter(p => isVisible(p.surface) && (p.surface.contains(e.target) ||
        (media && p.svg?.hasAttribute('data-va-proximity') && p.svg.parentElement.contains(e.target))));
      if (e.target.closest(keys)) for (const p of plots) {
        if (!hitPlots.includes(p) && isVisible(p.surface)) hitPlots.push(p);
      }
      for (const p of hitPlots) {
        const r = pick(e, p);
        if (r) return [p, r];
      }
      return [];
    }
    let down;
    listen(host, 'pointerdown', e => { down = e.target.matches('canvas') ? [e.clientX, e.clientY] : null; });
    function move(e) {
      if (pinned || e.pointerType === 'touch' || (e.target.matches('canvas') && e.buttons)) return;
      const [p, next] = target(e);
      if (!next) { if (active && cursor) clear(); cursor = undefined; return; }
      cursor = { x: e.clientX, y: e.clientY };
      if (next !== active || next.traceAt || (!tip.hidden && overlaps(tip.getBoundingClientRect(), {left:cursor.x-9,right:cursor.x+9,top:cursor.y-9,bottom:cursor.y+9}))) show(p, next);
      else onScroll();
    }
    listen(host, 'pointermove', move);
    // Explicit surface dispatches do not bubble; trusted hosts can still
    // exercise the same geometry without going through an ancestor.
    for (const { surface } of plots) if (surface !== host) listen(surface, 'pointermove', e => { if (!e.bubbles) move(e); });
    listen(host, 'pointerleave', () => { if (!pinned && cursor) clear(); cursor = undefined; });
    listen(host, 'click', e => {
      if (e.button !== 0 || (down && Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>5)) return;
      const [p, next] = target(e);
      cursor = e.pointerType === 'touch' ? undefined : { x: e.clientX, y: e.clientY };
      pinned = !!next && !(pinned && next === active);
      if (pinned) {
        show(p, next, e.pointerType === 'touch');
      } else clear();
    });
    listen(host, 'va-inspection-reset', () => { pinned = false; cursor = undefined; clear(); });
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
      if (pinned && !host.contains(e.target)) { pinned = false; clear(); }
    });
    listen(host, 'focus', () => { if (!active) stage.hidden = false; });
    listen(host, 'blur', () => { if (!pinned) clear(); });
    listen(host, 'keydown', e => {
      if (e.target !== host || e.altKey || e.metaKey || e.ctrlKey) return;
      const entries = (allPlots ? plots.filter(p => isVisible(p.surface)) : [visible()].filter(Boolean))
        .flatMap(p => p.order.filter(r => isVisible(r.el)).map(r => ({ p, r })));
      const order = entries.map(({ r }) => r);
      if (!order.length) return;
      if (active?.cell && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
        const [col,row] = active.cell;
        const dx = Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
        const dy = Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
        const next = order.find(r=>r.cell?.[0]===col+dx && r.cell?.[1]===row+dy);
        e.preventDefault(); cursor=undefined; if (next) show(plot,next,true); return;
      }
      if (parts && active?.traceAt && e.shiftKey && ['ArrowLeft','ArrowRight'].includes(e.key)) {
        const data=traceCache.get(active);
        const samples=data.segments.flat();
        const t=active.traceAt.a[2]+active.traceAt.t*(active.traceAt.b[2]-active.traceAt.a[2]);
        const next=e.key==='ArrowRight' ? samples.find(a=>a[2]>t+1e-9) ?? samples.at(-1) : samples.slice().reverse().find(a=>a[2]<t-1e-9) ?? samples[0];
        active.traceAt={x:next[0],y:next[1],a:next,b:next,t:0,rows:data.axes.map(([label,unit],j)=>[label,shortNumber(next[j+2]),unit])};
        e.preventDefault(); cursor=undefined; show(plot,active,true); return;
      }
      const current = order.includes(active) ? active : undefined;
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
        next = candidates?.[0] ?? order[clamp(i + dir, 0, order.length - 1)];
      } else return;
      e.preventDefault(); cursor = undefined;
      show(entries.find(({ r }) => r === next).p, next, true);
    });
    function alignReadout() {
      if (bandFrame === host || !isVisible(host)) return;
      const content = host.getBoundingClientRect(), outer = bandFrame.getBoundingClientRect();
      const {paddingLeft,paddingRight} = win.getComputedStyle(bandFrame);
      const left = outer.left + bandFrame.clientLeft + parseFloat(paddingLeft);
      readout.style.marginLeft = `${left - content.left - host.clientLeft - parseFloat(win.getComputedStyle(host).paddingLeft)}px`;
      readout.style.width = `${bandFrame.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)}px`;
    }
    alignReadout();
    const observer = new win.ResizeObserver(() => {
      alignReadout();
      if (!active) return;
      const p = visible();
      if (isVisible(active.el) && isVisible(plot.surface)) show(plot, active);
      else if (p) {
        const replacement = active.key != null ? p.records.find(r => r.key === active.key) : p.records[active.i];
        if (replacement && isVisible(replacement.el)) show(p, replacement);
        else { pinned = false; clear(); }
      }
      else { pinned = false; clear(); }
    });
    observer.observe(host);
    cleanup.push(() => {
      observer.disconnect(); clear(); tip.remove(); readout.remove();
      for (const [k, v] of prior) if (v === null) host.removeAttribute(k); else host.setAttribute(k, v);
    });
  }
  return () => cleanup.splice(0).forEach(fn => fn());
}
