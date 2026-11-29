import { paragraph, requireAt, table } from '../../contracts.mjs';
import { compileExpression } from '../../expr/index.mjs';
import { dot, n, paint } from './figure.mjs';

// Limits keep the plotted samples and their exact text equivalents within the
// registry's JSON budget, including at the full subdivision depth.
export const curveBudget = { baseIntervals: 10, maxDepth: 2 };
export const take = (result, at) => {
  if (!result.ok) {
    const d = result.diagnostics[0];
    requireAt(false, at, `${d.message}${d.position ? ` (column ${d.position.column})` : ''}`, { code: d.code, repair: d.repair });
  }
  return result;
};

export function formula(ctx, id, at, variables) {
  const text = ctx.claim(id, at);
  return { text, program: take(compileExpression(text, { variables }), at).program };
}

export function chunks(items, size = 75) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

// Pack into JSON-safe-size groups, maintaining the original segment boundaries.
export function packSegments(segments) {
  return chunks(segments.map(s => chunks(s.map(p => p.t === undefined ? [p.x, p.y] : [p.x, p.y, p.t]))));
}

export function unpackSegments(segments) {
  return segments.flat().map(parts => parts.flat());
}

export function curvePaths(p, segments, hue, dash = 'none') {
  return unpackSegments(segments).map(s => {
    const xy = s.map(([x, y]) => p.pos(x, y));
    if (xy.length === 1) return dot(...xy[0], 2, paint(hue));
    return `<path class="space-mark space-curve" d="M${xy.map(a => a.join(' ')).join('L')}" fill="none" stroke="${paint(hue)}" stroke-width="2.4" stroke-dasharray="${dash}"/>`;
  }).join('');
}

export function samplesAlt(segments, labels) {
  const rows = unpackSegments(segments).flatMap((s, i) => s.map(p => [i + 1, ...p].map(String)));
  return rows.length ? chunks(rows).map(rows => table(['Trace part', ...labels], rows)) : [paragraph('No defined sample in this window.')];
}

export const gapAlt = (breaks, variable) => breaks.length ? [paragraph(`The sampler left ${breaks.length} unjoined ${variable} ${breaks.length === 1 ? 'interval' : 'intervals'}. A gap does not establish that the entire interval is undefined.`),
  table(['From', 'To', 'Reason'], breaks.map(b => [String(b.from), String(b.to), b.reason]))] : [];

export const gapKey = (breaks, symbol) => breaks.length ? [{ label: `${breaks.length} unjoined ${symbol} ${breaks.length === 1 ? 'interval' : 'intervals'}`,
  detail: 'The sampler did not establish a join. See the text alternative for the exact bounds and reasons.' }] : [];

export function verifyTrace(points, sampled, valueKey = 'x') {
  return points.every((p, i) => !i || sampled.segments.some(s => s[0][valueKey] <= points[i - 1][valueKey] && p[valueKey] <= s.at(-1)[valueKey]));
}

// An arrow on the trace conveys increasing parameter, not speed. It is picked
// only from a contiguous sampler segment and never crosses a reported gap.
export function directionOn(segments, projector) {
  const paths = unpackSegments(segments).map(s => s.map(([x, y]) => projector(x, y)));
  const leaders = paths.map(path => {
    let total = 0;
    const distance = path.map((p, i) => i === 0 ? 0 : (total += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])));
    return { path, distance, total };
  }).sort((a, b) => b.total - a.total);
  const best = leaders[0];
  if (!best || best.total < 35) return [];
  return [0.27, .67].map(f => {
    const j = best.distance.findIndex(d => d >= best.total * f);
    const b = best.path[j], a = best.path[j - 1];
    const dx = b[0]-a[0], dy = b[1]-a[1], length = Math.hypot(dx,dy);
    // Adjust only the arrow shaft length; its tip is an evaluated trace knot.
    return [[n(b[0]-dx*9/length), n(b[1]-dy*9/length)], b];
  });
}