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
  const amount = ([, value, unit]) => `${value}${!unit || unit === '1' ? '' : unit === '%' ? '%' : ` ${unit}`}`;
  const reading = (r, includeName = true) => [includeName ? r.name : null, ...r.rows.map(row => `${row[0]}: ${amount(row)}`)].filter(Boolean).join(' · ');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const overlaps = (a, b, pad = 0) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  const point = (m, x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
  const cleanup = [];
  const containers = root.matches('[data-va-inspection]') ? [root] : [...root.querySelectorAll('[data-va-inspection]')];
  for (const host of containers) {
    const plots = [...host.querySelectorAll('svg[data-va-plot]')].filter(svg => svg.closest('[data-va-inspection]') === host).map(svg => {
      const records = [...svg.querySelectorAll('[data-va-datum]')].map((el, i) => ({ ...JSON.parse(el.dataset.vaDatum), el, i }));
      const order = records.slice().sort((a, b) => (a.order ?? a.x) - (b.order ?? b.x) || a.series - b.series || a.i - b.i);
      return { svg, records, order, axis: svg.dataset.vaPlot, crosshair: svg.dataset.vaCrosshair?.split(' ').map(Number), together: svg.hasAttribute('data-va-together') };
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
    stage.textContent = 'Use arrow keys to read individual values.';
    stage.hidden = true;
    host.append(stage, status, tip);
    const prior = new Map(['tabindex', 'role', 'aria-label', 'aria-description'].map(k => [k, host.getAttribute(k)]));
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', plots[0].svg.getAttribute('aria-label') || 'Inspect values');
    host.setAttribute('aria-description', 'Arrow keys read values. Home and End jump to the first and last value. Enter pins; Escape releases.');
    let plot, active, overlay, pinned = false, cursor;
    function clear() {
      if (active) active.el.removeAttribute('data-va-focused');
      active = undefined;
      overlay?.remove(); overlay = undefined;
      tip.hidden = true;
      status.textContent = '';
      stage.hidden = true;
      host.removeAttribute('data-va-pinned');
    }
    function label(text, x, y, anchor) {
      const el = shape('text', { x, y, 'text-anchor': anchor, class: 'va-inspect-axis-value' });
      el.textContent = text;
      overlay.append(el);
      return el;
    }
    function place(r, p, anchor, avoid) {
      const bounds = host.getBoundingClientRect();
      const mark = r.el.getBoundingClientRect();
      const expanded = cursor ? { left: cursor.x - 9, right: cursor.x + 9, top: cursor.y - 9, bottom: cursor.y + 9 } : null;
      const occupied = [status.getBoundingClientRect(), ...avoid, ...(expanded ? [expanded] : [])];
      function find() {
        const { width: w, height: h } = tip.getBoundingClientRect();
        const left = bounds.left + 2, right = bounds.right - w - 2, top = bounds.top + 2, bottom = bounds.bottom - h - 2;
        const cx = clamp(anchor.x - w / 2, left, right), cy = clamp(anchor.y - h / 2, top, bottom);
        const gap = 7;
        const above = mark.top - h - gap, below = mark.bottom + gap, west = mark.left - w - gap, east = mark.right + gap;
        const options = [[cx, above], [cx, below], [west, cy], [east, cy], [west, anchor.y - h - gap], [east, anchor.y - h - gap],
          [left, above], [right, above], [left, below], [right, below], [west, top], [east, top], [west, bottom], [east, bottom],
          [left, top], [right, top], [left, bottom], [right, bottom]];
        const valid = ([x, y]) => {
          if (x < left || x > right || y < top || y > bottom) return false;
          const box = { left:x, top:y, right:x+w, bottom:y+h };
          return !overlaps(box, mark, gap - .5) && !occupied.some(b => overlaps(box, b, 2));
        };
        const preferred = options.find(valid);
        if (preferred) return preferred;
        const xs = [left, cx, right, west, east, ...occupied.flatMap(b => [b.left - w - 3, b.right + 3])];
        const ys = [top, cy, bottom, above, below, ...occupied.flatMap(b => [b.top - h - 3, b.bottom + 3])];
        let d = Infinity, slot;
        for (const x of xs) for (const y of ys) {
          const distance = Math.hypot(x + w / 2 - anchor.x, y + h / 2 - anchor.y);
          if (distance < d && valid([x, y])) { slot = [x, y]; d = distance; }
        }
        return slot;
      }
      tip.style.inlineSize = '';
      let slot = find();
      if (!slot) for (const width of [220,185,155,126]) {
        if (width + 4 > bounds.width) continue;
        tip.style.inlineSize = `${width}px`;
        if ((slot = find())) break;
      }
      if (!slot) { tip.hidden = true; return; }
      tip.style.left = `${slot[0] - bounds.left}px`;
      tip.style.top = `${slot[1] - bounds.top}px`;
    }
    function show(p, r) {
      const ctm = p.svg.getScreenCTM();
      if (!ctm) return;
      const anchor = point(ctm, r.x, r.y);
      if (active && active !== r) active.el.removeAttribute('data-va-focused');
      plot = p; active = r;
      r.el.setAttribute('data-va-focused', '');
      host.toggleAttribute('data-va-pinned', pinned);
      overlay?.remove();
      overlay = shape('g', { class: 'va-inspect-overlay', 'aria-hidden': 'true' });
      p.svg.append(overlay);
      const avoid = [...p.svg.querySelectorAll('.va-axis text, .q-axis-title, [data-va-axis-label]')].map(el => (el.querySelector('bdi') ?? el).getBoundingClientRect());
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
      const matrix = ctm.inverse().multiply(r.el.getScreenCTM());
      for (const cls of ['va-inspect-halo', 'va-inspect-ring']) {
        const attrs = Object.fromEntries([...r.el.attributes].filter(a => /^(d|points|cx|cy|r|rx|ry|x|y|width|height|x1|x2|y1|y2)$/.test(a.name)).map(a => [a.name, a.value]));
        overlay.append(shape(r.el.localName, { ...attrs, class: cls, transform: `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})` }));
      }
      const head = make('div', 'va-inspect-heading');
      const swatch = make('span', 'va-inspect-swatch');
      if (r.hue) swatch.dataset.vaHue = r.hue;
      head.append(swatch, make('bdi', '', r.name));
      const peers = p.together ? p.records.filter(q => q.x === r.x && q.series !== r.series) : [];
      const compare = peers.length && peers.length < 4 ? peers : [];
      const row = (key, value) => {
        const node = make('div', 'va-inspect-row');
        node.append(make('bdi', '', key), make('bdi', '', value));
        return node;
      };
      tip.replaceChildren(head, ...r.rows.map(v => row(v[0], amount(v))), ...compare.map(q => row(q.name, amount(q.rows[1]))));
      const exact = [reading(r), ...compare.map(q => `${q.name}: ${amount(q.rows[1])}`)].join(' · ');
      if (status.textContent !== exact) status.textContent = exact;
      stage.hidden = true;
      tip.hidden = false;
      place(r, p, anchor, avoid);
    }
    function pick(e, p) {
      const m = p.svg.getScreenCTM();
      if (!m) return;
      const local = point(m.inverse(), e.clientX, e.clientY);
      let nearest, best = Infinity;
      for (const r of p.records) {
        const a = point(m, r.x, r.y);
        const dx = Math.abs(a.x - e.clientX), dy = Math.abs(a.y - e.clientY);
        const hit = r.hit && local.x >= r.hit[0] && local.y >= r.hit[1] && local.x < r.hit[2] && local.y < r.hit[3];
        // A true band hit takes precedence. For ordinary points the 40px
        // cutoff uses CSS-pixel distance, not the dominant-axis score.
        if (!hit && Math.hypot(dx, dy) > 40) continue;
        const score = (hit ? -1000 : 0) + Math.hypot(dx * (p.axis === 'y' ? .01 : 1), dy * (p.axis === 'x' ? .01 : 1));
        if (score < best) { best = score; nearest = r; }
      }
      return nearest;
    }
    for (const p of plots) {
      listen(p.svg, 'pointermove', e => {
        if (pinned || e.pointerType === 'touch') return;
        cursor = { x: e.clientX, y: e.clientY };
        const next = pick(e, p);
        if (!next) { if (active) clear(); return; }
        if (next !== active || tip.hidden || overlaps(tip.getBoundingClientRect(), {left:cursor.x-9,right:cursor.x+9,top:cursor.y-9,bottom:cursor.y+9})) show(p, next);
      });
      listen(p.svg, 'pointerleave', () => { cursor = undefined; if (!pinned) clear(); });
      listen(p.svg, 'click', e => {
        if (e.button !== 0) return;
        const next = pick(e, p);
        cursor = e.pointerType === 'touch' ? undefined : { x: e.clientX, y: e.clientY };
        pinned = !!next && !(pinned && next === active);
        if (pinned) show(p, next); else clear();
      });
    }
    listen(doc, 'pointerdown', e => {
      if (pinned && !plots.some(p => p.svg.contains(e.target))) { pinned = false; clear(); }
    });
    listen(host, 'focus', () => { if (!active) stage.hidden = false; });
    listen(host, 'blur', () => { if (!pinned) clear(); });
    listen(host, 'keydown', e => {
      if (e.target !== host || e.altKey || e.metaKey || e.ctrlKey) return;
      const p = visible();
      if (!p) return;
      const { order } = p;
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
