import { clamp, descend, fmt, gradientAt, heightAt, slopeAt } from './models.mjs';
import { arrow, button, chips, circle, describe, f, line, link, panel, part, path, plot, readout, samples, slider, sync, text, update, values, wire } from './ui.mjs';

const base = { hue: 'teal', family: 'Space and function', glyph: '●', model: ['calculus'] };
const xControl = x => slider('x', 'Point x', -2, 2, .05, x, 'x units');
const yControl = y => slider('y', 'Point y', -2, 2, .05, y, 'y units');
const getPoint = s => [s.x, s.y];
const coords = (xy, n = 3) => `(${xy.map(v => fmt(v, n)).join(', ')})`;
const sx = x => 210 + x * 56, sy = y => 210 - y * 24;
function sliceFigure(m, s, secant) {
  const x = s.x, dx = secant ? s.offset : 0, y = m.a * x * x;
  const slope = slopeAt(m, x, dx), x2 = x + dx, y2 = m.a * x2 * x2;
  const curve = path(samples(100, t => { const u = -3 + t * 6; return [sx(u), sy(m.a * u * u)]; }), 'curve');
  const bounds = [-3, -2, -1, 0, 1, 2, 3].map(v => line(sx(v), 31, sx(v), 220, v === 0 ? 'axis' : 'grid') + text(sx(v), 239, v, 'tick', 'text-anchor="middle"')).join('') +
    [0, 2, 4, 6].map(v => line(42, sy(v), 378, sy(v), v === 0 ? 'axis' : 'grid') + text(31, sy(v) + 5, v, 'tick', 'text-anchor="end"')).join('');
  // Intersect the line with the plot rectangle so the axes stay uncluttered.
  const ray = t => y + slope * (t - x);
  let lo = -3, hi = 3;
  if (slope) {
    const cross = [x + (-.42 - y) / slope, x + (7.45 - y) / slope].sort((a, b) => a - b);
    lo = Math.max(lo, cross[0]); hi = Math.min(hi, cross[1]);
  }
  const run = secant ? dx : .75, runY = y + slope * run;
  const ruler = path([[sx(x),sy(y)],[sx(x+run),sy(y)],[sx(x+run),sy(runY)]],'rise-run',true)+
    line(sx(x),sy(y),sx(x+run),sy(y),'guide')+line(sx(x+run),sy(y),sx(x+run),sy(runY),'guide')+
    (dx?circle(sx(x2),sy(y2),5,'point-second'):'');
  const target = secant ? 'secant' : 'tangent';
  const chart = plot(bounds + path([...samples(80,t=>{const q=-3+t*6;return [sx(q),sy(m.a*q*q)];}),[378,210],[42,210]],'calc-fill',true)+curve+
    part(target,ruler+line(sx(lo),sy(ray(lo)),sx(hi),sy(ray(hi)),'probe'))+
    circle(sx(x),sy(y),20,'gx-hit','data-drag="point"')+circle(sx(x),sy(y),6,'point no-hit')+
    text(42,24,`f(x) = ${m.a}x²`,'gx-direct')+text(377,24,dx?'Secant': 'Tangent','note','text-anchor="end"')+text(390,216,'x'),252,'data-drag-plot')+
    `<div class="gx-measure" data-link="${target}"><span>Run <b>${fmt(run)} x</b></span><span>Rise <b>${fmt(runY-y,3)} y</b></span><span>Slope <b>${fmt(slope,3)} y/x</b></span></div>`;
  return [chart, `${dx ? 'Secant' : 'Tangent'} slope = ${fmt(slope, 4)} · point ${coords([x, y])}`,
    [describe(`Upward parabola f(x) = ${m.a}x² on −3 ≤ x ≤ 3. ${dx ? `Secant joins ${coords([x, y], 5)} to ${coords([x2, y2], 5)}; horizontal run ${fmt(dx)}, vertical rise ${fmt(y2 - y, 5)} and slope ${fmt(slope, 6)}.` : `The tangent goes through ${coords([x, y], 5)} with slope 2 × ${m.a} × ${fmt(x)} = ${fmt(slope, 6)}. A run of ${run} has rise ${fmt(runY-y,6)}.`}`),
      values(['x', 'f(x)'], [-3, -2, -1, 0, 1, 2, 3].map(x => [x, fmt(m.a * x * x)]))]];
}
function sliceStage(secant) {
  const target = secant ? 'secant' : 'tangent';
  return { ...base, params: ['x', ...(secant ? ['offset'] : [])], targets: [target],
    render(models, s) {
      const [chart, status, alt] = sliceFigure(models.calculus, s, secant);
      return panel(`<div class="gx-controls-grid">${xControl(s.x)}${secant ? slider('offset', 'Gap Δx', 0, 1, .05, s.offset, 'x units') : ''}</div>`, chart, status, alt,
        `<div class="gx-keys"><span>● f(x) slice</span>${link(target, secant ? '– – Secant / tangent' : '– – Tangent')}</div>`);
    },
    mount(root, models, ctx) {
      const setX = x => ctx.set({ x });
      return wire(root, ctx, () => {
        const [chart, status, alt] = sliceFigure(models.calculus, ctx.state, secant);
        sync(root, 'x', ctx.state.x); sync(root, 'offset', ctx.state.offset); update(root, 'chart', chart); readout(root, 'status', status); update(root, 'alt', alt);
      }, { input: { x: v => setX(+v), offset: v => ctx.set({ offset: +v }) }, drag: px => setX(f(Math.round(clamp((px - 210) / 56, -2, 2) * 20) / 20)) });
    },
  };
}
export const tangentStage = sliceStage(false);
export const secantStage = sliceStage(true);

function surfaceFigure(m, s, pathMode = false) {
  const a = s.orbit * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  const depth = (x, y) => x * sin + y * cos;
  const project = (x, y, z = heightAt(m, x, y)) => [210 + 51 * (x * cos - y * sin), 173 + 21 * depth(x, y) - z * 12.5];
  const floor = path([[-2.4,-2.4],[2.4,-2.4],[2.4,2.4],[-2.4,2.4]].map(([x,y]) => project(x,y,0)), 'floor', true);
  const steps = 12, range = 4.6, u = i => -range / 2 + i * range / steps;
  const quads = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
    const x = u(i), xx = u(i + 1), y = u(j), yy = u(j + 1);
    const h = heightAt(m,(x+xx)/2,(y+yy)/2);
    quads.push({ depth: depth((x + xx) / 2, (y + yy) / 2), mark: path([[x,y],[xx,y],[xx,yy],[x,yy]].map(([x,y]) => project(x,y)), `mesh mesh-${h>4?3:h>2?2:1}`, true) });
  }
  quads.sort((a, b) => a.depth - b.depth);
  const [x, y] = getPoint(s), z = heightAt(m, x, y), grad = gradientAt(m, x, y), n = Math.hypot(...grad);
  const d = Math.min(.88, n * .35) / (n || 1), p = project(x, y), p0 = project(x, y, 0), p1 = project(x + d * grad[0], y + d * grad[1], z + d * n * n);
  const floorTip = project(x + d * grad[0], y + d * grad[1], 0);
  const trail = s.walk.length?s.walk:[[x,y]], start = trail[0], end = trail.at(-1);
  const trace = trail.flatMap((b,i) => {
    if (!i) return [project(...b)];
    const a = trail[i-1];
    return samples(16,t=>project(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])));
  });
  const route = part('path',path(trace,'route-under')+path(trace,'route')+trail.slice(0,-1).map(q=>circle(...project(...q),4,'gx-surface-waypoint')).join('')+
    circle(...project(...end),6,'point')+(trail.length>1?text(project(...start)[0]+10,project(...start)[1]-10,'Start','note'):'') );
  const chart = plot(floor+quads.map(q => q.mark).join('')+(pathMode?route:line(...p0,...p,'guide')+
    part('gradient',arrow(...p0,...floorTip,'probe')+arrow(...p,...p1,'gradient-arrow')+circle(...p,5.5,'point')))+
    text(17,26,pathMode?'On the surface':'Height surface','gx-direct')+text(17,244,`View ${s.orbit}°`,'tick')+text(395,244,'z = f(x, y)','note','text-anchor="end"'),255);
  return [chart, `Height ${fmt(z, 4)} · gradient ${coords(grad, 4)} · |∇f| ${fmt(n, 4)}`,
    [describe(`Bowl z = ${m.a}x² + ${m.b}y², minimum (0, 0, 0). At ${coords([x, y])}, height is ${fmt(z, 5)}, gradient is ${coords(grad, 5)} and its magnitude is ${fmt(n, 5)}. ${n ? 'The solid arrow points uphill along the tangent plane; the dashed arrow is its projection onto the floor. Drawn length is capped.' : 'The gradient is zero, so there is no uphill arrow.'} Camera yaw ${s.orbit}°.`)]];
}
export const surfaceStage = { ...base, params: ['x', 'y', 'orbit'], targets: ['gradient'],
  render(models, s) {
    const [chart, status, alt] = surfaceFigure(models.calculus, s);
    return panel(`<div class="gx-controls-grid">${xControl(s.x)}${yControl(s.y)}</div>`, chart, status, alt,
      `<div class="gx-keys">${link('gradient', '→ Uphill gradient')}<span>– – Floor direction</span>${button('Orbit ↺', 'left', 'aria-label="Orbit left"')}${button('Orbit ↻', 'right', 'aria-label="Orbit right"')}${button('Reset view', 'view')}</div>`);
  },
  mount(root, models, ctx) {
    const orbit = by => ctx.set({ orbit: (ctx.state.orbit + by + 360) % 360 });
    return wire(root, ctx, () => {
      const [chart, status, alt] = surfaceFigure(models.calculus, ctx.state);
      sync(root, 'x', ctx.state.x); sync(root, 'y', ctx.state.y); update(root, 'chart', chart); readout(root, 'status', status); update(root, 'alt', alt);
    }, { input: { x: v => ctx.set({ x: +v }), y: v => ctx.set({ y: +v }) }, actions: { left: () => orbit(-15), right: () => orbit(15), view: () => ctx.set({ orbit: 34 }) } });
  },
};
const levels = [.25, 1, 2, 4];
function contourFigure(m, s, stepping) {
  const trail = stepping && s.walk.length ? s.walk : [getPoint(s)];
  const xy = trail.at(-1), [x, y] = xy, z = heightAt(m, x, y), grad = gradientAt(m, x, y), n = Math.hypot(...grad);
  const p = (x, y) => [210 + x * 40, 133 - y * 40];
  const grid = [-3, -2, -1, 0, 1, 2, 3].map(v => line(...p(v, -2.7), ...p(v, 2.7), v ? 'grid' : 'axis') +
    text(p(v, 0)[0], 257, v, 'tick', 'text-anchor="middle"')).join('') +
    [-2, -1, 0, 1, 2].map(v => line(...p(-3.7, v), ...p(3.7, v), v ? 'grid' : 'axis') + text(52, p(0, v)[1] + 5, v, 'tick', 'text-anchor="end"')).join('');
  const radii = h => [Math.sqrt(h / m.a), Math.sqrt(h / m.b)];
  const rings = [...levels].reverse().map(h => {
    const [rx, ry] = radii(h);
    return path(samples(80, t => p(rx * Math.cos(t * 2 * Math.PI), ry * Math.sin(t * 2 * Math.PI))), `ring ring-${h===4?'outer':h===.25?'inner':'middle'}`, true);
  }).join('');
  const labels = levels.map((h, i) => {
    const [rx, ry] = radii(h), angle = [2.9, 3.9, 2.5, 3.45][i];
    const [u,v] = p(rx * Math.cos(angle), ry * Math.sin(angle));
    return text(u,v+5,h,'ring-label','text-anchor="middle"');
  }).join('');
  const factor = Math.min(.85, n / 2) / (n || 1);
  const route = stepping ? part('path', path(trail.map(xy => p(...xy)), 'route') + trail.slice(0, -1).map(xy => circle(...p(...xy), 4, 'waypoint')).join('') + circle(...p(x, y), 6, 'point')) :
    part('contours', arrow(...p(x, y), ...p(x + grad[0] * factor, y + grad[1] * factor), 'gradient-arrow') + circle(...p(x, y), 6, 'point'));
  const chart = plot(grid + part('contours', rings + labels) + route + text(17,23,stepping?'On the contour map':'Height looking down','gx-direct') + text(366, 138, 'x') + text(216, 24, 'y'), 270);
  let status = `At ${coords(xy)} · height ${fmt(z, 4)}`;
  if (stepping) status = `Step ${trail.length - 1} · ${coords(xy)} · height ${fmt(z, 4)}`;
  const candidate = descend(m, xy, s.rate), blocked = candidate.some((v, i) => Math.abs(v) > (i ? 2.65 : 3.65));
  if (stepping && blocked) status += ' · next step leaves plot; lower η';
  else if (stepping && trail.length >= 16) status += ' · trace limit reached';
  const alt = [describe(`Elliptical contours of z = ${m.a}x² + ${m.b}y² at heights ${levels.join(', ')}. Current position ${coords(xy, 6)}; height ${fmt(z, 6)}; gradient ${coords(grad, 6)}.${stepping ? ` Learning rate ${fmt(s.rate)}.${blocked ? ' Next step is outside the visible chart.' : ''}` : ''}`)];
  if (stepping) alt.push(values(['Step', 'x', 'y', 'Height'], trail.map(([x, y], i) => [i, fmt(x, 6), fmt(y, 6), fmt(heightAt(m, x, y), 6)])));
  return [chart, status, alt, candidate, blocked || trail.length >= 16];
}
function mapStage(stepping, twin = false) {
  return { ...base, ...(stepping ? { hue: 'red', family: 'Probe', glyph: '▲' } : {}),
    params: ['x', 'y', ...(stepping ? ['rate', 'walk'] : []), ...(twin?['orbit']:[])], targets: stepping ? ['path', 'contours'] : ['contours'],
    render(models, s) {
      const [chart, status, alt] = contourFigure(models.calculus, s, stepping);
      const controls = stepping ? `<div class="gx-controls-grid">${slider('rate', 'Learning rate η', .05, .95, .05, s.rate, 'unitless')}</div>${chips('Run descent', button('Take one step →', 'step')+button('Reset path', 'reset')+(twin?button('Orbit ↻','right')+button('Reset view','view'):''))}` :
        `<div class="gx-controls-grid">${xControl(s.x)}${yControl(s.y)}</div>`;
      if (twin) alt.push(describe(`Both views share the same step numbers and coordinates. The surface draws each path segment at the bowl height. View angle ${s.orbit} degrees.`));
      const canvas = twin ? twinChart(models.calculus,s,chart) : chart;
      return panel(controls, canvas, status, alt, `<div class="gx-keys">${link('contours', '◎ Equal-height lines')}${stepping ? link('path', '▲ Descent path') : '<span>→ Uphill</span>'}</div>`);
    },
    mount(root, models, ctx) {
      const m = models.calculus;
      return wire(root, ctx, () => {
        const [chart, status, alt, , blocked] = contourFigure(m, ctx.state, stepping);
        for (const key of ['x', 'y', 'rate']) sync(root, key, ctx.state[key]);
        if (twin) alt.push(describe(`Surface and map show the same path. View angle ${ctx.state.orbit} degrees.`));
        update(root,'chart',twin?twinChart(m,ctx.state,chart):chart);readout(root,'status',status);update(root,'alt',alt);
        root.querySelector('[data-action="step"]')?.setAttribute('aria-disabled', String(blocked));
      }, { input: { x: v => ctx.set({ x: +v }), y: v => ctx.set({ y: +v }), rate: v => ctx.set({ rate: +v }) }, actions: {
        reset: () => ctx.set({ walk: [] }), right:()=>ctx.set({orbit:(ctx.state.orbit+15)%360}),view:()=>ctx.set({orbit:34}), step: () => {
          const [, , , candidate, blocked] = contourFigure(m, ctx.state, true);
          if (!blocked) ctx.set({ walk: [...(ctx.state.walk.length ? ctx.state.walk : [getPoint(ctx.state)]), candidate] });
        },
      } });
    },
  };
}
function twinChart(m,s,contour) {
  return `<div class="gx-twin">${surfaceFigure(m,s,true)[0]}${contour}</div>`;
}
export const contourStage = mapStage(false);
export const descentStage = mapStage(true);
export const twinStage = mapStage(true,true);
