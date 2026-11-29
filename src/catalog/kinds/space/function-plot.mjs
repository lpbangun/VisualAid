import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { compileExpression, evaluateExpression, sampleFunction } from '../../expr/index.mjs';
import { closeTo, domainField, inside, numeric, orderedDomain } from '../../lib/space/data.mjs';
import { curveBudget, curvePaths, formula, gapAlt, gapKey, packSegments, samplesAlt, take, verifyTrace } from '../../lib/space/curves.mjs';
import { adaptiveTrace } from '../../lib/space/adaptive.mjs';
import { rangeStyles } from '../../lib/presentation.mjs';
import { detailKeys, dot, figure, labelMarks, padded, paint, plane, short, stylesFor, tickObstacle } from '../../lib/space/figure.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'function-plot';
export const schema = object({
  dataset: { ...identifier, description: 'Numeric checkpoints for the first curve, with axis names and units. Used also by the line fallback.' },
  curves: list(object({ formula: { ...identifier, description: 'Claim containing a closed expression in x, with no equation prefix.' }, name: identifier }), 1, 2),
  domain: domainField, yDomain: domainField,
}, ['dataset', 'curves', 'domain']);
const scope = `[data-va-kind="${id}"]`;
export const styles = stylesFor(id) + rangeStyles(scope) + `
${scope} .fn-tracer { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: .25rem .8rem; align-items: center; padding: .65rem .85rem; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: .5rem; font-size: .875rem; }
${scope} .fn-tracer output { font: .83rem 'JetBrains Mono', ui-monospace, monospace; overflow-wrap: anywhere; grid-column: 1 / -1; }
${scope} .fn-tracer select { max-inline-size: 9rem; min-block-size: 32px; color: var(--va-ink); background: var(--va-paper); border: 1px solid var(--va-rule); font: inherit; }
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
        requireAt(r.ok && closeTo(r.value, row.y), '/fields/dataset', 'Checkpoints must match the first formula at their x values (within dataset precision).');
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
  const formulas = `<ul class="fn-formulas">${plots.map((o,i) => `<li>${plots.length > 1 ? marker(colors[i], { size: 13 }) : ''}<span>${escape(o.label)}</span><bdi>${escape(o.text)}</bdi></li>`).join('')}</ul>`;
  return figure(w => {
    const p = plane(w, domain, ys, { xTitle: axisName(x), yTitle: axisName(y) });
    const traces = plots.map((o,i) => adaptiveTrace([programs[i]], 'x', domain, p.pos, { knots: o.marks.map(m => m.x), window: [ys] }));
    const markCandidates = plots.flatMap((plot, i) => {
      const end = traces[i].flat().filter(s => inside(s[1], ys)).at(-1);
      return [...plot.marks.filter(m => inside(m.y, ys)).map(m => ({ xy: p.pos(m.x, m.y), label: m.roles.join(' / '), pos: `(${short(m.x)}, ${short(m.y)})`, color: colors[i] })),
        ...(end && plots.length > 1 ? [{ xy: p.pos(end[0], end[1]), label: plot.label, pos: '', color: colors[i], series: true }] : [])];
    });
    const marks = markCandidates.filter((m,i) => !markCandidates.slice(0,i).some(other => other.label === m.label && other.xy[0] === m.xy[0] && other.xy[1] === m.xy[1]));
    const obstacles = [...tickObstacle(p), ...traces.flat(2).filter(([,y]) => inside(y,ys)).map(([x,y]) => ({ x:p.x(x)-1, y:p.y(y)-1, width:2, height:2 }))];
    const labels = labelMarks(marks.map(m => ({ x: m.xy[0], y: m.xy[1], label: m.label, position: m.pos })), w, p.h, { obstacles, gap: 10 });
    const paths = traces.map((s, i) => curvePaths(p, packSegments(s.map(part => part.map(([x,y]) => ({x,y})))), colors[i], i ? lineStyle(colors[i]) : 'none')).join('');
    const samples = traces.map((s, i) => [...new Map([...s.flat(), ...plots[i].marks.map(m => [m.x, m.y])]
      .filter(([,y]) => inside(y, ys)).map(([x,y]) => [x, [x,y,...p.pos(x,y)]] )).values()].sort((a,b) => a[0]-b[0]));
    const controls = samples.some(s => s.length) ? `<div class="fn-tracer" hidden><label>Trace x <input type="range" min="0" step="1" aria-label="Position on the curve"></label>${plots.length > 1 ? `<select aria-label="Trace series">${plots.map((o,i) => samples[i].length ? `<option value="${i}">${escape(o.label)}</option>` : '').join('')}</select>` : ''}<output aria-live="off"></output><template>${escape(JSON.stringify(samples))}</template></div>` : '';
    const traceUI = controls ? `<g hidden data-fn-tracing><line stroke="var(--va-rule)" stroke-dasharray="3 4" y2="${p.b}"/><circle class="space-mark" r="5" fill="var(--va-paper)" stroke="var(--va-ink)" stroke-width="2"/><rect data-fn-hit x="${p.l}" y="${p.t}" width="${p.r-p.l}" height="${p.b-p.t}" fill="transparent"/></g>` : '';
    return { h: p.h, controls, key: labels.key, body: p.frame + p.clip(paths) + marks.filter(m => !m.series).map(m => dot(...m.xy, 4, paint(m.color), 'var(--va-paper)')).join('') + labels.body + traceUI };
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
    const input = control.querySelector('input'), select = control.querySelector('select'), output = control.querySelector('output');
    const samples = JSON.parse(control.querySelector('template').content.textContent);
    const active = () => samples[select ? Number(select.value) : 0];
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
    input.addEventListener('input',key); select?.addEventListener('change',reset); hit.addEventListener('pointermove',pointer);
    return () => {
      input.removeEventListener('input',key); select?.removeEventListener('change',reset); hit.removeEventListener('pointermove',pointer);
      if (select) select.selectedIndex = 0;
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
    numeric: [['samples', 'Saturating checkpoints', unitless('Normalized dose'), unitless('Normalized response'), [[0, 0], [1, .5], [2, .666667], [3, .75], [4, .8]]]],
    fields: { dataset: 'samples', curves: [{ formula: 'f', name: 'name' }, { formula: 'linear', name: 'baseline' }], domain: [0, 4], yDomain: [-.1, 1.12] } }),
];
