import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence, describe, distinctNames, edgeText, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { arrow, bdi, block, dash, key, labelLines, numbered, path, svg, text, title, visualStyles } from '../../lib/process/visual.mjs';

export const id = 'staged-scene';
const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
export const schema = object({
  parts: list(object({ entity: identifier, shape: { type: 'string', enum: ['rect', 'ellipse', 'diamond', 'channel'] }, x: integer(8, 438), y: integer(8, 228), width: integer(34, 464), height: integer(24, 244) }), 2, 12),
  relations: list(identifier, 0, 20),
  order: { ...sequenceSchema, description: 'Stage entities supply labels and notes. Links are directed from each stage to the next.' },
  focus: { ...list(list(identifier, 0, 12), 2, 12, false), description: 'One set of emphasized scene entity IDs per stage.' },
});

export function compile(fields, ctx) {
  const seen = new Set();
  const parts = fields.parts.map(({ entity, shape, x, y, width, height }, i) => {
    const at = `/fields/parts/${i}`;
    requireAt(x + width <= 472 && y + height <= 252, at, 'Fit the entire shape inside the 480 × 260 scene with an 8-unit margin.', { code: 'scene-bounds' });
    requireAt(!seen.has(entity), `${at}/entity`, 'Give each part a single stable position.'); seen.add(entity);
    return { ...ctx.entity(entity, `${at}/entity`), shape, x, y, width, height };
  });
  distinctNames(parts, '/fields/parts');
  const byId = new Map(parts.map(p => [p.id, p]));
  const relations = fields.relations.map((id, i) => {
    const at = `/fields/relations/${i}`, r = ctx.relation(id, at);
    const a = byId.get(r.from), b = byId.get(r.to);
    requireAt(a && b, at, 'Both endpoints must occur in the same picture.', { code: 'scene-endpoint' });
    const apart = a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y;
    const inside = b.shape === 'rect' && a.x > b.x && a.y > b.y && a.x + a.width < b.x + b.width && a.y + a.height < b.y + b.height;
    requireAt(r.kind === 'inside' ? inside : r.kind === 'above' ? a.y + a.height <= b.y : apart, at,
      'Place contained parts inside a rectangle, upper parts entirely above lower ones, and leave space between linked parts.', { code: 'scene-geometry' });
    return r;
  });
  const { spec } = checkSequence(fields.order, ctx, '/fields/order');
  distinctNames(spec.steps, '/fields/order/sequence');
  requireAt(fields.focus.length === spec.steps.length, '/fields/focus', 'Supply one focus set per stage in order.');
  const sets = new Set();
  const stages = spec.steps.map((step, i) => {
    const focus = fields.focus[i], key = [...focus].sort().join('/');
    requireAt(!sets.has(key) && (!i || focus.length), `/fields/focus/${i}`, 'Use distinct sets of emphasized parts. Only the first stage may be an overview.', { code: 'no-op-stage' });
    focus.forEach((part, j) => requireAt(seen.has(part), `/fields/focus/${i}/${j}`, 'Emphasize a part already present in the scene.'));
    sets.add(key);
    return { ...step, focus, focusLabels: focus.map(id => byId.get(id).label) };
  });
  const alt = [items(parts.map(describe), false), ...(relations.length ? [items(relations.map(edgeText), false)] : []),
    items(stages.map((s, i) => `${describe(s)} ${s.focus.length ? `Emphasis: ${s.focusLabels.join(', ')}.` : 'Overview of all parts.'}${spec.edges[i] ? ` ${spec.edges[i]}` : ''}`))];
  return { spec: { parts, relations, stages }, alt, diagnostics: [] };
}
export const fallback = ({ order }) => order;

const center = p => [p.x + p.width / 2, p.y + p.height / 2];
function endpoint(p, dx, dy) {
  const [x, y] = center(p), ax = 2 * Math.abs(dx) / p.width, ay = 2 * Math.abs(dy) / p.height;
  const extent = p.shape === 'ellipse' ? Math.hypot(ax, ay) : p.shape === 'diamond' ? ax + ay : Math.max(ax, ay);
  return [x + dx / extent, y + dy / extent];
}
function shape(p) {
  const [x, y] = center(p);
  if (p.shape === 'rect') return block(p.x, p.y, p.width, p.height, 'p-part', 5);
  if (p.shape === 'channel') {
    const right = p.x + p.width, base = p.y + p.height, half = p.width / 4, wave = p.y + 5;
    return path(`M ${p.x} ${p.y} V ${base} H ${right} V ${p.y}`, 'p-part') +
      path(`M ${p.x} ${wave} q ${half / 2} -5 ${half} 0 t ${half} 0 t ${half} 0 t ${half} 0`, 'p-quiet');
  }
  if (p.shape === 'diamond') return path(`M ${p.x} ${y} L ${x} ${p.y} L ${p.x + p.width} ${y} L ${x} ${p.y + p.height} Z`, 'p-part');
  return `<ellipse class="p-part" cx="${x}" cy="${y}" rx="${p.width / 2}" ry="${p.height / 2}"/>`;
}
export function render({ parts, relations, stages }, { hue }) {
  const first = stages[0], get = new Map(parts.map(p => [p.id, p]));
  const top = Math.max(0, Math.min(...parts.map(p => p.y)) - 12);
  const bottom = Math.min(260, Math.max(...parts.map(p => p.y + p.height)) + 12);
  const connectors = relations.filter(r => ['flow', 'linked'].includes(r.kind)).map(r => {
    const a = get.get(r.from), b = get.get(r.to), [x, y] = center(a), [tx, ty] = center(b), dx = tx - x, dy = ty - y;
    const horizontal = a.x + a.width < b.x || b.x + b.width < a.x;
    const port = horizontal ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    const [sx, sy] = endpoint(a, ...port), [ex, ey] = endpoint(b, -port[0], -port[1]);
    const middle = horizontal ? (sx + ex) / 2 : (sy + ey) / 2;
    const elbows = horizontal ? `H ${middle} V ${ey} H ${ex}` : `V ${middle} H ${ex} V ${ey}`;
    return `<g>${title(edgeText(r))}<g ${r.kind === 'linked' ? dash(hue) : ''}>${path(`M ${sx} ${sy} ${elbows}`, 'p-quiet')}</g>${r.kind === 'flow' ? arrow(ex, ey, ...port) : ''}</g>`;
  }).join('');
  // Larger components are painted first so inset parts remain visible regardless of proposal order.
  const drawings = [...parts].sort((a, b) => b.width * b.height - a.width * a.height).map(p => {
    const [x, y] = center(p), contains = relations.some(r => r.kind === 'inside' && r.to === p.id);
    const candidates = labelLines(p.label, p.width * (p.shape === 'diamond' ? .55 : .94) - 6, 16);
    const labels = (p.height >= 45 || candidates?.length === 1 ? candidates : null) || [parts.indexOf(p) + 1];
    const baseline = contains ? p.y + 11 * labels.length : p.shape === 'channel' ? y + 3 : y;
    return {
      part: `<g data-scene-part="${p.id}"${first.focus.includes(p.id) ? ' class="p-active"' : ''}>${title(describe(p))}${shape(p)}</g>`,
      name: labels.map((label, i) => text(x, baseline + (i - (labels.length - 1) / 2) * 20, label, 'p-direct')).join(''),
    };
  });
  // Keep routes underneath the labels, but above part fills so that the
  // entire transfer remains visible if it crosses a surrounding part.
  const artwork = drawings.map(d => d.part).join(''), names = drawings.map(d => d.name).join('');
  return `<div class="p-stage-deck"><form data-scene-control hidden>${segments('Stage', stages.map(({ label }, i) => [i, `${i + 1}. ${label}`]))}</form><div class="p-step-buttons va-segmented" data-scene-navigation hidden><button type="button">← Previous</button><button type="button">Next →</button></div></div>` +
    svg(480, bottom - top, `<g transform="translate(0 ${-top})">${artwork}${connectors}${names}</g>`) +
    `<ol class="p-scene-static" data-scene-static>${stages.map(s => `<li><strong>${bdi(s.label)}</strong> — ${bdi(s.description)} <span>${bdi(s.focus.length ? `Emphasis: ${s.focusLabels.join(', ')}.` : 'Overview of all parts.')}</span></li>`).join('')}</ol>` +
    `<div class="p-scene-note" data-scene-note aria-live="polite" hidden><strong></strong><p></p><small></small></div>` + key(numbered(parts), 'Scene parts');
}
import { segments } from '../../lib/presentation.mjs';

export function mount(root, spec) {
  const control = root.querySelector('[data-scene-control]'), choices = [...control.querySelectorAll('input')];
  const selected = () => Number(control.querySelector('input:checked').value);
  const note = root.querySelector('[data-scene-note]'), summary = root.querySelector('[data-scene-static]');
  const navigation = root.querySelector('[data-scene-navigation]');
  const [previous, next] = navigation.querySelectorAll('button');
  const parts = Array.from(root.querySelectorAll('[data-scene-part]'));
  if (!choices.length || !note || !summary || parts.length !== spec.parts.length) throw new TypeError('Missing staged scene markup or data.');
  const [label, description, emphasis] = note.children;
  function show() {
    const i = selected(), stage = spec.stages[i];
    if (!stage) return;
    parts.forEach(part => part.classList.toggle('p-active', stage.focus.includes(part.dataset.scenePart)));
    previous.disabled = i === 0;
    next.disabled = i === spec.stages.length - 1;
    label.textContent = `${i + 1} / ${spec.stages.length} · ${stage.label}`;
    description.textContent = stage.description;
    emphasis.textContent = stage.focus.length ? `Emphasis: ${stage.focusLabels.join(', ')}.` : 'Overview of all parts.';
  }
  const move = delta => {
    const choice = choices[Math.max(0, Math.min(spec.stages.length - 1, selected() + delta))];
    choice.checked = true;
    show();
    if ((delta < 0 ? previous : next).disabled) choice.focus();
  };
  const back = () => move(-1), advance = () => move(1);
  choices[0].checked = true;
  show(); summary.hidden = true; control.hidden = false; note.hidden = false; navigation.hidden = false;
  control.addEventListener('change', show);
  previous.addEventListener('click', back); next.addEventListener('click', advance);
  return () => {
    control.removeEventListener('change', show);
    choices[0].checked = true; show();
    previous.removeEventListener('click', back); next.removeEventListener('click', advance);
    control.hidden = true; summary.hidden = false; note.hidden = true; navigation.hidden = true;
    previous.disabled = next.disabled = false;
    for (const child of note.children) child.textContent = '';
  };
}
export const styles = visualStyles(id, `
& .p-figure { max-inline-size: 960px; }
& .p-figure .p-direct { font: 600 17.5px system-ui, sans-serif; paint-order: stroke; stroke: var(--va-paper-2); stroke-width: 3; stroke-linejoin: round; }
& .p-stage-deck:has([data-scene-control]:not([hidden])) { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; border: 1px solid var(--va-grid); background: var(--va-paper-2); padding: 10px; border-radius: 8px; }
& .p-stage-deck label { margin: 0; min-inline-size: 0; font: 500 12px/1.45 'JetBrains Mono', monospace; }
& .p-stage-deck :is(button, select) { min-block-size: 36px; font: 14px/1.35 'Inter Tight', system-ui, sans-serif; }
& .p-step-buttons { display: flex; flex-wrap: wrap; gap: 6px; }
& .p-part { fill: var(--va-paper-2); stroke: var(--va-rule); stroke-width: 1.7; stroke-linejoin: round; transition: fill 180ms ease; }
@media (prefers-reduced-motion: reduce) { & .p-part { transition: none; } }
& .p-active .p-part { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 3.2; stroke-dasharray: 9 5; }
& .p-scene-note { border-inline-start: 3px solid var(--va-hue-mark); padding: 8px 10px; margin-block: .45rem 1rem; font: 16px/1.4 'Source Serif 4', Georgia, serif; background: var(--va-paper-2); }
& .p-scene-note strong { font: 500 13px/1.4 'JetBrains Mono', monospace; color: var(--va-hue-ink); }
& .p-scene-note > p { margin-block: .15rem; }
@media (forced-colors: active) {
  & .p-part, & .p-active .p-part { fill: var(--va-paper); stroke: currentColor; }
  & .p-scene-note { border-color: currentColor; }
}
`);

function example(level, caption, prompt, parts, relations, steps, moves, focus) {
  const order = Object.keys(steps), links = orderedLesson(order, moves);
  return lesson(id, level, { caption, prompt, parts: { ...Object.fromEntries(Object.entries(parts).map(([name, [label, note]]) => [name, [label, note]])), ...steps }, links: [...relations, ...links],
    fields: { parts: Object.entries(parts).map(([entity, [, , shape, x, y, width, height]]) => ({ entity, shape, x, y, width, height })),
      relations: relations.map(([id]) => id), order: sequenceOf(order, links), focus } });
}
export const examples = [
  example('introductory', 'Moving a boat through a canal lock', 'Keep the canal layout fixed and trace which area matters in each step of going uphill.', {
    lower: ['Lower reach', 'The approach has the lower water level.', 'channel', 18, 151, 112, 56],
    lock: ['Lock chamber', 'Water in the chamber can be raised or lowered.', 'channel', 181, 108, 124, 86],
    upper: ['Upper reach', 'The exit has the higher water level.', 'channel', 354, 62, 109, 56],
  }, [['enter','lower','lock','A boat enters the chamber at the lower level.'], ['exit','lock','upper','A boat leaves toward the upper reach after the chamber fills.']], {
    approach: ['Approach', 'The boat waits in the lower reach until the chamber matches its level.'], lift: ['Raise', 'Once the boat is inside, the lower gate closes and the chamber fills.'],
    leave: ['Leave', 'The upper gate opens when the two levels match.'],
  }, ['The boat enters before filling begins.', 'The boat leaves only after filling.'], [['lower'], ['lock'], ['upper']]),
  example('advanced', 'A feedback loop holds a tank near its setpoint', 'Use the same layout in every stage to distinguish the water path from the measurement and control loop.', {
    reservoir: ['Process tank', 'The tank level is the controlled quantity.', 'rect', 316, 36, 145, 108], inlet: ['Inlet valve', 'Opening the valve increases inflow.', 'diamond', 140, 46, 112, 88],
    sensor: ['Level sensor', 'The transmitter measures the tank level.', 'ellipse', 327, 174, 126, 65], controller: ['Controller', 'The controller compares measured level with the setpoint.', 'rect', 130, 176, 131, 61],
    supply: ['Supply', 'Feed is available upstream of the valve.', 'rect', 10, 67, 101, 46],
  }, [['supply-valve','supply','inlet','Feed reaches the inlet valve.'], ['water-path','inlet','reservoir','Water entering through the valve raises the level.'],
    ['measure','reservoir','sensor','The current level is transmitted by the sensor.'], ['report','sensor','controller','The transmitter sends the level reading to the controller.'],
    ['command','controller','inlet','The controller commands a change in valve opening.']], {
    dip: ['Load changes', 'Increased withdrawal lowers the tank level.'], read: ['Measure the dip', 'The measured level falls below the setpoint.'],
    correct: ['Correct the error', 'The controller calls for more inflow and the valve opens further.'], settle: ['Return toward setpoint', 'With greater inflow, the tank level moves back toward the setpoint.'],
  }, ['The transmitter reports the falling level.', 'The controller acts on the measured error.', 'The inflow change acts on the tank.'], [['reservoir'], ['sensor'], ['controller','inlet'], ['inlet','reservoir']]),
];
