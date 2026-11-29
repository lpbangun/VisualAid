import { axis, clean, fail, finite, integer, list, mix, ok, record, result } from './data.mjs';
import { bind, point, validName } from './expression.mjs';

const maxCount = 129, maxLevels = 16;
const gridFields = ['xDomain', 'yDomain', 'xCount', 'yCount', 'xVariable', 'yVariable', 'parameters'];
function read(options, vector) {
  const o = record(options, vector ? [...gridFields, 'secondParameters'] : gridFields, '');
  const x = o.xVariable ?? 'x', y = o.yVariable ?? 'y', count = vector ? 17 : 33;
  if (!validName(x) || !validName(y) || x === y) fail('invalid-name', '/xVariable',
    'Expected distinct valid grid variable names.', 'Use two different declared axis names, for example x and y.');
  return {
    xs: axis(o.xDomain, integer(o.xCount ?? count, 2, maxCount, '/xCount'), '/xDomain'),
    ys: axis(o.yDomain, integer(o.yCount ?? count, 2, maxCount, '/yCount'), '/yDomain'),
    variables: [x, y], parameters: o.parameters ?? {}, secondParameters: o.secondParameters ?? o.parameters ?? {},
  };
}

export function sampleGrid(program, options = {}) {
  return result(() => {
    const { xs, ys, variables, parameters } = read(options, false);
    const bound = bind(program, {}, parameters, variables);
    return ok({ grid: { xs, ys, values: ys.map(y => xs.map(x => point(bound, [x, y]))) } });
  });
}

export function sampleVectorField(uProgram, vProgram, options = {}) {
  return result(() => {
    const { xs, ys, variables, parameters, secondParameters } = read(options, true);
    const a = bind(uProgram, {}, parameters, variables);
    const b = bind(vProgram, {}, secondParameters, variables, '/secondProgram', '/secondParameters');
    const values = ys.map(y => xs.map(x => {
      const u = point(a, [x, y]), v = point(b, [x, y]);
      if (u === null || v === null) return null;
      const scale = Math.max(Math.abs(u), Math.abs(v));
      if (scale === 0) return { u, v, magnitude: 0, direction: null };
      const du = u / scale, dv = v / scale, length = Math.hypot(du, dv), magnitude = scale * length;
      return finite(magnitude) ? { u, v, magnitude, direction: [clean(du / length), clean(dv / length)] } : null;
    }));
    return ok({ grid: { xs, ys, values } });
  });
}

function readGrid(value) {
  const input = record(value, ['xs', 'ys', 'values'], '/grid');
  function coords(v, path) {
    const xs = list(v, 2, maxCount, path);
    for (let i = 0; i < xs.length; i++) if (!finite(xs[i]) || (i && (!(xs[i] > xs[i - 1]) || !finite(xs[i] - xs[i - 1])))) {
      fail('invalid-grid', `${path}/${i}`, 'Grid coordinates must be finite and strictly increasing, with finite spacing.', 'Pass a scalar grid from sampleGrid.');
    }
    return xs.map(clean);
  }
  const xs = coords(input.xs, '/grid/xs'), ys = coords(input.ys, '/grid/ys');
  const values = list(input.values, ys.length, ys.length, '/grid/values').map((row, j) =>
    list(row, xs.length, xs.length, `/grid/values/${j}`).map((v, i) => {
      if (v !== null && !finite(v)) fail('invalid-grid', `/grid/values/${j}/${i}`, 'Expected a finite scalar or null.', 'Use null for an undefined grid value.');
      return v === null ? null : clean(v);
    }));
  return { xs, ys, values };
}

const edges = [[0, 1], [1, 2], [3, 2], [0, 3]]; // same orientation on shared edges
function differences(values, level) {
  const ns = values.map(v => v - level);
  return ns.every(finite) ? ns : values.map(v => v / 2 - level / 2);
}
function fraction(a, b, level) {
  if (a === level) return 0;
  if (b === level) return 1;
  const [p, q] = differences([a, b], level).map(Math.abs);
  return p > q ? 1 / (1 + q / p) : (p / q) / (1 + p / q);
}

function contourAt({ xs, ys, values }, level) {
  const segments = [], seen = new Set();
  function add(a, b) {
    const p = `${a[0]},${a[1]}`, q = `${b[0]},${b[1]}`;
    if (p === q) return;
    const key = p < q ? `${p};${q}` : `${q};${p}`;
    if (!seen.has(key)) { seen.add(key); segments.push([a, b]); }
  }
  for (let j = 1; j < ys.length; j++) for (let i = 1; i < xs.length; i++) {
    const v = [values[j - 1][i - 1], values[j - 1][i], values[j][i], values[j][i - 1]];
    if (v.includes(null) || v.every(n => n === level)) continue;
    const pts = [[xs[i - 1], ys[j - 1]], [xs[i], ys[j - 1]], [xs[i], ys[j]], [xs[i - 1], ys[j]]];
    const position = (edge, t) => {
      const [a, b] = edges[edge].map(k => pts[k]);
      return t <= 0 ? a : t >= 1 ? b : [clean(mix(a[0], b[0], t)), clean(mix(a[1], b[1], t))];
    };
    const crossings = [], flat = [];
    const raised = v.map(n => n >= level);
    for (const [e, [a, b]] of edges.entries()) {
      if (v[a] === level && v[b] === level) flat.push(e);
      else if (raised[a] !== raised[b]) crossings.push(e);
    }
    const t = e => { const [a, b] = edges[e]; return fraction(v[a], v[b], level); };
    const at = e => position(e, t(e));
    if (flat.length) {
      for (const e of flat) add(position(e, 0), position(e, 1));
      // A bilinear interpolant with one entire edge at level can also
      // cross the opposite edge; that branch meets the flat edge at equal t.
      if (flat.length === 1) {
        const e = flat[0], opposite = (e + 2) % 4, [a, b] = edges[opposite];
        if (v[a] !== level && v[b] !== level && raised[a] !== raised[b]) add(at(opposite), position(e, t(opposite)));
      }
    } else if (crossings.length === 2) add(at(crossings[0]), at(crossings[1]));
    else if (crossings.length === 4) {
      // The asymptotic decider selects connectivity using the bilinear
      // interpolant rather than the center average, which can disagree.
      const d = differences(v, level), scale = Math.max(...d.map(Math.abs));
      const [a, b, c, f] = d.map(n => n / scale);
      const determinant = a * c - b * f;
      if (determinant > 0) { add(at(0), at(1)); add(at(2), at(3)); }
      else if (determinant < 0) { add(at(0), at(3)); add(at(1), at(2)); }
      else {
        const saddle = [clean(mix(xs[i - 1], xs[i], t(0))), clean(mix(ys[j - 1], ys[j], t(3)))];
        for (const e of crossings) add(at(e), saddle);
      }
    }
  }
  return { level, segments };
}

export function marchingSquares(grid, levels) {
  return result(() => {
    const input = readGrid(grid);
    const seen = new Set();
    const contours = list(levels, 1, maxLevels, '/levels').map((level, i) => {
      if (!finite(level) || seen.has(level)) fail('invalid-level', `/levels/${i}`, 'Contour levels must be finite and distinct.', 'Provide one to sixteen different numeric levels.');
      seen.add(level);
      return clean(level);
    }).map(level => contourAt(input, level));
    return ok({ contours });
  });
}