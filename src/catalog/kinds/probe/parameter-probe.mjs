import { identifier, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindView, compactPlots, decodeView, rangeStyles, renderView, view, viewSchema } from '../../lib/probe/inner.mjs';
import { datasetList } from './small-multiples.mjs';

export const id = 'parameter-probe';
const number = { type: 'number', minimum: -1e6, maximum: 1e6 };
const parameter = object({ label: identifier, pointer: { type: 'string', minLength: 2, maxLength: 180, pattern: '^(?:/(?:[^~/]|~[01])+)+$',
  description: 'JSON Pointer to an existing scalar in the inner kind’s fields.' }, min: number, max: number, step: number, initial: number,
  choices: list(identifier, 2, 7) }, ['label', 'pointer', 'min', 'max', 'step', 'initial']);
export const schema = object({ view: viewSchema, parameters: list(parameter, 1, 3), datasets: datasetList }, ['view', 'parameters']);

function grid(parameters) {
  const pointers = new Set(), labels = new Set();
  const knobs = parameters.map(({ label, pointer, min, max, step, initial, choices }, i) => {
    const at = `/fields/parameters/${i}`;
    const million = 1e6;
    const [a, b, d, start] = [min, max, step, initial].map(value => Math.round(value * million));
    requireAt([a, b, d, start].every((n, j) => n / million === [min, max, step, initial][j]), at, 'Use at most six decimal places.');
    requireAt(d > 0 && b > a && (b - a) % d === 0 && (b - a) / d < 7, at, 'Use 2–7 evenly spaced settings and a positive step.');
    requireAt(start >= a && start <= b && (start - a) % d === 0, `${at}/initial`, 'The initial value must be on the slider grid.');
    requireAt(!pointers.has(pointer) && !labels.has(label), at, 'Do not reuse a field pointer or a label.');
    pointers.add(pointer); labels.add(label);
    const ticks = Array.from({ length: (b - a) / d + 1 }, (_, j) => (a + j * d) / million);
    requireAt(!choices || choices.length === ticks.length, `${at}/choices`, 'Supply one binding ID per tick in order.');
    return { label, min, max, step, initial, ticks, pointer, choices };
  });
  const total = knobs.reduce((n, knob) => n * knob.ticks.length, 1);
  requireAt(total >= 3 && total <= 24, '/fields/parameters', 'Use 3–24 setting combinations so each can be checked and compared offline.');
  const positions = knobs.reduce((rows, knob) => rows.flatMap(row => knob.ticks.map((_, k) => [...row, k])), [[]]);
  const initial = positions.findIndex(row => row.every((tick, i) => knobs[i].ticks[tick] === knobs[i].initial));
  return { knobs, positions, initial };
}

function substitute(kind, fields, knobs, position) {
  const recipe = structuredClone(fields);
  knobs.forEach(({ pointer, ticks, choices }, i) => {
    const at = `/fields/parameters/${i}/pointer`;
    const parts = pointer.slice(1).split('/').map(p => p.replaceAll('~1', '/').replaceAll('~0', '~'));
    const key = parts.pop();
    let parent = recipe;
    for (const part of parts) {
      requireAt(parent && typeof parent === 'object' && Object.hasOwn(parent, part), at, 'Point to an existing inner field.');
      parent = parent[part];
    }
    requireAt(parent && typeof parent === 'object' && Object.hasOwn(parent, key) &&
      typeof parent[key] === (choices ? 'string' : 'number'), at, 'Bind an existing numeric field, or supply choices for a string field.');
    const initial = knobs[i].initial;
    const expected = choices ? choices[ticks.indexOf(initial)] : initial;
    requireAt(parent[key] === expected, at, 'The inner field must match the declared initial setting.');
    parent[key] = choices ? choices[position[i]] : ticks[position[i]];
  });
  return view(kind, recipe);
}

function sampleIndices(count, initial) {
  const indices = count <= 4 ? Array.from({ length: count }, (_, i) => i) : [0, Math.round((count - 1) / 3), Math.round(2 * (count - 1) / 3), count - 1];
  if (!indices.includes(initial)) indices[1 + +(Math.abs(indices[2] - initial) < Math.abs(indices[1] - initial))] = initial;
  return indices.sort((a, b) => a - b);
}

export function compile({ view: base, parameters, datasets }, ctx) {
  const { knobs, positions, initial } = grid(parameters);
  const fields = decodeView(base, '/fields/view');
  const labels = knobs.map(({ label }, i) => ctx.claim(label, `/fields/parameters/${i}/label`));
  requireAt(new Set(labels).size === labels.length, '/fields/parameters', 'Use distinct visible parameter labels.');
  const alt = [], diagnostics = [], fallbackUsed = new Set();
  const samples = new Set(sampleIndices(positions.length, initial));
  const panels = positions.map((position, i) => {
    const context = { ...ctx, dataset(id, path) { if (samples.has(i)) fallbackUsed.add(id); return ctx.dataset(id, path); } };
    const values = position.map((tick, j) => knobs[j].ticks[tick]);
    const label = values.map((value, j) => `${labels[j]}: ${value}`).join(' · ');
    const child = bindView(substitute(base.kind, fields, knobs, position), context, '/fields/view');
    alt.push(paragraph(label), ...child.alt);
    for (const d of child.diagnostics) if (!diagnostics.some(item => JSON.stringify(item) === JSON.stringify(d))) diagnostics.push(d);
    return { label, values, ...child.inner };
  });
  datasets?.forEach((id, i) => requireAt(fallbackUsed.has(id), `/fields/datasets/${i}`, 'Use a dataset shown in the sampled fallback panels.'));
  return { spec: { initial, panels, knobs: knobs.map(({ min, max, step, initial }, i) => ({ label: labels[i], min, max, step, initial })) }, alt, diagnostics };
}

export function fallback({ view: base, parameters, datasets }) {
  const { knobs, positions, initial } = grid(parameters);
  const fields = decodeView(base, '/fields/view');
  return { panels: sampleIndices(positions.length, initial).map(i => ({
    settings: knobs.map(({ ticks, label }, j) => ({ label, value: ticks[positions[i][j]] })),
    view: substitute(base.kind, fields, knobs, positions[i]),
  })), ...(datasets ? { datasets } : {}) };
}

export function render({ knobs, panels, initial }, ctx) {
  // Pre-render the bound grid for static hosts. On interactive hosts the
  // mount dispatcher recompiles expression children from each panel's replay.
  return `<div class="va-knobs" data-va-knobs hidden>${knobs.map(({ label, min, max, step, initial }) => `<label>
    <span><bdi>${escape(label)}</bdi><output aria-hidden="true">${initial}</output></span>
    <input type="range" aria-label="${escape(label)}" min="${min}" max="${max}" step="${step}" value="${initial}">
    <span class="va-ends" aria-hidden="true"><bdi>${min}</bdi><bdi>${max}</bdi></span></label>`).join('')}</div>
    <p class="va-setting" data-va-setting role="status" aria-atomic="true">${escape(panels[initial].label)}</p>
    <div data-va-current>${renderView(panels[initial], ctx)}</div>
    ${panels.map(panel => `<template data-va-setting-view>${renderView(panel, ctx)}</template>`).join('')}`;
}

export function mount(root, spec, runtime) {
  const controls = root.querySelector('[data-va-knobs]');
  const inputs = [...controls.querySelectorAll('input')];
  const outputs = [...controls.querySelectorAll('output')];
  const panel = root.querySelector('[data-va-current]');
  const status = root.querySelector('[data-va-setting]');
  const templates = [...root.querySelectorAll('[data-va-setting-view]')];
  const original = [...panel.childNodes];
  let at = spec.initial, dispose;
  function mountInner() {
    const child = spec.panels[at];
    dispose = runtime?.mountKind?.(child.kind, panel.firstElementChild, child.spec);
  }
  function change() {
    const values = inputs.map(input => input.valueAsNumber);
    const next = spec.panels.findIndex(p => p.values.every((value, i) => value === values[i]));
    if (next < 0 || next === at) return;
    dispose?.();
    at = next;
    panel.replaceChildren(templates[at].content.cloneNode(true));
    mountInner();
    if (!root.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.animate?.([{ opacity: .55 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
    }
    values.forEach((value, i) => { outputs[i].value = String(value); });
    status.textContent = spec.panels[at].label;
  }
  mountInner();
  controls.hidden = false;
  controls.addEventListener('input', change);
  return () => {
    dispose?.();
    controls.removeEventListener('input', change);
    controls.hidden = true;
    panel.replaceChildren(...original);
    status.textContent = spec.panels[spec.initial].label;
    inputs.forEach((input, i) => { outputs[i].value = input.value = String(spec.knobs[i].initial); });
  };
}

const scope = '[data-va-kind="parameter-probe"]';
export const styles = rangeStyles(scope) + compactPlots(scope) + `
${scope} .va-knobs { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,12rem),1fr)); gap: .85rem 1.25rem; padding: .8rem 1rem; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: .5rem; }
${scope} label { display: grid; min-inline-size: 0; gap: .1rem; }
${scope} label span { display: flex; align-items: baseline; justify-content: space-between; gap: .4rem; font-size: .88rem; font-weight: 500; }
${scope} output { color: var(--va-hue-ink); font: 500 1.25rem/1.1 'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
${scope} .va-ends, ${scope} .va-setting { color: var(--va-ink-3); font-size: .84rem; }
${scope} .va-knobs:not([hidden]) + .va-setting { position: absolute; inline-size: 1px; block-size: 1px; clip-path: inset(50%); overflow: hidden; }
${scope} .va-knobs:not([hidden]) ~ [data-va-current] { margin-block-start: .7rem; }
`;

const intro = dataExample(id, 'introductory', { caption: 'How incline affects travel distance', prompt: 'In a classroom mechanics trial, vary the ramp angle and compare the rolling distance across three floor surfaces.',
  category: 'Surface', labels: ['Felt', 'Cork', 'Wood'], unit: 'cm', measure: 'Travel distance',
  series: [['low', 'Ramp at 5°', [10, 20, 70]], ['middle', 'Ramp at 10°', [20, 35, 70]], ['high', 'Ramp at 15°', [30, 50, 70]]], fields: {} });
const advanced = dataExample(id, 'advanced', { caption: 'Three fee policies across account tiers', prompt: 'In a public-finance workshop, vary each office’s selected fee schedule independently. Find which office charges most at each account tier.',
  category: 'Account tier', labels: ['Basic', 'Plus', 'Pro', 'Studio', 'Team', 'Enterprise'], unit: '$', measure: 'Monthly fee',
  series: [['a0', 'North / Base', [0, 10, 25, 33, 48, 85]], ['a1', 'North / Revised', [5, 15, 25, 38, 52, 83]], ['b0', 'Central / Base', [5, 10, 25, 36, 54, 82]],
    ['b1', 'Central / Revised', [10, 15, 25, 39, 50, 76]], ['c0', 'South / Base', [5, 12, 25, 34, 50, 88]], ['c1', 'South / Revised', [3, 8, 25, 39, 54, 89]]], fields: {} });
function configure(example, fields, labels, note) {
  for (const [id, text] of Object.entries(labels)) example.brief.claims.push({ id, text, scope: 'source-backed', sources: ['lesson'], modelInput: 'allow' });
  example.writerPrompt += `\n\nSource settings: ${note}`;
  example.proposal.fields = fields;
  return example;
}
export const examples = [
  configure(intro, { view: view('bar', { dataset: 'middle' }), datasets: ['low', 'middle', 'high'],
    parameters: [{ label: 'angle', pointer: '/dataset', min: 5, max: 15, step: 5, initial: 10, choices: ['low', 'middle', 'high'] }] },
  { angle: 'Ramp angle (°)' }, 'The three ramp settings were 5°, 10° and 15°, with separate measured datasets.'),
  configure(advanced, { view: view('grouped-bar', { datasets: ['a0', 'b0', 'c0'] }),
    parameters: ['a', 'b', 'c'].map((letter, i) => ({ label: `office-${letter}`, pointer: `/datasets/${i}`, min: 0, max: 1, step: 1, initial: 0, choices: [`${letter}0`, `${letter}1`] })) },
  { 'office-a': 'North schedule', 'office-b': 'Central schedule', 'office-c': 'South schedule' }, 'For each office, setting 0 is Base and 1 is Revised.'),
];
