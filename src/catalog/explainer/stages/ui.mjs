import { escape as e, marker } from '../../drawing.mjs';
import { hueById } from '../../tokens.mjs';
import { paragraph, table } from '../../contracts.mjs';
import { renderBlock } from '../../frame.mjs';
import { tickStrip } from '../../lib/presentation.mjs';
import { mount as mountInspector } from '../../lib/inspect.mjs';
export { e };
export const f = (v, n = 2) => Number(v.toFixed(n));
export const button = (text, action, attrs = '') => `<button type="button" data-action="${action}" ${attrs}>${text}</button>`;
export const chips = (label, contents) => `<div class="gx-chips va-segmented" role="group" aria-label="${label}">${contents}</div>`;
export const link = (key, label) => `<button class="gx-key" type="button" data-link="${key}" aria-pressed="false">${label}</button>`;
export const hueTag = (hue, label) => `<span class="gx-huetag">${marker(hueById[hue])}${label}</span>`;
export const part = (key, contents, attrs = '') => `<g data-link="${key}" ${attrs}>${contents}</g>`;
export const slider = (key, name, min, max, step, value, unit = 'unitless') => {
  const ticks = Number.isInteger(step) && (max - min) / step <= 5 ? Array.from({length: (max - min) / step + 1}, (_, i) => min + i * step) : [min, (min + max) / 2, max];
  return `<label class="gx-slider va-slider" data-param="${key}"><span>${name} <output data-value="${key}" data-unit="${e(unit)}">${value}</output></span><input type="range" data-input="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${name} (${unit})">${tickStrip(ticks.map(v => f(v, 2)))}</label>`;
};
export const surface = contents => `<div class="gx-surface">${contents}</div>`;
export const slot = (key, contents, extra = '') => `<div data-output="${key}" ${extra}>${contents}</div>`;
export const live = (key, contents) => `<output class="gx-live" data-text="${key}">${e(contents)}</output>`;
export const plot = (body, h = 256, extra = '') => `<svg class="gx-plot" viewBox="0 0 420 ${h}" aria-hidden="true" ${extra}>${body}</svg>`;
export const text = (x, y, value, cls = '', attrs = '') => `<text x="${x}" y="${y}" class="${cls}" ${attrs}>${e(value)}</text>`;
export const line = (x1, y1, x2, y2, cls = '') => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" class="${cls}"/>`;
export const circle = (x, y, r, cls = '', attrs = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" class="${cls}" ${attrs}/>`;
export const path = (points, cls, close = false) => `<path d="${points.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}${close ? 'Z' : ''}" class="${cls}"/>`;
export const samples = (count, fn) => Array.from({ length: count + 1 }, (_, i) => fn(i / count));
export function arrow(x, y, xx, yy, cls = '') {
  const a = Math.atan2(yy - y, xx - x);
  if (Math.hypot(xx - x, yy - y) < 2) return '';
  return line(x, y, xx, yy, cls) + path([[-.53, 10], [0, 0], [.53, 10]].map(([d, r]) => [xx - r * Math.cos(a + d), yy - r * Math.sin(a + d)]), cls);
}
export const describe = paragraph;
export const values = (labels, rows) => table(labels, rows.map(row => row.map(String)));
const renderAlt = alt => alt.map(renderBlock).join('');
export function update(root, key, html) {
  const node = root.querySelector(`[data-output="${key}"]`);
  if (Array.isArray(html)) html = renderAlt(html);
  if (!node || node.gxMarkup === html) return;
  const active = node.contains(node.ownerDocument.activeElement) ? node.ownerDocument.activeElement : null;
  const action = active?.dataset.action;
  const scroll = node.querySelector('.gx-att-scroll')?.scrollLeft;
  node.innerHTML = html;
  node.gxMarkup = html;
  if (scroll) node.querySelector('.gx-att-scroll')?.scrollTo(scroll,0);
  if (action) [...node.querySelectorAll('[data-action]')].find(el => el.dataset.action === action)?.focus({ preventScroll: true });
}
export function readout(root, key, value) {
  const node = root.querySelector(`[data-text="${key}"]`);
  if (node && node.textContent !== String(value)) node.textContent = value;
}
export function sync(root, key, value, formatted = value) {
  const input = root.querySelector(`[data-input="${key}"]`);
  if (input && input.value !== String(value)) input.value = value;
  const number = root.querySelector(`[data-value="${key}"]`);
  if (number && number.textContent !== String(formatted)) number.textContent = formatted;
  if (number?.dataset.unit && input) input.setAttribute('aria-valuetext', `${formatted} ${number.dataset.unit}`);
}
export const panel = (controls, chart, status, alt, footer = '') => ({
  html: `<div class="gx-controls">${controls}</div>${surface(slot('chart', chart))}${live('status', status)}${footer}<details class="gx-alt"><summary>Text alternative</summary>${slot('alt', renderAlt(alt))}</details>`,
  alt,
});

export function wire(root, ctx, draw, { actions = {}, input = {}, change = {}, drag, dragFocus = 'x', keys } = {}) {
  const abort = new AbortController(), options = { signal: abort.signal };
  const chart = root.querySelector('[data-output="chart"]');
  let previous, disposeInspection;
  const redraw = () => {
    draw();
    if (chart.firstElementChild !== previous) {
      const restoreFocus = chart === chart.ownerDocument.activeElement;
      disposeInspection?.();
      previous = chart.firstElementChild;
      chart.setAttribute('data-va-inspection', '');
      chart.setAttribute('data-va-direct', '');
      chart.setAttribute('aria-label', 'Inspect figure');
      const nodes = [...chart.querySelectorAll('[data-link]:not(button):not(.gx-pin), .rx-bin')];
      nodes.forEach((el, i) => {
        const group = el.dataset.link;
        const name = el.querySelector('bdi, text, span')?.textContent?.trim() || el.getAttribute('aria-label') || group?.replaceAll('-', ' ') || `Bin ${i+1}`;
        const value = el.querySelector('small,strong')?.textContent?.trim();
        const r = { key:String(i), group, name, hue:'blue', rows:value ? [['',value]] : [], order:i };
        const svg = el.ownerSVGElement;
        if (svg) {
          const box = el.getBBox();
          const m = svg.getScreenCTM()?.inverse().multiply(el.getScreenCTM());
          if (!m) return;
          const p = new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(m);
          [r.x,r.y] = [p.x,p.y];
          svg.dataset.vaPlot = 'xy';
          el.dataset.vaDatum = JSON.stringify(r);
        } else el.dataset.vaPartDatum = JSON.stringify(r);
      });
      disposeInspection = mountInspector(chart);
      if (restoreFocus) chart.focus({ preventScroll:true });
    }
    ctx.highlight();
  };
  root.addEventListener('click', ev => {
    const key = ev.target.closest('[data-action]')?.dataset.action;
    if (key) actions[key.split(':')[0]]?.(key.split(':').slice(1).join(':'));
  }, options);
  for (const [event, handlers] of [['input', input], ['change', change]]) root.addEventListener(event, ev => {
    handlers[ev.target.dataset.input]?.(ev.target.value);
  }, options);
  if (keys) root.addEventListener('keydown', keys, options);
  if (drag) {
    const chart = root.querySelector('[data-output="chart"]');
    let id = null;
    function move(ev) {
      const svg = chart.querySelector('svg[data-drag-plot]') ?? chart.querySelector('svg');
      const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
      const pos = p.matrixTransform(svg.getScreenCTM().inverse());
      drag(pos.x, pos.y);
    }
    chart.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || id !== null || !ev.target.closest('[data-drag]')) return;
      id = ev.pointerId;
      chart.setPointerCapture(id);
      if (dragFocus) root.querySelector(`[data-input="${dragFocus}"]`)?.focus({ preventScroll: true });
      move(ev);
    }, options);
    chart.addEventListener('pointermove', ev => { if (ev.pointerId === id) move(ev); }, options);
    chart.addEventListener('lostpointercapture', () => { id = null; }, options);
  }
  const off = ctx.subscribe(redraw);
  redraw();
  return () => { disposeInspection?.(); off(); abort.abort(); };
}
