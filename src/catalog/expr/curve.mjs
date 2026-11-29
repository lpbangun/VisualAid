import { axis, clean, fail, finite, integer, mix, ok, positive, record, result } from './data.mjs';
import { bind, point, validName } from './expression.mjs';
import { interval } from './interval.mjs';

const maxIntervals = 128, maxDepth = 7, maxSearches = 256, iterations = 80;
const curveFields = ['domain', 'variable', 'parameters', 'baseIntervals', 'maxDepth', 'curveTolerance'];
const featureFields = ['positionTolerance', 'valueTolerance'];
const read = (value, paired, features, defaultVariable) => {
  const o = record(value, [...curveFields, ...(paired ? ['secondParameters'] : []), ...(features ? featureFields : [])], '');
  const variable = o.variable ?? defaultVariable;
  if (!validName(variable)) fail('invalid-name', '/variable', 'Expected a valid variable name.', 'Choose the declared independent variable.');
  const size = integer(o.baseIntervals ?? 64, 1, maxIntervals, '/baseIntervals');
  const base = axis(o.domain, size + 1, '/domain');
  return {
    base, variable, parameters: o.parameters ?? {}, secondParameters: o.secondParameters ?? o.parameters ?? {},
    depth: integer(o.maxDepth ?? maxDepth, 0, maxDepth, '/maxDepth'),
    curveTolerance: positive(o.curveTolerance ?? 0.0025, '/curveTolerance'),
    ...(features ? { tolerance: {
      position: positive(o.positionTolerance ?? Math.max(Number.MIN_VALUE, (base.at(-1) - base[0]) * 1e-10,
        Number.EPSILON * Math.max(Math.abs(base[0]), Math.abs(base.at(-1))) * 4), '/positionTolerance'),
      value: positive(o.valueTolerance ?? 1e-8, '/valueTolerance'),
    } } : {}),
  };
};

// Use three interior points, not just the midpoint: a midpoint can sit on the
// chord even when both halves bow away from it. Error is componentwise and
// scaled to local values. This is a drawing criterion, not a root tolerance.
function bends(values, tolerance) {
  for (let j = 1; j < values[0].length; j++) {
    const scale = Math.max(1, ...values.map(p => Math.abs(p[j])));
    const a = values[0][j] / scale, b = values[4][j] / scale;
    for (let i = 1; i < 4; i++) if (Math.abs(values[i][j] / scale - mix(a, b, i / 4)) > tolerance) return true;
  }
  return false;
}
function trace(bound, { base, depth, curveTolerance }, difference = false) {
  const cache = new Map(), segments = [], breaks = [];
  let boundarySearches = 0;
  const guardsOn = (a, b) => bound.map(p => interval(p, [[a, b]]));
  function at(t) {
    if (!cache.has(t)) {
      const values = bound.map(b => point(b, [t]));
      const valid = values.every(v => v !== null) && (!difference || finite(values[0] - values[1]));
      cache.set(t, valid ? [t, ...values, ...(difference ? [clean(values[0] - values[1])] : [])] : null);
    }
    return cache.get(t);
  }
  function emit(p, join) {
    if (!p) return;
    const last = segments.at(-1);
    if (last?.at(-1) === p) return;
    if (join && last) last.push(p);
    else segments.push([p]);
  }
  function gap(a, b, reason, points = [at(a), at(b)]) {
    const first = points[0], end = points.at(-1);
    // One side is undefined. Look for a defined boundary sample, e.g. the
    // zero at sqrt(x-c). Only connect the extra portion if it too is safe.
    if (points.length === 2 && !!first !== !!end && boundarySearches++ < maxSearches) {
      let good = first ?? end, bad = first ? b : a;
      for (let i = 0; i < iterations; i++) {
        const mid = clean(mix(good[0], bad, 0.5));
        if (mid === good[0] || mid === bad) break;
        const p = at(mid);
        if (p) good = p; else bad = mid;
      }
      if (first && good !== first && guardsOn(a, good[0]).every(Array.isArray)) {
        emit(first, false); emit(good, true); a = good[0];
      } else if (end && good !== end && guardsOn(good[0], b).every(Array.isArray)) {
        emit(good, false); emit(end, true); b = good[0];
        points = [];
      }
    }
    const last = breaks.at(-1);
    if (last?.to === a && last.reason === reason) last.to = b;
    else breaks.push({ from: a, to: b, reason });
    for (const p of points) if (p && a <= p[0] && p[0] <= b) emit(p, false);
  }
  function visit(a, b, remaining) {
    const m = clean(mix(a, b, 0.5)), split = remaining > 0 && a < m && m < b;
    const guards = guardsOn(a, b);
    const reason = guards.includes('undefined') ? 'undefined' : guards.find(g => typeof g === 'string');
    if (reason) {
      if (reason !== 'undefined' && split) { visit(a, m, remaining - 1); visit(m, b, remaining - 1); }
      else gap(a, b, reason);
      return;
    }
    const points = [a, clean(mix(a, b, 0.25)), m, clean(mix(a, b, 0.75)), b].map(at);
    if (points.some(p => p === null)) {
      if (split) { visit(a, m, remaining - 1); visit(m, b, remaining - 1); }
      else gap(a, b, 'numeric-range', points);
    } else if (split && bends(points, curveTolerance)) {
      visit(a, m, remaining - 1); visit(m, b, remaining - 1);
    } else {
      emit(points[0], false);
      for (const p of points.slice(1)) emit(p, true);
    }
  }
  for (let i = 1; i < base.length; i++) visit(base[i - 1], base[i], depth);
  return { segments, breaks };
}

function bisect(a, b, y, at, tolerance) {
  let best = Math.abs(a[y]) < Math.abs(b[y]) ? a : b;
  for (let i = 0; i < iterations; i++) {
    if (b[0] - a[0] <= tolerance.position && Math.abs(best[y]) <= tolerance.value) return best;
    const x = clean(mix(a[0], b[0], 0.5));
    if (x === a[0] || x === b[0]) break;
    const p = at(x);
    if (!p) return null;
    if (p[y] === 0) return p;
    if ((p[y] < 0) === (a[y] < 0)) a = p; else b = p;
    best = Math.abs(a[y]) < Math.abs(b[y]) ? a : b;
  }
  return b[0] - a[0] <= tolerance.position && Math.abs(best[y]) <= tolerance.value ? best : null;
}
function extremum(a, best, b, y, minimum, at, tolerance) {
  const better = (p, q) => minimum ? p[y] < q[y] : p[y] > q[y];
  const goal = tolerance.position / 32; // extra refinement for tangent zeros
  let lo = a[0], hi = b[0];
  for (let i = 0; i < iterations && hi - lo > goal; i++) {
    const t = clean(mix(lo, hi, 1 / 3)), u = clean(mix(lo, hi, 2 / 3));
    if (!(lo < t && t < u && u < hi)) break;
    const p = at(t), q = at(u);
    if (!p || !q) return null;
    if (better(p, best)) best = p;
    if (better(q, best)) best = q;
    if (better(p, q)) hi = u;
    else if (better(q, p)) lo = t;
    else { lo = t; hi = u; }
  }
  return hi - lo <= tolerance.position ? { point: best, lo: Math.min(lo, best[0]), hi: Math.max(hi, best[0]) } : null;
}
function features(segments, y, at, tolerance, includeExtrema, possibleZero) {
  const roots = [], extrema = [];
  let work = 0, limited = false;
  const addRoot = p => {
    const last = roots.at(-1);
    if (last && Math.abs(last[0] - p[0]) <= tolerance.position) {
      if (Math.abs(last[y]) > Math.abs(p[y])) roots[roots.length - 1] = p;
    } else if (roots.length < maxSearches) roots.push(p);
    else limited = true;
  };
  for (const segment of segments) for (let i = 0; i < segment.length; i++) {
    const a = segment[i - 1], p = segment[i], b = segment[i + 1];
    if (p[y] === 0 && a?.[y] !== 0 && b?.[y] !== 0) addRoot(p); // don't enumerate zero intervals
    if (a && a[y] !== 0 && p[y] !== 0 && (a[y] < 0) !== (p[y] < 0)) {
      if (work++ < maxSearches) { const root = bisect(a, p, y, at, tolerance); if (root) addRoot(root); }
      else limited = true;
    }
    if (!a || !b) continue;
    const min = p[y] < a[y] && p[y] < b[y], max = p[y] > a[y] && p[y] > b[y];
    if (!min && !max) continue;
    const tangent = p[y] !== 0 && (p[y] > 0 ? min && a[y] > 0 && b[y] > 0 : max && a[y] < 0 && b[y] < 0);
    if (!includeExtrema && !tangent) continue;
    if (work++ >= maxSearches) { limited = true; continue; }
    const refined = extremum(a, p, b, y, min, at, tolerance);
    if (!refined) continue;
    const { point: hit, lo, hi } = refined;
    if (includeExtrema) extrema.push({ x: hit[0], y: hit[1], type: min ? 'minimum' : 'maximum' });
    if (tangent && Math.abs(hit[y]) <= tolerance.value && (hit[y] === 0 || (possibleZero(lo, hi) &&
        (hit[y] < 0) === (p[y] < 0) && Math.abs(hit[y]) < Math.min(Math.abs(a[y]), Math.abs(b[y])) * 1e-4))) {
      addRoot(hit);
    }
  }
  roots.sort((a, b) => a[0] - b[0]);
  extrema.sort((a, b) => a.x - b.x);
  return { roots, extrema, limited };
}

const xy = ([x, y]) => ({ x, y });
const pair = (first, second, o) => [bind(first, {}, o.parameters, [o.variable]),
  bind(second, {}, o.secondParameters, [o.variable], '/secondProgram', '/secondParameters')];

export function sampleFunction(program, options = {}) {
  return result(() => {
    const o = read(options, false, true, 'x'), bound = bind(program, {}, o.parameters, [o.variable]);
    const { segments, breaks } = trace([bound], o);
    const at = x => { const y = point(bound, [x]); return y === null ? null : [x, y]; };
    const possibleZero = (lo, hi) => {
      const values = interval(bound, [[lo, hi]]);
      return Array.isArray(values) && values[0] <= 0 && values[1] >= 0;
    };
    const { roots, extrema, limited } = features(segments, 1, at, o.tolerance, true, possibleZero);
    const intercept = o.base[0] <= 0 && o.base.at(-1) >= 0 ? at(0) : null;
    const x = roots.map(xy);
    return ok({ segments: segments.map(s => s.map(xy)), breaks, keyPoints: {
      roots: x, extrema, intercepts: { x, y: intercept ? xy(intercept) : null }, tolerance: o.tolerance, limited,
    } });
  });
}

export function findIntersections(first, second, options = {}) {
  return result(() => {
    const o = read(options, true, true, 'x'), bound = pair(first, second, o);
    const { segments, breaks } = trace(bound, o, true);
    const at = x => {
      const a = point(bound[0], [x]), b = point(bound[1], [x]);
      return a !== null && b !== null && finite(a - b) ? [x, a, b, clean(a - b)] : null;
    };
    const possibleZero = (lo, hi) => {
      const [a, b] = bound.map(p => interval(p, [[lo, hi]]));
      return Array.isArray(a) && Array.isArray(b) && a[0] <= b[1] && b[0] <= a[1];
    };
    const { roots, limited } = features(segments, 3, at, o.tolerance, false, possibleZero);
    return ok({ intersections: roots.map(p => ({ x: p[0], y: p[1], secondY: p[2] })), breaks, tolerance: o.tolerance, limited });
  });
}

export function sampleParametric(xProgram, yProgram, options = {}) {
  return result(() => {
    const o = read(options, true, false, 't');
    const { segments, breaks } = trace(pair(xProgram, yProgram, o), o);
    return ok({ segments: segments.map(s => s.map(([t, x, y]) => ({ t, x, y }))), breaks });
  });
}