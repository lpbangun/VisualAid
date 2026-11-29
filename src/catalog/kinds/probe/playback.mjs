import { identifier, list, object, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence } from '../../lib/process/evidence.mjs';
import { addStageOrder, keyedParts } from '../../lib/process/staged-fallback.mjs';
import { bindPanels, compactPlots, rangeStyles, renderView, view, viewSchema } from '../../lib/probe/inner.mjs';

export const id = 'playback';
const frames = list(object({ label: identifier, view: viewSchema }), 2, 8);
export const schema = object({ frames, order: sequenceSchema, intervalMs: { type: 'integer', minimum: 600, maximum: 6000 } }, ['frames']);

export function compile({ frames, order, intervalMs = 1600 }, ctx) {
  const bound = bindPanels(frames, ctx, '/fields/frames', (panel, bind, at) => bind.claim(panel.label, `${at}/label`));
  requireAt(new Set(bound.spec.panels.map(panel => panel.label)).size === frames.length, '/fields/frames', 'Use distinct step labels.');
  if (order) {
    const { spec } = checkSequence(order, ctx, '/fields/order');
    requireAt(spec.steps.length === frames.length && spec.steps.every((step, i) => step.label === bound.spec.panels[i].label),
      '/fields/order', 'Use one checked step per frame with the same labels in the same order.');
  }
  return { ...bound, spec: { ...bound.spec, intervalMs } };
}
export const fallback = ({ order }) => order ? {
  order, parts: keyedParts(order.sequence), relations: order.links, focus: order.sequence.map(id => [id]),
} : null;

function ruler(count) {
  const point = i => 12 + i * 256 / (count - 1);
  return `<svg class="va-player-ruler" width="280" height="24" viewBox="0 0 280 24" aria-hidden="true">
    <path d="M12 12H268" fill="none" stroke="var(--va-rule)" stroke-width="2"/>${Array.from({ length: count }, (_, i) => {
    const x = point(i);
    return `<circle cx="${x}" cy="12" r="4" fill="var(--va-hue-mark)"/><path data-va-position-mark hidden d="M${x} 3l8 9-8 9-8-9z" fill="var(--va-hue-mark)"/>`;
  }).join('')}</svg>`;
}
export function render({ panels }, ctx) {
  return `<div data-va-player hidden class="va-player">
    <div class="va-player-buttons"><button type="button" data-va-play>Play</button><button type="button" data-va-pause>Pause</button><button type="button" data-va-step>Step</button></div>
    <label><span>Position</span><input type="range" min="1" max="${panels.length}" step="1" value="1"></label>
    ${ruler(panels.length)}
    <p role="status" aria-atomic="true" data-va-player-status>Step 1 of ${panels.length}: ${escape(panels[0].label)}</p>
    </div><ol class="va-player-frames" data-va-frames>${panels.map((panel, i) => `<li>
    <h3><span aria-hidden="true">${i + 1}</span><bdi>${escape(panel.label)}</bdi></h3>${renderView(panel, ctx)}</li>`).join('')}</ol>`;
}

export function mount(root, spec, runtime) {
  const controls = root.querySelector('[data-va-player]');
  const [play, pause, step] = controls.querySelectorAll('button');
  const position = controls.querySelector('input');
  const markers = [...controls.querySelectorAll('[data-va-position-mark]')];
  const status = controls.querySelector('[data-va-player-status]');
  const frames = [...root.querySelector('[data-va-frames]').children];
  const win = root.ownerDocument.defaultView;
  const media = win.matchMedia('(prefers-reduced-motion: reduce)');
  const last = frames.length - 1;
  let i = 0, timer = null, dispose, mounted = -1;
  function show() {
    if (media.matches || mounted !== i) { dispose?.(); dispose = undefined; mounted = -1; }
    if (media.matches && [play, pause].includes(root.ownerDocument.activeElement)) position.focus();
    play.hidden = pause.hidden = media.matches;
    play.setAttribute('aria-disabled', String(timer !== null));
    pause.setAttribute('aria-disabled', String(timer === null));
    frames.forEach((frame, j) => {
      if (!media.matches && i !== j && frame.contains(root.ownerDocument.activeElement)) position.focus();
      frame.hidden = !media.matches && i !== j;
      if (i === j) frame.setAttribute('aria-current', 'step');
      else frame.removeAttribute('aria-current');
      // hidden on HTML uses the frame stylesheet; SVG has no hidden semantics.
      markers[j].toggleAttribute('hidden', i !== j);
    });
    if (!media.matches && mounted !== i) {
      mounted = i;
      const child = spec.panels[i];
      dispose = runtime?.mountKind?.(child.kind, frames[i].querySelector('.va-probe-inner'), child.spec);
    }
    position.value = String(i + 1);
    const description = `Step ${i + 1} of ${frames.length}: ${spec.panels[i].label}`;
    position.setAttribute('aria-valuetext', description);
    if (description !== status.textContent) status.textContent = description;
  }
  function stop() { if (timer !== null) win.clearInterval(timer); timer = null; }
  function start() {
    if (media.matches || timer !== null) return;
    if (i === last) i = 0;
    timer = win.setInterval(() => { i = Math.min(i + 1, last); if (i === last) stop(); show(); }, spec.intervalMs);
    show();
  }
  function halt() { stop(); show(); }
  function advance() { stop(); i = (i + 1) % frames.length; show(); }
  function seek() { stop(); i = position.valueAsNumber - 1; show(); }
  controls.hidden = false;
  show();
  const handlers = [[play, 'click', start], [pause, 'click', halt], [step, 'click', advance], [position, 'input', seek], [media, 'change', halt]];
  handlers.forEach(([el, event, handler]) => el.addEventListener(event, handler));
  return () => {
    stop(); dispose?.();
    handlers.forEach(([el, event, handler]) => el.removeEventListener(event, handler));
    controls.hidden = true; play.hidden = pause.hidden = false;
    play.removeAttribute('aria-disabled'); pause.removeAttribute('aria-disabled');
    position.value = '1'; position.removeAttribute('aria-valuetext');
    status.textContent = `Step 1 of ${frames.length}: ${spec.panels[0].label}`;
    frames.forEach((frame, j) => { frame.hidden = false; frame.removeAttribute('aria-current'); markers[j].setAttribute('hidden', ''); });
  };
}

const scope = '[data-va-kind="playback"]';
export const styles = rangeStyles(scope) + compactPlots(scope) + `
${scope} .va-player { display: grid; grid-template-columns: minmax(0,1fr); justify-items: start; gap: .45rem; border-block-start: 2px solid var(--va-hue-mark); padding: .65rem .75rem; background: var(--va-paper-2); }
${scope} .va-player-buttons { display: flex; gap: .4rem; flex-wrap: wrap; }
${scope} button[aria-disabled="true"] { color: var(--va-ink-3); background: var(--va-paper); text-decoration: line-through; }
${scope} label { inline-size: min(100%,280px); display: grid; font-size: .88rem; font-weight: 650; }
${scope} .va-player-ruler { inline-size: min(100%,280px); block-size: auto; }
${scope} [data-va-player-status] { margin: 0; font-size: .88rem; }
${scope} .va-player-frames { list-style: none; padding: 0; display: grid; gap: .85rem; }
${scope} .va-player-frames > li { border-inline-start: 2px solid var(--va-rule); padding-inline-start: .65rem; min-inline-size: 0; }
${scope} .va-player-frames > li[aria-current="step"] { border-inline-start: 4px double var(--va-hue-mark); }
${scope} h3 { display: flex; align-items: baseline; gap: .5em; margin: 0 0 .7rem; font: 700 1rem/1.3 system-ui,sans-serif; }
${scope} h3 > span { color: var(--va-hue-ink); min-inline-size: 1.3em; font-variant-numeric: tabular-nums; }
@media (forced-colors: active) {
  ${scope} .va-player-ruler :is(circle,path[data-va-position-mark]) { fill: currentColor; }
  ${scope} .va-player-ruler path:first-child { stroke: currentColor; }
}
`;

function example(level, caption, prompt, category, labels, unit, measure, series) {
  const sample = dataExample(id, level, { caption, prompt, category, labels, unit, measure, series, fields: {} });
  const { brief } = sample;
  const claims = Object.fromEntries(brief.claims.map(({ id, text }) => [id, text]));
  const steps = series.map(([label, , values]) => {
    const note = `${label}-snapshot`;
    claims[note] = values.map((value, i) => `${labels[i]}: ${value} ${unit === '1' ? '' : unit}`.trim()).join('; ');
    return [label, note];
  });
  const order = addStageOrder(claims, brief.entities, brief.relationships, steps);
  for (const [id, text] of Object.entries(claims)) if (!brief.claims.some(claim => claim.id === id)) brief.claims.push({ ...brief.claims[0], id, text });
  sample.writerPrompt += `\n\nSnapshot order: ${order.links.map(id => claims[id]).join(' ')}`;
  sample.proposal.fields = { frames: series.map(([label]) => ({ label, view: view('bar', { dataset: label }) })), order };
  return sample;
}
export const examples = [
  example('introductory', 'Particles settling out of water', 'In a geology practical, play the snapshots of a model settling jar. Which material reaches its final measured mass first?',
    'Sediment', ['Sand', 'Clay', 'Gravel'], 'g', 'Mass at bottom', [['start', '5 s', [2, 0, 20]], ['short', '20 s', [20, 1, 20]], ['long', '60 s', [20, 12, 20]]]),
  example('advanced', 'Detector counts across an eclipse', 'In an astronomy lab, move through consecutive snapshots from a simulated eclipse. Compare visible-band counts while using the unchanged calibration lamp as a reference.',
    'Channel', ['Blue', 'Red', 'Lamp'], '1', 'Photon counts', [['before', 'Before ingress', [80, 85, 100]], ['in', 'Ingress', [48, 55, 100]],
      ['total', 'Mid-eclipse', [8, 23, 100]], ['out', 'Egress', [46, 61, 100]], ['after', 'After egress', [79, 84, 100]]]),
];
