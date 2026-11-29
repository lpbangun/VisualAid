import { bind, point } from '../../expr/expression.mjs';
import { interval } from '../../expr/interval.mjs';

// Keep paint-space refinement out of the compiled evidence payload. Joins are
// permitted only on finite, continuous intervals of the closed grammar. Pixel
// error is checked before clipping so an off-screen chord cannot fake a join.
export function adaptiveTrace(programs, variable, domain, project, { knots = [], tolerance = .12, window } = {}) {
  const bound = programs.map(program => bind(program, {}, {}, [variable]));
  const evaluate = t => {
    const values = bound.map(program => point(program, [t]));
    return values.includes(null) ? null : [...(variable === 'x' ? [t] : []), ...values, t];
  };
  const [lo, hi] = domain;
  const stops = [...new Set([...Array.from({ length: 65 }, (_, i) => i === 64 ? hi : lo + (hi - lo) * i / 64), ...knots.filter(t => lo <= t && t <= hi)])].sort((a, b) => a - b);
  const parts = [];
  let active;
  function visit(a, b, pa, pb, depth) {
    const dt = b - a;
    const mid = a + dt / 2;
    const ranges = bound.map(program => interval(program, [[a, b]]));
    const continuous = ranges.every(Array.isArray);
    const offscreen = continuous && window && ranges.some(([low, high], i) => high < window[i][0] || low > window[i][1]);
    const pm = evaluate(mid);
    let flat = false;
    if (continuous && pa && pb && pm) {
      const p = project(...pa), q = project(...pb);
      flat = offscreen || [.25, .5, .75].every(f => {
        const sample = f === .5 ? pm : evaluate(a + dt * f);
        if (!sample) return false;
        const r = project(...sample);
        return Math.hypot(r[0] - (p[0] + (q[0] - p[0]) * f), r[1] - (p[1] + (q[1] - p[1]) * f)) <= tolerance;
      });
    }
    if (!flat && depth && a < mid && mid < b) {
      // Entirely undefined intervals require no interior probes.
      if (!pa && !pb && !pm && ranges.includes('undefined')) { active = undefined; return; }
      visit(a, mid, pa, pm, depth - 1);
      visit(mid, b, pm, pb, depth - 1);
    } else if (flat) {
      if (!active) parts.push(active = [pa]);
      active.push(pb);
    } else {
      active = undefined;
    }
  }
  for (let i = 1, pa = evaluate(stops[0]); i < stops.length; i++) {
    const pb = evaluate(stops[i]);
    visit(stops[i - 1], stops[i], pa, pb, 8);
    pa = pb;
  }
  return parts;
}
