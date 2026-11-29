import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName } from '../../drawing.mjs';
import { evaluateExpression, sampleParametric } from '../../expr/index.mjs';
import { axesAlt, closeTo, componentPair, domainField, orderedDomain, pairedPlane, pointsAlt } from '../../lib/space/data.mjs';
import { curveBudget, curvePaths, directionOn, formula, gapAlt, gapKey, packSegments, samplesAlt, take } from '../../lib/space/curves.mjs';
import { arrow, detailKeys, dot, figure, labelMarks, meta, padded, plane, stylesFor, tickObstacle } from '../../lib/space/figure.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'parametric-curve';
export const schema = object({
  datasets: { ...componentPair, description: 'Two categorical coordinate datasets for evenly spaced parameter checkpoints in first-dataset row order.' },
  xFormula: identifier, yFormula: identifier, domain: domainField,
});
export const styles = stylesFor(id);
// XY stations only. Never infer a connecting segment from checkpoint order.
export const fallback = ({ datasets }) => ({ datasets });

export function compile({ datasets, xFormula, yFormula, domain }, ctx) {
  const data = pairedPlane(datasets, ctx);
  orderedDomain(domain, '/fields/domain');
  const u = formula(ctx, xFormula, '/fields/xFormula', ['t']), v = formula(ctx, yFormula, '/fields/yFormula', ['t']);
  const sample = take(sampleParametric(u.program, v.program, { domain, ...curveBudget }), '/fields/domain');
  const times = data.points.map((p, i) => {
    const t = domain[0] + (domain[1] - domain[0]) * i / (data.points.length - 1);
    const x = evaluateExpression(u.program, { variables: { t } }), y = evaluateExpression(v.program, { variables: { t } });
    requireAt(x.ok && y.ok && closeTo(x.value, p.x) && closeTo(y.value, p.y), `/fields/datasets`, `Checkpoint ${i + 1} must match both formulas at t=${t} (within dataset precision).`);
    return t;
  });
  const segments = packSegments(sample.segments), breaks = sample.breaks;
  return { spec: { ...data, times, segments, breaks, formulas: [u.text, v.text] }, alt: [axesAlt(data.x, data.y),
    paragraph(`x(t) = ${u.text}; y(t) = ${v.text}. Parameter t increases from ${domain[0]} to ${domain[1]}. Arrows show direction, not speed.`),
    pointsAlt(data), table(['Checkpoint', 't'], data.points.map((p, i) => [p.label, String(times[i])])),
    ...gapAlt(breaks, 't'), ...samplesAlt(segments, [axisName(data.x), axisName(data.y), 't']),
  ], diagnostics: [] };
}

export function render({ x, y, points, times, segments, breaks, formulas }) {
  const pairs = segments.flat(3);
  const safe = v => Math.max(-1e12, Math.min(1e12, v));
  const bounds = c => padded([...pairs.map(p => safe(p[c])), ...points.map(p => c === 0 ? p.x : p.y)], .12);
  return figure(w => {
    const p = plane(w, bounds(0), bounds(1), { equal: x.unit === y.unit });
    const anchors = new Map();
    for (const o of points) {
      const position = `(${o.x}, ${o.y})`, existing = anchors.get(position);
      if (existing) existing.label += ` / ${o.label}`;
      else anchors.set(position, { x: p.x(o.x), y: p.y(o.y), label: o.label, position });
    }
    const labels = labelMarks([...anchors.values()], w, p.h, { obstacles: tickObstacle(p), gap: 7 });
    const path = curvePaths(p, segments);
    return { h: p.h, key: labels.key, body: p.frame + p.clip(path + directionOn(segments, p.pos).map(([a, b]) => arrow(a, b, 'var(--va-hue-ink)', 'none', 2, 7)).join('')) +
      points.map(o => dot(...p.pos(o.x, o.y), 3.8, 'var(--va-hue-mark)', 'var(--va-paper)')).join('') + labels.body };
  }, { before: meta(axisName(y), `Horizontal: ${axisName(x)}`), after: detailKeys([
    { label: 'Increasing t →', detail: `x(t) = ${formulas[0]}; y(t) = ${formulas[1]}. Arrows show direction, not speed.` },
    ...points.map((p, i) => ({ label: p.label, detail: `t = ${times[i]}; (${p.x}, ${p.y}). ${p.note}` })), ...gapKey(breaks, 't'),
  ]) });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'Track a club handle as it turns', prompt: 'In a school design and technology class, trace the model handle tip and make the direction of travel clear.',
    passage: 'In centimetres, a turning radial handle traces x=3*cos(t), y=3*sin(t) for 0≤t≤3π/2. Mark the four successive quarter-turn stations.',
    claims: { u: '3*cos(t)', v: '3*sin(t)' }, names: [['Start', 'Initial position'], ['Top', 'Quarter turn'], ['Left', 'Half turn'], ['Bottom', 'Three quarter turns']],
    components: [['x', 'Horizontal', [3, 0, -3, 0]], ['y', 'Height', [0, 3, 0, -3]]], unit: 'cm', fields: { datasets: ['x', 'y'], xFormula: 'u', yFormula: 'v', domain: [0, Math.PI * 1.5] } }),
  spaceExample(id, 'advanced', { caption: 'Two oscillators write a figure eight', prompt: 'For an electronics lab, trace this oscilloscope XY signal and show which way it moves through each lobe.',
    passage: 'The horizontal voltage is 4*sin(t) and the vertical is 2*sin(2*t), as phase runs from 0 to 7π/4. The eight checkpoints are spaced by π/4. In volts: (0,0), (2.828427,2), (4,0), (2.828427,−2), (0,0), (−2.828427,2), (−4,0), (−2.828427,−2).',
    names: [['Start', 'Initial phase'], ['R1', 'Right crest'], ['R2', 'Maximum horizontal voltage'], ['R3', 'Right trough'], ['Cross', 'Passes the origin again'], ['L1', 'Left crest'], ['L2', 'Minimum horizontal voltage'], ['L3', 'Left trough, last checkpoint']],
    claims: { u: '4*sin(t)', v: '2*sin(2*t)' }, components: [['x', 'Channel X', [0, 2.828427, 4, 2.828427, 0, -2.828427, -4, -2.828427]], ['y', 'Channel Y', [0, 2, 0, -2, 0, 2, 0, -2]]], unit: 'V',
    fields: { datasets: ['x', 'y'], xFormula: 'u', yFormula: 'v', domain: [0, Math.PI * 7 / 4] } }),
];
