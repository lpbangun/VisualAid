import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { evaluateExpression, sampleVectorField } from '../../expr/index.mjs';
import { closeTo, domainField, inside, orderedDomain, tuple } from '../../lib/space/data.mjs';
import { formula, take } from '../../lib/space/curves.mjs';
import { arrow, detailKeys, dot, figure, label, meta, n, padded, paint, plane, short, stylesFor } from '../../lib/space/figure.mjs';
import { bindVectors, vectorAlt, vectorDataField } from '../../lib/space/vectors.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'vector-field';
export const schema = object({ datasets: vectorDataField, xDomain: domainField, yDomain: domainField, u: identifier, v: identifier,
  columns: { type: 'integer', minimum: 3, maximum: 11 }, rows: { type: 'integer', minimum: 3, maximum: 9 },
}, ['datasets', 'xDomain', 'yDomain', 'u', 'v']);
export const styles = stylesFor(id);
export const fallback = ({ datasets }) => ({ datasets });

export function compile({ datasets, xDomain, yDomain, u, v, columns = 7, rows = 5 }, ctx) {
  requireAt(datasets.length === 4, '/fields/datasets', 'Supply horizontal and vertical components and both sample tail coordinates.');
  orderedDomain(xDomain, '/fields/xDomain'); orderedDomain(yDomain, '/fields/yDomain');
  const checks = bindVectors(datasets, ctx);
  const [uExpr, vExpr] = [['u', u], ['v', v]].map(([k, claim]) => formula(ctx, claim, `/fields/${k}`, ['x', 'y']));
  for (const { x, y, u, v } of checks.vectors) {
    requireAt(inside(x, xDomain) && inside(y, yDomain), '/fields/datasets', 'Fallback vectors must be inside the sampled field.');
    const a = evaluateExpression(uExpr.program, { variables: { x, y } }), b = evaluateExpression(vExpr.program, { variables: { x, y } });
    requireAt(a.ok && b.ok && closeTo(a.value, u) && closeTo(b.value, v), '/fields/datasets', 'Fallback vectors must match the field at their tails.');
  }
  const { grid } = take(sampleVectorField(uExpr.program, vExpr.program, { xDomain, yDomain, xCount: columns, yCount: rows }), '/fields/xDomain');
  const ax = checks.axes;
  const explanation = `At a sampled position, the arrow points along (${uExpr.text}, ${vExpr.text}). Shaft length is proportional to magnitude; very short arrows appear as solid dots. A ring is zero and × is undefined.`;
  const alt = [paragraph(explanation), table([axisName(ax[2]), axisName(ax[3]), axisName(ax[0]), axisName(ax[1]), 'Magnitude'], grid.ys.flatMap((y, j) => grid.xs.map((x, i) => {
    const g = grid.values[j][i];
    return [String(x), String(y), g ? String(g.u) : 'Undefined', g ? String(g.v) : 'Undefined', g ? String(g.magnitude) : 'Undefined'];
  }))), vectorAlt(checks)];
  return { spec: { grid, axes: ax, explanation, vectors: checks.vectors }, alt, diagnostics: [] };
}

export function render({ grid: { xs, ys, values }, axes, explanation, vectors }) {
  const max = Math.max(0, ...values.flat().map(g => g?.magnitude ?? 0));
  const hasZeros = values.flat().some(g => g?.magnitude === 0), hasHoles = values.flat().some(g => g === null);
  const point = g => `Components ${formatValue(tuple(g.u, g.v), axes[0].unit)}; magnitude ${formatValue(g.magnitude, axes[0].unit)}.`;
  return figure(w => {
    const p = plane(w, padded(xs, .10), padded(ys, .12), { equal: true, fit: true });
    const maxPx = Math.min(Math.abs(p.x(xs[1]) - p.x(xs[0])), Math.abs(p.y(ys[1]) - p.y(ys[0]))) * .78;
    const arrows = ys.flatMap((y, j) => xs.map((x, i) => {
      const g = values[j][i], [X, Y] = p.pos(x, y);
      if (!g) return label(X, Y + 4, '×', 'middle');
      if (!g.direction) return dot(X, Y, 3.2, paint(), 'var(--va-paper)');
      const [u, v] = g.direction, radius = g.magnitude / max * maxPx / 2;
      // Centering each glyph on a sample prevents neighboring shafts from
      // meeting; a very short nonzero shaft remains a solid dot, not a ring.
      if (radius < 1.4) return dot(X, Y, 1.25);
      return arrow([n(X - u * radius), n(Y + v * radius)], [n(X + u * radius), n(Y - v * radius)], paint(), 'none', 1.7, 6);
    })).join('');
    const scale = max ? arrow([p.l + 2, 10], [p.l + 2 + maxPx, 10], paint(), 'none', 1.7, 6) + label(p.l + 10 + maxPx, 14, formatValue(short(max), axes[0].unit)) : '';
    return { h: p.h, body: p.frame + arrows + scale };
  }, { before: meta(axisName(axes[3]), `Horizontal: ${axisName(axes[2])}`), after: detailKeys([
    { label: `Arrow length ∝ magnitude${hasZeros ? ' · ○ zero' : ''}${hasHoles ? ' · × undefined' : ''}`, detail: explanation },
    ...vectors.map(v => ({ label: v.label, detail: `At ${formatValue(tuple(v.x, v.y), axes[2].unit)}. ${point(v)} ${v.note}` })),
  ]) });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'Follow the current around the drain', prompt: 'In introductory fluid mechanics, show this idealized circulating current and what happens at the centre.',
    passage: 'The toy field maps (x,y) to (−y,x) over −2 ≤ x,y ≤ 2. At East (2,0) it points (0,2), North (0,2) points (−2,0), and the Hub (0,0) is still. Diagram units are normalized.',
    names: [['East', 'East observation'], ['North', 'North observation'], ['Hub', 'Centre of rotation']], claims: { 'u-formula': '-y', 'v-formula': 'x' },
    components: [['u', 'Flow x', [0, -2, 0]], ['v', 'Flow y', [2, 0, 0]], ['x', 'Position x', [2, 0, 0]], ['y', 'Position y', [0, 2, 0]]],
    fields: { datasets: ['u', 'v', 'x', 'y'], xDomain: [-2, 2], yDomain: [-2, 2], u: 'u-formula', v: 'v-formula', columns: 7, rows: 7 } }),
  spaceExample(id, 'advanced', { caption: 'Stable and unstable directions near a saddle', prompt: 'For an upper-level ecological modeling course, show the flow in a toy linearization around an equilibrium. Contrast the contracting and expanding axes.',
    passage: 'With x and y as normalized deviations from equilibrium, rates are x′=2*x, y′=−y. Near the equilibrium, samples are (−2,0)→(−4,0), (2,0)→(4,0), (0,2)→(0,−2), (0,−2)→(0,2), plus the origin.',
    names: [['West', 'Expanding horizontal deviation'], ['East', 'Expanding horizontal deviation'], ['North', 'Contracting vertical deviation'], ['South', 'Contracting vertical deviation'], ['Equilibrium', 'Zero vector']], claims: { 'u-formula': '2*x', 'v-formula': '-y' },
    components: [['u', 'Rate x', [-4, 4, 0, 0, 0]], ['v', 'Rate y', [0, 0, -2, 2, 0]], ['x', 'Deviation x', [-2, 2, 0, 0, 0]], ['y', 'Deviation y', [0, 0, 2, -2, 0]]],
    fields: { datasets: ['u', 'v', 'x', 'y'], xDomain: [-2, 2], yDomain: [-2, 2], u: 'u-formula', v: 'v-formula', columns: 9, rows: 9 } }),
];
