import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { compileExpression, evaluateExpression, sampleFunction } from '../../expr/index.mjs';
import { closeTo, domainField, inside, numeric, orderedDomain } from '../../lib/space/data.mjs';
import { curveBudget, curvePaths, formula, gapAlt, gapKey, packSegments, samplesAlt, take, verifyTrace } from '../../lib/space/curves.mjs';
import { mathExpression } from '../../lib/space/math.mjs';
import { adaptiveTrace } from '../../lib/space/adaptive.mjs';
import { rangeStyles } from '../../lib/presentation.mjs';
import { detailKeys, dot, figure, labelMarks, padded, paint, plane, stylesFor, tickObstacle, ticks } from '../../lib/space/figure.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'function-plot';
export const schema = object({
  dataset: { ...identifier, description: 'Numeric checkpoints for the first curve, with axis names and units. Used also by the line fallback.' },
  curves: list(object({ formula: { ...identifier, description: 'Claim containing a closed expression in x, with no equation prefix.' }, name: identifier }), 1, 4),
  domain: domainField, yDomain: domainField,
}, ['dataset', 'curves', 'domain']);
const scope = `[data-va-kind="${id}"]`;
export const styles = stylesFor(id) + rangeStyles(scope) + `
${scope} .fn-tracer { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: .25rem .8rem; align-items: center; padding: .65rem .85rem; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: .5rem; font-size: .875rem; }
${scope} .fn-tracer output { font: .83rem 'JetBrains Mono', ui-monospace, monospace; overflow-wrap: anywhere; grid-column: 1 / -1; }
${scope} .fn-series { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .25rem; margin-bottom: .35rem; }
${scope} .fn-series button { display: inline-flex; align-items: center; gap: .35rem; }
${scope} .fn-tracer label { grid-column: 1 / -1; }
${scope} .fn-tracer input { grid-column: 1 / -1; }
${scope} .fn-formulas { list-style: none; padding-inline-start: 0; display: grid; gap: .35rem; margin-block: 0 .8rem; }
${scope} .fn-formulas li { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; font-size: .875rem; }
${scope} .fn-formulas bdi { font-family: 'JetBrains Mono', ui-monospace, monospace; }
${scope} [data-fn-hit] { cursor: crosshair; }
`;
export const fallback = ({ dataset }, spec) => spec.safeLine ? { dataset } : null;

function features(keyPoints) {
  const { extrema, intercepts, tolerance } = keyPoints;
  const marks = [];
  const add = (p, what) => {
    const existing = marks.find(m => Math.abs(m.x - p.x) <= tolerance.position && Math.abs(m.y - p.y) <= tolerance.value);
    if (existing) existing.roles.push(what);
    else marks.push({ x: p.x, y: p.y, roles: [what] });
  };
  for (const p of intercepts.x) add(p, 'Root');
  if (intercepts.y) add(intercepts.y, 'y-intercept');
  for (const p of extrema) add(p, p.type === 'minimum' ? 'Min' : 'Max');
  return marks;
}

export function compile({ dataset, curves, domain, yDomain }, ctx) {
  const data = numeric(dataset, ctx, '/fields/dataset');
  orderedDomain(domain, '/fields/domain');
  if (yDomain) orderedDomain(yDomain, '/fields/yDomain');
  const alt = [], diagnostics = [];
  // JSON round trips strip trailing zeros. Use the finest displayed fractional
  // precision in the dataset, not each row’s (possibly shorter) spelling.
  const digits = Math.max(...data.rows.map(({ y }) => String(y).split('.')[1]?.length ?? 0));
  const rounding = digits ? .5 * 10 ** -digits : 0;
  let safeLine = false;
  const plots = curves.map((curve, i) => {
    const at = `/fields/curves/${i}`, label = ctx.claim(curve.name, `${at}/name`);
    const { text, program } = formula(ctx, curve.formula, `${at}/formula`, ['x']);
    const sample = take(sampleFunction(program, { domain, ...curveBudget }), '/fields/domain');
    if (i === 0) {
      let endpointsEqual = true;
      for (const row of data.rows) {
        requireAt(inside(row.x, domain), '/fields/dataset', 'Checkpoints must lie within the sampled domain.');
        const r = evaluateExpression(program, { variables: { x: row.x } });
        requireAt(r.ok && (closeTo(r.value, row.y) || Math.abs(r.value - row.y) <= rounding + 1e-12), '/fields/dataset', 'Checkpoints must match the first formula at their x values (within dataset precision).');
        if (yDomain) endpointsEqual &&= inside(row.y, yDomain);
      }
      safeLine = endpointsEqual && verifyTrace(data.rows, sample);
    }
    const segments = packSegments(sample.segments), marks = features(sample.keyPoints), breaks = sample.breaks;
    alt.push(paragraph(`${label}: ${text}`));
    if (marks.length) alt.push(table(['Numerical candidate', axisName(data.x), axisName(data.y)], marks.map(m => [m.roles.join(' / '), String(m.x), String(m.y)])));
    alt.push(...gapAlt(breaks, 'x'), ...samplesAlt(segments, [axisName(data.x), axisName(data.y)]));
    if (sample.keyPoints.limited) diagnostics.push({ code: 'feature-limit', path: at, severity: 'info', message: 'The sampler reached its feature search limit.', repair: 'Use a narrower domain to inspect more candidates.' });
    return { label, text, marks, breaks, segments };
  });
  requireAt(new Set(plots.map(p => p.label)).size === plots.length, '/fields/curves', 'Choose distinct source-bound series names.');
  const samples = plots.flatMap(p => p.segments.flat(3).map(pair => pair[1]));
  const ys = yDomain ?? padded(samples.length ? samples.map(v => Math.min(1e12, Math.max(-1e12, v))) : [-1, 1], .1);
  const omitted = plots.reduce((n, p) => n + p.marks.filter(m => !inside(m.y, ys)).length, 0);
  const clipped = samples.some(v => !inside(v, ys));
  return { spec: { x: data.x, y: data.y, domain, ys, plots, safeLine, omitted, clipped }, alt: [
    paragraph(`Plot window: ${axisName(data.x)} from ${domain.join(' to ')}; ${axisName(data.y)} from ${ys.join(' to ')}.${clipped ? ' Some samples lie outside this window.' : ''}`),
    ...alt, paragraph(data.title), table([axisName(data.x), axisName(data.y), 'Checkpoint'], data.rows.map(r => [String(r.x), String(r.y), r.object ? `${r.object.label} · ${r.object.description}` : '—'])),
  ], diagnostics };
}

export function render({ x, y, domain, ys, plots, omitted, clipped }, { hue }) {
  const colors = seriesHues(hue.id, plots.length);
  const programs = plots.map(o => compileExpression(o.text, { variables: ['x'] }).program);
  const formulas = `<ul class="fn-formulas">${plots.map((o,i) => `<li>${plots.length > 1 ? marker(colors[i], { size: 13 }) : ''}<span>${escape(o.label)}</span>${mathExpression(programs[i],'y')}</li>`).join('')}</ul>`;
  const format = bounds => {
    const guide = ticks(bounds, 6), step = guide[1]-guide[0];
    const places = Math.min(10, Math.max(0, 2-Math.floor(Math.log10(step || bounds[1]-bounds[0]))));
    return v => String(+v.toFixed(places)).replace('-', '−');
  };
  const fx = format(domain), fy = format(ys);
  return figure(w => {
    const p = plane(w, domain, ys, { xTitle: axisName(x), yTitle: axisName(y) });
    const traces = plots.map((o,i) => adaptiveTrace([programs[i]], 'x', domain, p.pos, { knots: o.marks.map(m => m.x), window: [ys] }));
    const markCandidates = plots.flatMap((plot, i) => {
      const part = traces[i].flat().filter(s => inside(s[1], ys));
      const end = part[Math.floor((part.length-1)*.84)];
      return [...plot.marks.filter(m => inside(m.y, ys)).map(m => ({ xy: p.pos(m.x, m.y), label: `${m.roles.includes('Root') && m.roles.includes('y-intercept') ? 'Intercepts' : m.roles.includes('Min') ? 'Minimum' : m.roles.includes('Max') ? 'Maximum' : m.roles[0]} (${fx(m.x)}, ${fy(m.y)})`, color: colors[i] })),
        ...(end && w >= 400 && plots.length > 1 ? [{ xy: p.pos(end[0], end[1]), label: plot.label, color: colors[i], series: true }] : [])];
    });
    const marks = markCandidates.filter((m,i) => !markCandidates.slice(0,i).some(other => other.label === m.label && other.xy[0] === m.xy[0] && other.xy[1] === m.xy[1]));
    const obstacles = [...tickObstacle(p), ...traces.flat(2).filter(([,y]) => inside(y,ys)).map(([x,y]) => ({ x:p.x(x)-1, y:p.y(y)-1, width:2, height:2 }))];
    const primary = marks.filter(m => !m.series);
    const secondary = marks.filter(m => m.series);
    const seriesLabels = labelMarks(secondary.map(m => ({ x:m.xy[0], y:m.xy[1], label:m.label })), w, p.h, { obstacles, gap: 10 });
    const pointLabels = labelMarks((w < 400 && plots.length > 1 ? [] : primary).map(m => ({ x:m.xy[0], y:m.xy[1], label:m.label })), w, p.h, { obstacles:[...tickObstacle(p), ...seriesLabels.boxes], gap: 8 });
    const paths = traces.map((s, i) => curvePaths(p, packSegments(s.map(part => part.map(([x,y]) => ({x,y})))), colors[i], i ? lineStyle(colors[i]) : 'none')).join('');
    const samples = traces.map((s, i) => [...new Map([...s.flat(), ...plots[i].marks.map(m => [m.x, m.y])]
      .filter(([,y]) => inside(y, ys)).map(([x,y]) => [x, [fx(x),fy(y),...p.pos(x,y)]] )).values()].sort((a,b) => a[0]-b[0]));
    const available = plots.flatMap((o,i) => samples[i].length ? [{...o,i}] : []);
    const controls = available.length ? `<div class="fn-tracer" hidden>${available.length > 1 ? `<div class="fn-series va-segmented" role="group" aria-label="Trace series">${available.map((o,j) => `<button type="button" data-fn-series="${o.i}" aria-pressed="${j === 0}">${marker(colors[o.i], {size:12})}${escape(o.label)}</button>`).join('')}</div>` : ''}<label>Trace x <input type="range" min="0" step="1" aria-label="Position on the curve"></label><output aria-live="off"></output><template>${escape(JSON.stringify(samples))}</template></div>` : '';
    const traceUI = controls ? `<g hidden data-fn-tracing><line stroke="var(--va-rule)" stroke-dasharray="3 4" y2="${p.b}"/><circle class="space-mark" r="5" fill="var(--va-paper)" stroke="var(--va-ink)" stroke-width="2"/><rect data-fn-hit x="${p.l}" y="${p.t}" width="${p.r-p.l}" height="${p.b-p.t}" fill="transparent"/></g>` : '';
    return { h: p.h, controls, key: pointLabels.key.map(k => k.replace(/ \(see text alternative\)$/, '')), body: p.frame + p.clip(paths) + marks.filter(m => !m.series).map(m => dot(...m.xy, 4, paint(m.color), 'var(--va-paper)')).join('') + pointLabels.body + seriesLabels.body + traceUI };
  }, { before: formulas, after: detailKeys([
    ...gapKey(plots.flatMap(p => p.breaks), 'x'),
    ...(clipped ? [{ label: 'Curve continues outside the plot window', detail: omitted ? `${omitted} key points are outside the window; see the exact values in the text alternative.` : 'See the exact sampled values in the text alternative.' }] : []),
  ]) });
}

// Standalone mount: the SVG, pointer and keyboard all select the same exact
// evaluated samples. No screen-space interpolation across disconnected parts.
export function mount(root) {
  const cleanup = [...root.querySelectorAll('.fn-tracer')].map(control => {
    const svg = control.previousElementSibling;
    const group = svg.querySelector('[data-fn-tracing]');
    const [guide, dot, hit] = group.children;
    const input = control.querySelector('input'), output = control.querySelector('output');
    const buttons = [...control.querySelectorAll('[data-fn-series]')];
    const samples = JSON.parse(control.querySelector('template').content.textContent);
    let selection = samples.findIndex(s => s.length);
    const active = () => samples[selection];
    function choose(event) {
      selection = Number(event.currentTarget.dataset.fnSeries);
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === event.currentTarget)));
      reset();
    }
    function draw(report = false) {
      const [x,y,px,py] = active()[input.valueAsNumber];
      dot.setAttribute('cx',px); dot.setAttribute('cy',py);
      guide.setAttribute('x1',px); guide.setAttribute('x2',px); guide.setAttribute('y1',py);
      output.value = `x = ${x} · y = ${y}`;
      if (report) input.setAttribute('aria-valuetext', output.value);
      group.removeAttribute('hidden');
    }
    function reset() {
      input.max = active().length-1; input.value = Math.floor(active().length/2); draw(true);
    }
    function key() { draw(true); }
    function pointer(event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const p = svg.createSVGPoint(); p.x = event.clientX; p.y = event.clientY;
      const {x} = p.matrixTransform(matrix.inverse());
      const list = active();
      let lo = 0, hi = list.length-1;
      while (hi-lo > 1) { const mid = (lo+hi)>>1; if (list[mid][2] <= x) lo = mid; else hi = mid; }
      input.value = Math.abs(list[lo][2]-x) < Math.abs(list[hi][2]-x) ? lo : hi;
      draw(true);
    }
    reset(); control.hidden = false;
    input.addEventListener('input',key); buttons.forEach(b => b.addEventListener('click',choose)); hit.addEventListener('pointermove',pointer);
    return () => {
      input.removeEventListener('input',key); hit.removeEventListener('pointermove',pointer);
      buttons.forEach((b,i) => { b.removeEventListener('click',choose); b.setAttribute('aria-pressed',String(i===0)); });
      control.hidden = true; group.setAttribute('hidden','');
    };
  });
  return () => cleanup.forEach(stop => stop());
}

const unitless = label => ({ label, unit: '1' });
export const examples = [
  spaceExample(id, 'introductory', { caption: 'Where the parabola turns and crosses', prompt: 'For a first algebra lesson on quadratics, distinguish zeros, the y-intercept and the turning point.',
    passage: 'On [−3, 3], the quadratic is x^2−4. The checked values at −3, −2, 0, 2 and 3 are 5, 0, −4, 0 and 5.',
    claims: { f: 'x^2 - 4', name: 'Quadratic' }, numeric: [['samples', 'Quadratic checkpoints', unitless('x'), unitless('f(x)'), [[-3, 5], [-2, 0], [0, -4], [2, 0], [3, 5]]]],
    fields: { dataset: 'samples', curves: [{ formula: 'f', name: 'name' }], domain: [-3, 3], yDomain: [-6, 6] } }),
  spaceExample(id, 'advanced', { caption: 'Two dose-response models in normalized units', prompt: 'For a university pharmacology exercise, contrast a saturating response with the linear approximation. Mark the intercept without suggesting a clinical prediction.',
    passage: 'These are toy models. For normalized dose x in [0, 4], the saturating response is x/(1+x) and the linear comparison is x/4. At x=0, 1, 2, 3, 4 the saturating checkpoints are 0, 0.5, 0.666667, 0.75, 0.8.',
    claims: { f: 'x / (1 + x)', linear: 'x / 4', name: 'Saturating', baseline: 'Linear comparison' },
    numeric: [['samples', 'Saturating checkpoints', unitless('Normalized dose'), unitless('Normalized response'), Array.from({ length: 16 }, (_,i) => i === 15 ? [4,.8] : [i/4, +(i/(4+i)).toFixed(6)])]],
    fields: { dataset: 'samples', curves: [{ formula: 'f', name: 'name' }, { formula: 'linear', name: 'baseline' }], domain: [0, 4], yDomain: [-.1, 1.12] } }),
];
