/* Classic-script DOM runtime. Mount a host-prepared RuntimeSpec, never raw author JSON. */
(() => {
  'use strict';
  const K = globalThis.VisualAidKernelV1;
  const el = (name, cls, text) => {
    const node = document.createElement(name);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const append = (parent, ...children) => { parent.append(...children); return parent; };
  const button = text => { const b = el('button', '', text); b.type = 'button'; return b; };
  const disclosure = (label, content) => append(el('details', 'vax-description'), el('summary', '', label), content);
  const units = (label, unit) => `${label} (${unit === '1' ? 'unitless' : unit})`;
  const exact = (n, unit) => unit === '$' ? `$${n}` : `${n}${unit === '1' ? '' : ` ${unit}`}`;
  const numberText = (result, unit, unitOne = unit) => result.exact ? exact(result.value, result.value === 1 ? unitOne : unit) : `≈ ${exact(Number(result.value.toPrecision(6)), unit)}`;
  function valueText(result, unit) {
    if (result.kind === 'finite') return numberText(result, unit);
    if (result.kind === 'hole') return `Undefined here; limit ${numberText({ value: result.limit, exact: result.exact }, unit)}`;
    return `Undefined here; approaches ${result.left} from the left and ${result.right} from the right`;
  }
  function figure(tag, title, description, visual, alternative) {
    const f = append(el('figure', 'vax-figure'), el('p', 'vax-pill', tag), visual, append(el('figcaption'), el('strong', '', `${title}. `), description));
    if (alternative) f.append(alternative);
    return f;
  }
  let cutawayId = 0;
  function linkedStrata(root, v, spec, layers) {
    const id = `vax-cutaway-${++cutawayId}`;
    const art = svg('svg', { 'aria-hidden': 'true', viewBox: `0 0 440 ${16 + layers.reduce((h, l) => h + (l.fill ? 94 : 20), 0)}`, class: 'vax-bin' });
    const defs = svg('defs', {}), walls = svg('path', { class: 'vax-bin-walls' });
    art.append(defs);
    const bands = layers.map(l => {
      const pattern = svg('pattern', { id: `${id}-${l.id}`, width: 10, height: 10, patternUnits: 'userSpaceOnUse' });
      pattern.append(svg('rect', { width: 10, height: 10, class: 'vax-bin-field' }), l.pattern === 'dots' ? svg('circle', { cx: 5, cy: 5, r: 1.7, class: 'vax-bin-dot' }) :
        svg('path', { d: l.pattern === 'cross' ? 'M0 0L10 10M10 0L0 10' : 'M0 10L10 0', class: 'vax-bin-hatch' }));
      defs.append(pattern);
      const band = svg('rect', { x: 10, width: 420, fill: `url(#${id}-${l.id})`, 'data-layer': l.id });
      art.append(band); return band;
    });
    art.append(walls);
    const amounts = layers.map(l => {
      if (!l.fill) return null;
      const span = el('span', 'vax-layer-amount'); span.setAttribute('role', 'status'); return span;
    });
    const layersText = append(el('ol', 'vax-layer-key'), ...layers.map((l, i) => {
      const li = append(el('li'), el('strong', '', l.label), el('span', '', l.detail));
      if (amounts[i]) li.append(amounts[i]);
      return li;
    }));
    const canvas = el('div', spec.allowVisuals ? 'vax-canvas vax-cutaway' : '');
    if (spec.allowVisuals) canvas.append(art);
    canvas.append(el('p', 'vax-section-label', 'Layers from top to bottom'), layersText);
    root.append(figure('Schematic · not to scale', v.title, v.description, canvas));
    return values => {
      let y = 8;
      for (const [i, l] of layers.entries()) {
        let height = 20;
        if (l.fill) {
          const { value, max, unit, unitOne } = l.fill, result = K.readout(value, values);
          height = 94 * Math.max(0, Math.min(1, result.value / max));
          const limit = result.value < 0 ? ' · negative amount has no band' : result.value > max ? ' · band capped at the schematic maximum' : '';
          const label = `${numberText(result, unit, unitOne)}${limit}`;
          if (amounts[i].textContent !== label) amounts[i].textContent = label;
        }
        bands[i].setAttribute('y', y); bands[i].setAttribute('height', height); y += height;
      }
      walls.setAttribute('d', `M10 5V${y}H430V5`);
    };
  }
  function strata(root, v, spec) {
    const layers = [...v.layers].reverse();
    if (layers.some(l => l.fill)) return linkedStrata(root, v, spec, layers);
    const elements = layers.map(l => append(el('li', `vax-layer vax-${l.pattern}`), append(el('div', 'vax-layer-copy'), el('strong', '', l.label), el('span', '', l.detail))));
    const list = append(el('ol', spec.allowVisuals ? 'vax-section' : ''), ...elements);
    const caption = el('p', 'vax-section-label', `${v.title} · top to bottom`);
    root.append(figure('Schematic', v.title, v.description, append(el('div', spec.allowVisuals ? 'vax-canvas vax-cutaway' : ''), caption, list)));
  }
  function joinedFlow(root, v, spec, nodes) {
    const map = el('div', 'vax-canvas vax-flow vax-joined'); map.setAttribute('aria-hidden', 'true');
    const inputs = el('div', 'vax-inputs');
    const card = id => append(el('div', 'vax-node'), el('strong', '', nodes.get(id).label), el('span', '', nodes.get(id).detail));
    const arrow = label => append(el('div', 'vax-down vax-edge'), el('span', '', label), el('span', 'vax-arrow', '↓'));
    const words = el('div'), branches = [];
    const describe = (from, edge) => el('li', '', `${nodes.get(from).label} → ${nodes.get(edge.to).label}: ${edge.label}.`);
    let tail = [];
    for (const r of v.routes) {
      const j = r.edges.findIndex(e => e.to === v.join);
      if (r.edges.length > j + 1) tail = r.edges.slice(j + 1);
      const lane = append(el('div', 'vax-input'), el('p', 'vax-subtitle', r.label), card(r.start));
      const list = append(el('ol'), el('li', '', `${nodes.get(r.start).label}: ${nodes.get(r.start).detail}`));
      let from = r.start;
      for (const e of r.edges.slice(0, j+1)) {
        const link = arrow(e.label);
        if (e.to === v.join) link.lastChild.remove(); // Draw a common connector below the lanes.
        lane.append(link);
        list.append(describe(from, e));
        if (e.to !== v.join) {
          lane.append(card(e.to)); list.append(el('li', '', nodes.get(e.to).detail));
        }
        from = e.to;
      }
      const word = append(el('section'), el('p', 'vax-subtitle', r.label), list);
      inputs.append(lane); words.append(word); branches.push({ r, lane, word });
    }
    const shared = append(el('div', 'vax-join-tail'), el('div', 'vax-join-arrow vax-arrow', '↓'), card(v.join));
    const sharedWords = append(el('section'), el('p', 'vax-subtitle', `Shared stage · ${nodes.get(v.join).label}`), el('p', '', nodes.get(v.join).detail));
    let from = v.join;
    for (const e of tail) {
      shared.append(arrow(e.label), card(e.to));
      sharedWords.append(el('p', '', describe(from, e).textContent + ` ${nodes.get(e.to).detail}`)); from = e.to;
    }
    map.append(inputs, shared); words.append(sharedWords);
    const status = el('p', 'vax-muted'); status.setAttribute('role', 'status');
    root.append(figure('Process map', v.title, v.description, spec.allowVisuals ? map : words, spec.allowVisuals ? disclosure('Read the paths in words', words) : null));
    if (v.selector && spec.interactive) root.append(status);
    return values => {
      const selected = spec.interactive && values[v.selector];
      for (const { r, lane, word } of branches) {
        lane.classList.toggle('vax-emphasis', selected === r.id);
        word.classList.toggle('vax-emphasis', selected === r.id);
      }
      const route = v.routes.find(r => r.id === selected);
      status.textContent = route ? `Tracing ${route.label}. Other inputs stay in view.` : 'Showing all inputs to the shared stage.';
    };
  }
  function flow(root, v, spec) {
    const nodes = new Map(v.nodes.map(n => [n.id, n]));
    if (v.join) return joinedFlow(root, v, spec, nodes);
    const wrap = el('div', spec.allowVisuals ? 'vax-canvas vax-flow' : 'vax-flow-text');
    const routes = new Map();
    for (const r of v.routes) {
      const path = el('ol', 'vax-path');
      const steps = [[r.start, null], ...r.edges.map(e => [e.to, e.label])];
      for (const [key, edge] of steps) {
        const n = nodes.get(key);
        const li = el('li', 'vax-step');
        if (edge) {
          const from = nodes.get(steps[path.children.length - 1][0]);
          const arrow = el('span', 'vax-arrow', '→'); arrow.setAttribute('aria-hidden', 'true');
          li.append(append(el('div', 'vax-edge'), el('span', 'vax-sr', `${from.label} to ${n.label}: `), edge, arrow));
        }
        li.append(append(el('div', 'vax-node'), el('strong', '', n.label), el('span', '', n.detail)));
        path.append(li);
      }
      const route = append(el('section', 'vax-route'), el('p', 'vax-subtitle', r.label), path);
      routes.set(r.id, route); wrap.append(route);
    }
    const desc = el('div'); const wordRoutes = new Map();
    for (const r of v.routes) {
      let key = r.start;
      const route = append(el('section'), el('p', 'vax-subtitle', r.label), append(el('ol'), ...r.edges.map(e => {
        const a = nodes.get(key), b = nodes.get(e.to); key = e.to;
        return el('li', '', `${a.label} (${a.detail}) → ${b.label} (${b.detail}): ${e.label}.`);
      })));
      wordRoutes.set(r.id, route); desc.append(route);
    }
    if (spec.allowVisuals) wrap.setAttribute('aria-hidden', 'true');
    root.append(figure('Process map', v.title, v.description, spec.allowVisuals ? wrap : desc, spec.allowVisuals ? disclosure('Read the paths in words', desc) : null));
    const status = el('p', 'vax-sr'); status.setAttribute('role', 'status'); root.append(status);
    return values => {
      const selected = spec.interactive && values[v.selector] || 'all';
      for (const collection of [routes, wordRoutes]) for (const [id, route] of collection) route.hidden = selected !== 'all' && selected !== id;
      if (v.selector && spec.interactive) status.textContent = `Showing ${v.routes.find(r => r.id === selected)?.label ?? 'all paths'}.`;
    };
  }
  const svg = (tag, attrs, text) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, value);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  // Choose actual grid coordinates (not rounded labels for different coordinates).
  const micro = n => Math.round(n * 1e6);
  function gridSamples(a, b, divisions, step = .000001, origin = a) {
    const start = micro(origin), stride = micro(step), lo = Math.ceil((micro(a) - start) / stride), hi = Math.floor((micro(b) - start) / stride);
    return [...new Set(Array.from({ length: divisions + 1 }, (_, i) => (start + (lo + Math.round((hi - lo) * i / divisions)) * stride) / 1e6))];
  }
  // Piecewise sampling. The gap is geometric only; the kernel never snaps to a singularity.
  // Clip line segments rather than pinning off-scale values to the boundary.
  function segments(sample, axis, yrange, pole, singular) {
    const [min, max] = axis; const [low, high] = yrange;
    const gap = singular?.kind === 'pole' ? Math.max((max - min) * 1e-8, Math.abs(pole) * Number.EPSILON) : 0;
    const ranges = pole >= min && pole <= max ? [[min, pole - gap], [pole + gap, max]] : [axis];
    const clipped = [];
    for (const [a, b] of ranges.filter(([a, b]) => b > a)) {
      const samples = Array.from({ length: 181 }, (_, i) => {
        const x = i === 180 ? b : a + (b - a) * i / 180;
        const result = sample(x);
        return [x, result.kind === 'hole' ? result.limit : result.value];
      });
      let run = null;
      for (let i = 1; i < samples.length; i++) {
        const [x, y] = samples[i - 1], [xx, yy] = samples[i];
        if (!Number.isFinite(y) || !Number.isFinite(yy) || Math.max(y, yy) < low || Math.min(y, yy) > high) { run = null; continue; }
        const clamp = n => Math.max(low, Math.min(high, n));
        const point = (t, v) => v === clamp(v) ? [t, v] : [x + (xx - x) * ((clamp(v) - y) / (yy - y)), clamp(v)];
        if (!run) { run = [point(x, y)]; clipped.push(run); }
        run.push(point(xx, yy));
        if (yy !== clamp(yy)) run = null;
      }
    }
    return clipped;
  }
  function curve(root, v, spec, cleanup) {
    const graph = svg('svg', { 'aria-hidden': 'true', class: 'vax-plot' });
    const xAxis = units(v.x.label, v.x.unit), yAxis = units(v.y.label, v.y.unit);
    const key = el('p', 'vax-muted vax-plot-key');
    const canvas = append(el('div', 'vax-canvas vax-graph'), el('p', 'vax-y-axis', yAxis), graph, el('p', 'vax-x-axis', xAxis), key);
    const slider = spec.parameters.find(p => p.id === v.cursor);
    const live = el('dl', 'vax-live'); live.setAttribute('aria-live', 'polite'); live.setAttribute('aria-atomic', 'true');
    const table = el('table', 'vax-table');
    table.append(el('caption', '', 'Model samples at the current settings (≈ means rounded; not measurements)'), append(el('thead'), append(el('tr'), ...[xAxis, ...v.series.map(s => units(s.label, v.y.unit))].map(t => { const n = el('th', '', t); n.scope = 'col'; return n; }))));
    const body = el('tbody'); table.append(body);
    const wrapper = el('div');
    if (spec.allowVisuals) wrapper.append(canvas);
    wrapper.append(live);
    if (!spec.allowVisuals) wrapper.append(table);
    root.append(figure('Illustrative model · not measured data', v.title, v.limits, wrapper, spec.allowVisuals ? disclosure('Read the values as a table', table) : null));
    let last;
    function draw(values) {
      const width = Math.floor(graph.clientWidth);
      if (width <= 0) return;
      const height = width < 400 ? 220 : 284;
      graph.setAttribute('viewBox', `0 0 ${width} ${height}`);
      const [a, b] = v.x.domain, [c, d] = v.y.domain;
      const traces = v.series.map(s => {
        const sample = K.prepareCurve(s, values), pole = s.pole === undefined ? NaN : K.calculate(s.pole, values);
        return { s, sample, pole, singular: Number.isFinite(pole) ? sample(pole) : null };
      });
      const labelled = traces.filter(({ s, pole, singular }) => s.poleLabel && pole >= a && pole <= b && singular.kind === 'pole');
      const top = 15 + 18 * labelled.length, bottom = height - 31;
      const xt = gridSamples(a, b, width < 380 ? 3 : 5, slider.step, slider.min);
      const yt = gridSamples(c, d, 4);
      // Measure these exact labels, reserving axis gutters and omitting crowded inner labels.
      const measure = svg('text', { visibility: 'hidden' }); graph.append(measure);
      const len = v => { measure.textContent = v; return measure.getComputedTextLength(); };
      const xWidths = xt.map(len), yWidths = yt.map(len);
      const left = Math.max(width < 325 ? 50 : 64, 8 + Math.max(...yWidths), 4 + xWidths[0] / 2);
      const right = width - Math.max(16, 4 + xWidths.at(-1) / 2);
      const X = x => left + (x - a) / (b - a) * (right - left);
      const Y = y => bottom - (y - c) / (d - c) * (bottom - top);
      const nodes = [];
      let lastEnd = -Infinity;
      for (const [i, value] of xt.entries()) {
        const x = X(value), half = xWidths[i] / 2;
        const lastStart = X(xt.at(-1)) - xWidths.at(-1) / 2;
        if (i && (x - half < lastEnd + 5 || (i < xt.length - 1 && x + half + 5 > lastStart))) continue;
        nodes.push(svg('line', { x1: x, x2: x, y1: top, y2: bottom, class: 'vax-grid' }), svg('text', { x, y: bottom + 22, 'text-anchor': 'middle', 'data-x-tick': value }, String(value)));
        lastEnd = x + half;
      }
      for (const value of yt) {
        const y = Y(value);
        nodes.push(svg('line', { x1: left, x2: right, y1: y, y2: y, class: value === 0 ? 'vax-axis' : 'vax-grid' }), svg('text', { x: left - 7, y: y + 4, 'text-anchor': 'end', 'data-y-tick': value }, String(value)));
      }
      nodes.push(svg('path', { d: `M${left} ${top}V${bottom}H${right}`, class: 'vax-axis' }));
      const cursor = values[v.cursor], x = X(cursor);
      nodes.push(svg('line', { x1: x, x2: x, y1: top, y2: bottom, class: 'vax-cursor' }));
      let hasPole = false;
      const poleNames = [];
      for (const [i, { s, sample, pole, singular }] of traces.entries()) {
        const inside = pole >= a && pole <= b;
        if (inside && singular.kind === 'pole') {
          hasPole = true;
          nodes.push(svg('line', { x1: X(pole), x2: X(pole), y1: top, y2: bottom, class: 'vax-pole', 'data-pole': pole }));
          if (s.poleLabel) {
            const label = `${s.poleLabel} = ${exact(pole, v.x.unit)}`;
            poleNames.push(label);
            measure.setAttribute('class', 'vax-pole-label');
            const w = len(label);
            measure.removeAttribute('class');
            if (w + 4 <= width) {
              const anchor = Math.max(2, Math.min(width - w - 2, X(pole) - w / 2));
              nodes.push(svg('text', { x: anchor, y: 14 + 18 * labelled.findIndex(t => t.s === s), class: 'vax-pole-label' }, label));
            }
          }
        }
        for (const run of segments(sample, v.x.domain, v.y.domain, pole, singular)) nodes.push(svg('polyline', { points: run.map(([x, y]) => `${X(x)},${Y(y)}`).join(' '), class: `vax-series vax-series-${i}`, 'data-series': s.id }));
        if (inside && singular.kind === 'hole' && singular.limit >= c && singular.limit <= d) nodes.push(svg('circle', { cx: X(pole), cy: Y(singular.limit), r: 5, class: `vax-hole vax-series-${i}` }));
        const out = sample(cursor);
        if (out.kind === 'finite' && out.value >= c && out.value <= d) nodes.push(svg('circle', { cx: x, cy: Y(out.value), r: 5, class: `vax-marker vax-series-${i}`, 'data-point': s.id }));
      }
      nodes.push(svg('path', { d: `M${x-5} ${bottom+9}L${x} ${bottom+2}L${x+5} ${bottom+9}Z`, class: 'vax-cursor-tip' }));
      graph.replaceChildren(...nodes);
      const name = poleNames.length ? ` (${poleNames.join('; ')})` : '';
      key.textContent = `Triangle: current input.${hasPole ? ` Dashed line: vertical asymptote${name}.` : ''}`;
    }
    if (spec.allowVisuals) {
      const observer = new ResizeObserver(() => { if (last && graph.clientWidth) draw(last); });
      observer.observe(graph); cleanup.push(() => observer.disconnect());
    }
    return values => {
      last = values;
      const x = values[v.cursor];
      const rows = [[xAxis, exact(x, v.x.unit)]];
      for (const [i, s] of v.series.entries()) {
        const result = K.evaluateCurve(s, x, values);
        const outside = result.kind === 'finite' && (result.value < v.y.domain[0] || result.value > v.y.domain[1]);
        const label = append(el('dt'), el('span', `vax-swatch vax-series-${i}`), s.label);
        rows.push([label, valueText(result, v.y.unit) + (outside ? ' · outside plot' : '')]);
      }
      live.replaceChildren(...rows.flatMap(([label, value]) => [typeof label === 'string' ? el('dt', '', label) : label, el('dd', '', value)]));
      const [a, b] = v.x.domain;
      const samples = [...new Set([...gridSamples(a, b, 4), x, ...v.series.filter(s => s.pole !== undefined).map(s => K.calculate(s.pole, values)).filter(n => n >= a && n <= b)])].sort((a, b) => a - b);
      body.replaceChildren(...samples.map(n => append(el('tr'), el('th', '', exact(n, v.x.unit)), ...v.series.map(s => el('td', '', valueText(K.evaluateCurve(s, n, values), v.y.unit))))));
      if (spec.allowVisuals) draw(values);
    };
  }
  function mount(root, input, options = {}) {
    if (!K || input?.version !== 1 || !Array.isArray(input.rows)) throw new TypeError('Expected a host-prepared Explainer v1 spec and the v1 kernel.');
    const spec = structuredClone(input);
    const renderers = new Map((options.extensions ?? []).map(e => [e.type, e]));
    for (const b of spec.rows.flat().filter(b => b.revision)) {
      const r = renderers.get(b.type);
      if (!r || r.revision !== b.revision || typeof r.mount !== 'function') throw new TypeError(`Missing trusted renderer for ${b.type}:${b.revision}.`);
    }
    const cleanup = [];
    const updates = [];
    let state = K.restoreState(spec, options.state), destroyed = false, mounted = false;
    const rootNode = el('section', 'vax');
    const content = el('div', 'vax-composition'); content.hidden = !!spec.exercise;
    const predictionText = el('p');
    const predictionReadback = disclosure('Read your prediction', predictionText); predictionReadback.hidden = true;
    const gate = el('div', 'vax-gate');
    const after = el('div', 'vax-after'); after.hidden = true;
    const status = el('p', 'vax-status'); status.setAttribute('role', 'status');
    const modelHolder = el('div');
    const snapshot = () => structuredClone(state);
    const notify = (type, extra = {}) => options.onEvent?.({ version: 1, type, aid: spec.id, key: spec.key, ...extra });
    function send(action) {
      if (destroyed) return;
      const current = K.transition(spec, state, action);
      if (current === state) return;
      state = current;
      if (action.type !== 'explain') refresh();
      // Persistence is a separate host callback. Follow-up never includes learner text.
      options.onState?.(snapshot());
      notify(action.type, { parameters: structuredClone(state.parameters), practice: K.practice(spec, state) });
    }
    const hint = spec.hint && (() => {
      const text = el('p');
      const hint = disclosure('Optional hint', text); hint.classList.add('vax-hint');
      hint.addEventListener('toggle', () => { if (hint.open) { text.textContent = spec.hint; send({ type: 'hint' }); } });
      return hint;
    })();
    function control(root, id) {
      const p = spec.parameters.find(p => p.id === id);
      const numeric = p.kind === 'range', slider = numeric && p.presentation !== 'choices';
      const label = el('label', 'vax-control');
      label.append(el('span', '', slider ? units(p.label, p.unit) : p.label));
      const field = el(slider ? 'input' : 'select');
      const out = el('span', 'vax-control-value'); out.setAttribute('aria-hidden', 'true');
      if (slider) Object.assign(field, { type: 'range', min: p.min, max: p.max, step: p.step });
      else {
        const choices = numeric ? gridSamples(p.min, p.max, 5, p.step, p.min).map(value => ({ value, label: exact(value, value === 1 ? p.unitOne ?? p.unit : p.unit) })) : p.options;
        for (const o of choices) { const option = el('option', '', o.label); option.value = o.value; field.append(option); }
      }
      field.addEventListener(slider ? 'input' : 'change', () => send({ type: 'set', id, value: slider ? field.valueAsNumber : numeric ? Number(field.value) : field.value }));
      if (spec.interactive) label.append(field);
      if (slider && spec.interactive) label.append(out);
      if (spec.interactive) root.append(label);
      return values => {
        field.value = values[id]; out.textContent = slider ? exact(values[id], values[id] === 1 ? p.unitOne ?? p.unit : p.unit) : '';
        if (slider) field.setAttribute('aria-valuetext', out.textContent);
      };
    }
    function renderBlocks() {
      if (mounted) return;
      mounted = true;
      for (const row of spec.rows) {
        const container = el('div', row.every(b => b.type === 'control') ? 'vax-row vax-controls' : 'vax-row');
        content.append(container);
        for (const b of row) {
          if (b.type === 'control' && !spec.interactive) continue;
          const item = el('div', 'vax-block'); container.append(item);
          let update;
          if (b.type === 'strata') update = strata(item, b.value, spec);
          else if (b.type === 'flow') update = flow(item, b.value, spec);
          else if (b.type === 'curve') update = curve(item, b.value, spec, cleanup);
          else if (b.type === 'control') update = control(item, b.param);
          else if (b.type === 'text') item.append(el('p', 'vax-statement', b.value));
          else if (b.type === 'readout') {
            const list = el('dl', 'vax-live'); list.setAttribute('aria-live', 'polite'); list.setAttribute('aria-atomic', 'true');
            item.append(el('p', 'vax-subtitle', b.value.title), list);
            update = values => list.replaceChildren(...b.value.metrics.flatMap(m => [el('dt', '', m.label), el('dd', '', numberText(K.readout(m.value, values), m.unit, m.unitOne))]));
          } else if (b.type === 'follow-up') {
            if (options.onEvent && spec.interactive) {
              const ask = button('Ask about this setup');
              ask.addEventListener('click', () => notify('follow-up', { parameters: structuredClone(state.parameters) }));
              item.append(ask);
            }
          } else if (b.revision) {
            const ext = renderers.get(b.type).mount(item, structuredClone(b.value), Object.freeze({ visual: spec.allowVisuals }));
            if (ext?.update) update = values => ext.update(structuredClone(values));
            if (ext?.destroy) cleanup.push(() => ext.destroy());
          }
          if (update) updates.push(update);
        }
      }
      if (spec.interactive && spec.rows.flat().some(b => b.type === 'control')) {
        const reset = button('Reset controls');
        reset.addEventListener('click', () => { send({ type: 'reset' }); });
        content.append(reset);
      }
      if (spec.scope.length || spec.refs.length) {
        const detail = el('div');
        if (spec.scope.includes('illustrative')) detail.append(el('p', '', 'Includes a schematic or illustrative model. It is not observational evidence.'));
        if (spec.refs.length) detail.append(el('p', '', 'References selected by the lesson host. A binding is not independent verification.'), append(el('ul'), ...spec.refs.map(r => {
          const n = r.url ? el('a', '', r.label) : el('span', '', r.label);
          if (r.url) { n.href = r.url; n.rel = 'noreferrer'; }
          return append(el('li'), n, ` — ${r.locator}`);
        })));
        rootNode.append(disclosure('Sources and scope', detail));
      }
    }
    function refresh() {
      if (K.ready(spec, state)) {
        content.hidden = false;
        if (spec.exercise) {
          gate.hidden = true;
          predictionReadback.hidden = state.prediction.kind === 'skip';
          predictionText.textContent = state.prediction.text;
          status.textContent = state.prediction.kind === 'skip' ? 'Exploring without a prediction. Nothing is graded.' : `Prediction saved for this aid · ${K.practice(spec, state).condition}. Nothing is graded.`;
        }
        renderBlocks();
        for (const update of updates) update(state.parameters);
        after.hidden = !(spec.exercise && state.changed);
        if (state.modelNoteRead && !modelHolder.childElementCount) modelHolder.append(el('p', 'vax-model-note', spec.exercise.note));
      }
    }
    if (spec.exercise) {
      const input = el('textarea'); input.maxLength = 800; input.required = true; input.rows = 2;
      const record = el('button', 'vax-primary', 'Record prediction'); record.type = 'submit';
      const skip = button('Skip prediction');
      const form = append(el('form', 'vax-do'), el('h3', '', '1. Predict'), append(el('label'), spec.exercise.prediction, input), append(el('div', 'vax-actions'), record, skip));
      const predict = action => {
        if (hint?.open) send({ type: 'hint' });
        send(action);
        if (state.prediction !== null) { status.tabIndex = -1; status.focus(); }
      };
      form.addEventListener('submit', e => { e.preventDefault(); if (input.value.trim()) predict({ type: 'predict', text: input.value }); });
      skip.addEventListener('click', () => predict({ type: 'skip' })); gate.append(form);
      const explanation = el('textarea'); explanation.rows = 3; explanation.maxLength = 800; explanation.value = state.explanation;
      explanation.addEventListener('input', () => send({ type: 'explain', text: explanation.value }));
      const notes = button('Read the model explanation');
      notes.addEventListener('click', () => { send({ type: 'model-note' }); modelHolder.tabIndex = -1; modelHolder.focus(); });
      after.append(el('h3', '', '3. Explain'), append(el('label'), spec.exercise.explain, explanation), el('p', 'vax-muted', 'Your explanation stays with this aid. It is not graded.'), notes, modelHolder);
      content.append(el('h3', '', '2. Change and observe'));
    }
    if (hint && spec.supportFirst) rootNode.append(hint);
    if (spec.exercise) rootNode.append(gate, status, predictionReadback);
    rootNode.append(content, after);
    if (hint && !spec.supportFirst) rootNode.append(hint);
    root.replaceChildren(rootNode);
    refresh();
    return Object.freeze({ snapshot, destroy() { destroyed = true; for (const stop of cleanup) stop(); rootNode.remove(); } });
  }
  globalThis.VisualAidExplainerV1 = Object.freeze({ version: 1, mount });
})();
