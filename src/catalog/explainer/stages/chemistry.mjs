import { activation, concentrationAt, energyAt, fixed, fmt, particleBox, rateConstant, tickBox } from './models.mjs';
import { arrow, button, chips, circle, describe, line, link, panel, part, path, plot, readout, samples, slider, sync, text, update, values, wire } from './ui.mjs';

const temp = s => slider('temperature', 'Temperature (relative)', 1, 5, 1, s.temperature);
const density = s => slider('concentration', 'Starting concentration', 1, 4, 1, s.concentration);
const catalyst = s => `<label class="gx-switch"><input type="checkbox" data-input="catalyst" ${s.catalyst ? 'checked' : ''}> Use a catalyst</label>`;
const inputs = { temperature: (ctx, v) => ctx.set({ temperature: +v }), concentration: (ctx, v) => ctx.set({ concentration: +v }) };
function syncInputs(root, s) {
  sync(root, 'temperature', s.temperature); sync(root, 'concentration', s.concentration);
  const el = root.querySelector('[data-input="catalyst"]');
  if (el) el.checked = s.catalyst;
}
function boxFigure(box, s, count) {
  const particles = box.particles.map((p, i) => circle(20 + p.x, 25 + p.y, 7, 'particle', `data-particle="${i}"`)).join('');
  const chart = plot(`<rect x="20" y="25" width="380" height="190" rx="8" class="box-wall"/>` + part('particles', particles) +
    text(21, 240, `${box.particles.length} particles`, 'tick') + text(399, 240, 'Fixed volume', 'tick', 'text-anchor="end"'), 255);
  const status = count ? `${box.hits} new contacts · ${fixed(box.ticks / 60, 1)} s simulated` : `${box.particles.length} particles · relative speed scale √${s.temperature}`;
  return [chart, status, boxAlt(box, s)];
}
function boxAlt(box, s) {
  return [describe(`Fixed 380 × 190 model box. ${box.particles.length} particles; relative temperature ${s.temperature}, concentration ${s.concentration}. ${box.hits} new pair contacts through ${fixed(box.ticks / 60, 2)} simulated seconds; ${box.contacts.size} pairs currently overlap. Disks reflect at walls; overlaps count once per encounter, without changing velocity.`),
    values(['Particle', 'x', 'y', 'Speed'], box.particles.map((p, i) => [i + 1, fmt(p.x), fmt(p.y), fmt(Math.hypot(p.vx, p.vy))]))];
}
function particleStage(count) {
  return { hue: count ? 'green' : 'orange', family: count ? 'Process and time' : 'Scene and model', glyph: count ? '›' : '⬡', model: ['kinetics'],
    params: ['temperature', 'concentration'], targets: ['particles'],
    render(models, s) {
      const [chart, status, alt] = boxFigure(particleBox(models.kinetics, s.concentration, s.temperature), s, count);
      return panel(`<div class="gx-controls-grid">${temp(s)}${density(s)}</div>${chips('Particle motion', button('Advance 1 s', 'advance') + button('Play', 'play', 'aria-pressed="false"') + button('Reset', 'reset'))}`,
        chart, status, alt, `<div class="gx-keys">${link('particles', count ? 'Pair contacts' : '⬡ Particle positions')}</div>`);
    },
    mount(root, models, ctx) {
      let box, settings, playing = false, frame = 0, last = 0, remainder = 0;
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      const play = root.querySelector('[data-action="play"]');
      const detail = root.querySelector('details');
      const svg = () => root.querySelector('svg');
      const replace = () => {
        const [chart, status, alt] = boxFigure(box, ctx.state, count);
        update(root, 'chart', chart); readout(root, 'status', status); update(root, 'alt', alt);
      };
      function paint(exact = false) {
        svg().querySelectorAll('[data-particle]').forEach((dot, i) => {
          dot.setAttribute('cx', box.particles[i].x + 20); dot.setAttribute('cy', box.particles[i].y + 25);
          dot.classList.toggle('contact', [...box.contacts].some(id => Math.floor(id / box.particles.length) === i || id % box.particles.length === i));
        });
        if (exact || box.ticks % 6 === 0) {
          if (count) readout(root, 'status', `${box.hits} new contacts · ${fixed(box.ticks / 60, 1)} s simulated`);
          if (exact || detail.open) update(root, 'alt', boxAlt(box, ctx.state));
        }
      }
      function stop() {
        playing = false; cancelAnimationFrame(frame); last = 0; remainder = 0;
        play.textContent = 'Play'; play.setAttribute('aria-pressed', 'false');
      }
      function reduced() { stop(); play.hidden = ctx.reducedMotion || media.matches; if (box) paint(true); }
      function loop(time) {
        if (!playing) return;
        if (last) remainder += Math.min(60, time - last);
        last = time;
        let ticks = 0;
        while (remainder >= 1000 / 60 && ticks < 4) { tickBox(box); remainder -= 1000 / 60; ticks++; }
        if (ticks) paint();
        frame = requestAnimationFrame(loop);
      }
      const reset = () => {
        stop(); box = particleBox(models.kinetics, ctx.state.concentration, ctx.state.temperature); replace();
      };
      const cleanup = wire(root, ctx, () => {
        const key = `${ctx.state.temperature}:${ctx.state.concentration}`;
        if (key !== settings) { settings = key; reset(); syncInputs(root, ctx.state); }
      }, { input: Object.fromEntries(Object.entries(inputs).map(([k, fn]) => [k, v => fn(ctx, v)])), actions: {
        advance: () => { stop(); for (let i = 0; i < 60; i++) tickBox(box); paint(true); }, reset,
        play: () => {
          if (ctx.reducedMotion || media.matches) return;
          if (playing) { stop(); paint(true); return; }
          playing = true; play.textContent = 'Pause'; play.setAttribute('aria-pressed', 'true'); frame = requestAnimationFrame(loop);
        },
      } });
      reduced(); media.addEventListener('change', reduced);
      const refresh = () => { if (detail.open) { stop(); paint(true); } };
      detail.addEventListener('toggle', refresh);
      const visibility = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) { stop(); paint(true); } });
      visibility.observe(root);
      return () => { stop(); cleanup(); visibility.disconnect(); media.removeEventListener('change', reduced); detail.removeEventListener('toggle', refresh); };
    },
  };
}
export const particlesStage = particleStage(false);
export const collisionStage = particleStage(true);

const axisText = (x, y, v, anchor = 'start') => text(x, y, v, 'tick', `text-anchor="${anchor}"`);
function energyFigure(m, s) {
  const px = p => 60 + 320 * p, py = e => 211 - 24 * e;
  const peak = activation(m, s.catalyst), other = activation(m, !s.catalyst);
  const grid = [0, 2, 4, 6].map(v => line(60, py(v), 380, py(v), v ? 'grid' : 'axis') + axisText(47, py(v) + 5, v, 'end')).join('');
  const points = switchOn => samples(90, p => [px(p), py(energyAt(m, p, switchOn))]);
  const chart = plot(grid + line(60, 35, 60, 211, 'axis') + path(points(!s.catalyst), 'reference') + path(points(s.catalyst), 'curve') +
    part('barrier', arrow(220, 202, 220, py(peak) + 8, 'probe-head') + circle(px(.5), py(peak), 5, 'point') +
      text(232, py(peak) - 9, `Peak ${peak}`, 'note')) +
    text(60, 25, 'Energy (relative)') + axisText(60, 236, 'Reactants') + axisText(380, 236, 'Products', 'end'), 253);
  return [chart, `Activation barrier ${peak} · ${s.catalyst ? 'with' : 'without'} catalyst`,
    [describe(`Solid: ${s.catalyst ? 'catalyzed' : 'uncatalyzed'} route, barrier ${peak}. Dashed comparison: barrier ${other}. Both start at 0 and end at ${m.product}; the peak is halfway along the reaction coordinate.`),
      values(['Progress', 'Selected', 'Other route'], [0, .25, .5, .75, 1].map(p => [`${100 * p}%`, fmt(energyAt(m, p, s.catalyst)), fmt(energyAt(m, p, !s.catalyst))]))]];
}
export const energyStage = { hue: 'orange', family: 'Scene and model', glyph: '⬡', model: ['kinetics'], params: ['catalyst'], targets: ['barrier'],
  render(models, s) {
    const [chart, status, alt] = energyFigure(models.kinetics, s);
    return panel(catalyst(s), chart, status, alt, `<div class="gx-keys">${link('barrier', '↑ Activation barrier')}<span>– – Other route</span></div>`);
  },
  mount(root, models, ctx) {
    return wire(root, ctx, () => {
      const [chart, status, alt] = energyFigure(models.kinetics, ctx.state);
      syncInputs(root, ctx.state); update(root, 'chart', chart); readout(root, 'status', status); update(root, 'alt', alt);
    }, { change: { catalyst: () => ctx.set({ catalyst: !ctx.state.catalyst }) } });
  },
};
function rateFigure(m, s, compare) {
  const { temperature: t, concentration: c, catalyst } = s;
  const k = rateConstant(m, t, catalyst), baseline = rateConstant(m, t, !catalyst), half = 1 / (c * k);
  const px = t => 62 + 316 * t / 40, py = c => 216 - 44 * c;
  const grid = [0, 1, 2, 3, 4].map(v => line(62, py(v), 378, py(v), v ? 'grid' : 'axis') + axisText(47, py(v) + 5, v, 'end')).join('') +
    [0, 10, 20, 30, 40].map(v => line(px(v), 40, px(v), 216, v ? 'grid' : 'axis') + axisText(px(v), 238, v, 'middle')).join('');
  const curve = rate => samples(100, p => [px(p * 40), py(concentrationAt(c, rate, p * 40))]);
  const mark = half <= 40 ? line(px(half), py(c / 2), px(half), 216, 'probe') + circle(px(half), py(c / 2), 5, 'point') +
    text(px(half) + (half > 30 ? -10 : 10), py(c / 2) - 10, '½ C₀', 'note', half > 30 ? 'text-anchor="end"' : '') : '';
  const chart = plot(grid + (compare ? path(curve(baseline), 'reference') : '') + part('curve', path(curve(k), 'curve') + mark) +
    text(62, 26, 'Reactant concentration') + text(378, 259, 'Time (s)', 'tick', 'text-anchor="end"'), 268);
  const status = `k = ${fmt(k, 5)} · half-life ≈ ${fmt(half, 1)} s${half > 40 ? ' (off chart)' : ''}`;
  const alt = [describe(`Selected solid curve: C(t) = C₀ / (1 + C₀kt), with C₀ = ${c}, k = ${fmt(k, 8)}, relative temperature ${t}, ${catalyst ? 'catalyst on' : 'catalyst off'}. Half-life ${fmt(half, 4)} s.${compare ? ` Dashed: same temperature and starting concentration, catalyst ${!catalyst ? 'on' : 'off'}, k = ${fmt(baseline, 8)}.` : ''}`),
    values(['Time (s)', 'Selected', ...(compare ? ['Other route'] : [])], [0, 5, 10, 15, 20, 25, 30, 35, 40].map(v => [v, fmt(concentrationAt(c, k, v), 5), ...(compare ? [fmt(concentrationAt(c, baseline, v), 5)] : [])]))];
  return [chart, status, alt];
}
function rateStage(compare) {
  const base = { hue: compare ? 'red' : 'blue', family: compare ? 'Probe' : 'Quantity', glyph: compare ? '▲' : '■' };
  return { ...base, model: ['kinetics'], params: ['temperature', 'concentration', 'catalyst'], targets: ['curve'],
    render(models, s) {
      const [chart, status, alt] = rateFigure(models.kinetics, s, compare);
      return panel(`<div class="gx-controls-grid">${temp(s)}${density(s)}</div>${catalyst(s)}`, chart, status, alt,
        `<div class="gx-keys">${link('curve', '━ Selected concentration curve')}${compare ? '<span>– – Other route</span>' : ''}</div>`);
    },
    mount(root, models, ctx) {
      return wire(root, ctx, () => {
        const [chart, status, alt] = rateFigure(models.kinetics, ctx.state, compare);
        syncInputs(root, ctx.state); update(root, 'chart', chart); readout(root, 'status', status); update(root, 'alt', alt);
      }, { input: Object.fromEntries(Object.entries(inputs).map(([k, fn]) => [k, v => fn(ctx, v)])), change: { catalyst: () => ctx.set({ catalyst: !ctx.state.catalyst }) } });
    },
  };
}
export const curveStage = rateStage(false);
export const compareStage = rateStage(true);
