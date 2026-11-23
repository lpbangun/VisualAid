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
  const short = n => String(Number(n.toPrecision(4)));
  function valueText(result, unit) {
    if (result.kind === 'finite') return exact(result.value, unit);
    if (result.kind === 'hole') return `Undefined here; limit ${exact(result.limit, unit)}`;
    return `Undefined here; approaches ${result.left} from the left and ${result.right} from the right`;
  }
  function figure(tag, title, description, visual, alternative) {
    const f = append(el('figure', 'vax-figure'), el('p', 'vax-pill', tag), visual, append(el('figcaption'), el('strong', '', `${title}. `), description));
    if (alternative) f.append(alternative);
    return f;
  }
  function strata(root, v, spec) {
    const layers = [...v.layers].reverse();
    const elements = layers.map(l => append(el('li', `vax-layer vax-${l.pattern}`), append(el('div', 'vax-layer-copy'), el('strong', '', l.label), el('span', '', l.detail))));
    const list = append(el('ol', spec.allowVisuals ? 'vax-section' : ''), ...elements);
    const caption = el('p', 'vax-section-label', `${v.title} · top to bottom`);
    root.append(figure('Schematic', v.title, v.description, append(el('div', spec.allowVisuals ? 'vax-canvas vax-cutaway' : ''), caption, list)));
  }
  function flow(root, v, spec) {
    const nodes = new Map(v.nodes.map(n => [n.id, n]));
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
  // Piecewise sampling. Split at the actual pole even when it falls between sample points.
  // Clip line segments in data space, rather than pinning off-scale values to the boundary.
  function segments(series, axis, yrange, values) {
    const [min, max] = axis; const [low, high] = yrange;
    const pole = series.pole === undefined ? NaN : K.calculate(series.pole, values);
    const epsilon = (max - min) * 1e-8;
    const ranges = pole >= min && pole <= max ? [[min, pole - epsilon], [pole + epsilon, max]] : [axis];
    const clipped = [];
    for (const [a, b] of ranges.filter(([a, b]) => b > a)) {
      const samples = Array.from({ length: 181 }, (_, i) => {
        const x = i === 180 ? b : a + (b - a) * i / 180;
        return [x, K.evaluateCurve(series, x, values).value];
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
    const canvas = append(el('div', 'vax-canvas vax-graph'), el('p', 'vax-y-axis', yAxis), graph, el('p', 'vax-x-axis', xAxis));
    const live = el('dl', 'vax-live'); live.setAttribute('aria-live', 'polite'); live.setAttribute('aria-atomic', 'true');
    const table = el('table', 'vax-table');
    table.append(el('caption', '', 'Model samples at the current settings (not measurements)'), append(el('thead'), append(el('tr'), ...[xAxis, ...v.series.map(s => units(s.label, v.y.unit))].map(t => { const n = el('th', '', t); n.scope = 'col'; return n; }))));
    const body = el('tbody'); table.append(body);
    const wrapper = el('div');
    if (spec.allowVisuals) wrapper.append(canvas);
    wrapper.append(live);
    if (!spec.allowVisuals) wrapper.append(table);
    root.append(figure('Illustrative model · not measured data', v.title, v.limits, wrapper, spec.allowVisuals ? disclosure('Read the values as a table', table) : null));
    let last;
    function draw(values) {
      const width = Math.max(240, Math.floor(graph.clientWidth));
      const height = width < 400 ? 220 : 284;
      const left = width < 325 ? 50 : 64, right = width - 16, top = 15, bottom = height - 31;
      graph.setAttribute('viewBox', `0 0 ${width} ${height}`);
      const [a, b] = v.x.domain, [c, d] = v.y.domain;
      const X = x => left + (x - a) / (b - a) * (right - left);
      const Y = y => bottom - (y - c) / (d - c) * (bottom - top);
      const n = width < 380 ? 3 : 5;
      const nodes = [];
      for (let i = 0; i <= n; i++) {
        const value = a + (b - a) * i / n, x = X(value);
        nodes.push(svg('line', { x1: x, x2: x, y1: top, y2: bottom, class: 'vax-grid' }), svg('text', { x, y: bottom + 22, 'text-anchor': 'middle' }, short(value)));
      }
      for (let i = 0; i <= 4; i++) {
        const value = c + (d - c) * i / 4, y = Y(value);
        nodes.push(svg('line', { x1: left, x2: right, y1: y, y2: y, class: value === 0 ? 'vax-axis' : 'vax-grid' }), svg('text', { x: left - 7, y: y + 4, 'text-anchor': 'end' }, short(value)));
      }
      nodes.push(svg('path', { d: `M${left} ${top}V${bottom}H${right}`, class: 'vax-axis' }));
      const cursor = values[v.cursor];
      nodes.push(svg('line', { x1: X(cursor), x2: X(cursor), y1: top, y2: bottom, class: 'vax-cursor' }));
      for (const [i, s] of v.series.entries()) {
        const pole = s.pole === undefined ? NaN : K.calculate(s.pole, values);
        const singular = Number.isFinite(pole) ? K.evaluateCurve(s, pole, values) : null;
        if (pole >= a && pole <= b && singular.kind === 'pole') nodes.push(svg('line', { x1: X(pole), x2: X(pole), y1: top, y2: bottom, class: 'vax-pole', 'data-pole': pole }));
        for (const run of segments(s, v.x.domain, v.y.domain, values)) nodes.push(svg('polyline', { points: run.map(([x, y]) => `${X(x)},${Y(y)}`).join(' '), class: `vax-series vax-series-${i}`, 'data-series': s.id }));
        if (pole >= a && pole <= b && singular.kind === 'hole' && singular.limit >= c && singular.limit <= d) nodes.push(svg('circle', { cx: X(pole), cy: Y(singular.limit), r: 5, class: `vax-hole vax-series-${i}` }));
        const out = K.evaluateCurve(s, cursor, values);
        if (out.kind === 'finite' && out.value >= c && out.value <= d) nodes.push(svg('circle', { cx: X(cursor), cy: Y(out.value), r: 5, class: `vax-marker vax-series-${i}`, 'data-point': s.id }));
      }
      graph.replaceChildren(...nodes);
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
      const samples = [...new Set([a, (3 * a + b) / 4, (a + b) / 2, (a + 3 * b) / 4, b, x, ...v.series.filter(s => s.pole !== undefined).map(s => K.calculate(s.pole, values)).filter(n => n >= a && n <= b)])].sort((a, b) => a - b);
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
      const slider = p.kind === 'range';
      const label = el('label', 'vax-control');
      label.append(el('span', '', slider ? units(p.label, p.unit) : p.label));
      const field = el(slider ? 'input' : 'select');
      const out = el('span', 'vax-control-value'); out.setAttribute('aria-hidden', 'true');
      if (slider) Object.assign(field, { type: 'range', min: p.min, max: p.max, step: p.step });
      else for (const o of p.options) { const option = el('option', '', o.label); option.value = o.value; field.append(option); }
      field.addEventListener(slider ? 'input' : 'change', () => send({ type: 'set', id, value: slider ? field.valueAsNumber : field.value }));
      if (spec.interactive) label.append(field);
      if (slider && spec.interactive) label.append(out);
      if (spec.interactive) root.append(label);
      return values => {
        field.value = values[id]; out.textContent = slider ? exact(values[id], p.unit) : '';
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
          if (b.type === 'strata') strata(item, b.value, spec);
          else if (b.type === 'flow') update = flow(item, b.value, spec);
          else if (b.type === 'curve') update = curve(item, b.value, spec, cleanup);
          else if (b.type === 'control') update = control(item, b.param);
          else if (b.type === 'text') item.append(el('p', 'vax-statement', b.value));
          else if (b.type === 'readout') {
            const list = el('dl', 'vax-live'); list.setAttribute('aria-live', 'polite'); list.setAttribute('aria-atomic', 'true');
            item.append(el('p', 'vax-subtitle', b.value.title), list);
            update = values => list.replaceChildren(...b.value.metrics.flatMap(m => [el('dt', '', m.label), el('dd', '', exact(K.calculate(m.value, values), m.unit))]));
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
