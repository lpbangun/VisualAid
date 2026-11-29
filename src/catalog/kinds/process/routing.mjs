import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { describe, distinctNames, lesson } from '../../lib/process/evidence.mjs';
import { arrow, bdi, dash, dot, fits, flag, path, svg, text, title, visualStyles } from '../../lib/process/visual.mjs';

export const id = 'routing';
export const schema = object({ input: identifier, options: list(object({ relation: identifier,
  selected: { type: 'boolean', description: 'Selected options use flow evidence from the input; unselected options use linked evidence.' } }), 3, 10) });
export function compile({ input, options }, ctx) {
  const source = ctx.entity(input, '/fields/input'), targets = new Set();
  const choices = options.map(({ relation, selected }, i) => {
    const at = `/fields/options/${i}/relation`, r = ctx.relation(relation, at);
    requireAt(r.from === input && r.kind === (selected ? 'flow' : 'linked') && !targets.has(r.to), at,
      'Each distinct option needs evidence from the input: flow for selected, linked for not selected.', { code: 'routing-evidence' });
    targets.add(r.to);
    return { ...r.toEntity, relation, selected, note: r.text };
  });
  distinctNames(choices, '/fields/options');
  const chosen = choices.filter(c => c.selected).length;
  requireAt(chosen >= 1 && chosen <= 4 && chosen < choices.length, '/fields/options', 'Route to one to four options, leaving at least one option unselected.', { code: 'routing-selection' });
  return { spec: { source, choices }, alt: [paragraph(describe(source)), items(choices.map(c =>
    `${c.selected ? 'Selected' : 'Not selected'}: ${describe(c)} ${c.note}`), false)], diagnostics: [] };
}
export function fallback({ input }, { choices }) {
  const first = choices.find(c => c.selected);
  return { sequence: [input, first.id], links: [first.relation] };
}
export function render({ source, choices }, { hue }) {
  const h = 30 * choices.length, mid = h / 2;
  return `<div class="p-routing"><div class="p-input p-key-item" data-route-preview="0" tabindex="0"><span>Input</span><strong>${bdi(source.label)}</strong></div>` +
    svg(120, h, dot(7, mid, 4, 'p-tip') + choices.map((c, i) => {
      const y = 15 + 30 * i, d = `M 7 ${mid} C 52 ${mid} 66 ${y} 109 ${y}`;
      return `<g>${title(c.note)}<g ${c.selected ? dash(hue) : 'stroke-dasharray="2 6"'}>${path(d, c.selected ? 'p-line' : 'p-quiet')}</g>${c.selected ? arrow(110, y, 1, 0) + flag(116, y, hue, 10) : dot(113, y, 3, 'p-paper')}</g>`;
    }).join(''), true) + `<div class="p-options">${choices.map((c, i) => `<div class="p-key-item" data-route-preview="${i + 1}" tabindex="0"><span class="p-status" aria-hidden="true">${c.selected ? '✓' : '○'}</span><span><span class="p-sr">${c.selected ? 'Selected' : 'Not selected'}: </span>${bdi(c.label)}</span></div>`).join('')}</div>` +
    `<div class="p-route-notes">${[source, ...choices].map((c, i) => `<div class="p-detail" data-route-note="${i}"><strong>${bdi(c.label)}: </strong>${bdi(i === 0 ? c.description : `${c.selected ? 'Selected' : 'Not selected'}. ${c.description} ${c.note}`)}</div>`).join('')}</div></div>`;
}
export const styles = visualStyles(id, `
& .p-routing { display: grid; grid-template-columns: minmax(0, 1fr) minmax(3.2rem, 26%) minmax(0, 1.8fr); align-items: center; max-inline-size: 35rem; margin-inline: auto; }
& .p-routing .p-figure { inline-size: 100%; block-size: 100%; min-block-size: 0; }
& .p-routing :is(.p-line, .p-quiet, .p-paper) { vector-effect: non-scaling-stroke; }
& .p-input { display: flex; flex-direction: column; align-items: flex-end; text-align: end; padding-inline-end: .28rem; }
& .p-input > span:first-child { font-weight: 700; color: var(--va-hue-ink); font-size: .75rem; }
& .p-options { display: grid; grid-auto-rows: minmax(2.4rem, 1fr); }
& .p-options .p-key-item { align-content: center; line-height: 1.2; }
& .p-status { font-weight: 700; color: var(--va-hue-ink); }
& .p-sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
& .p-route-notes { grid-column: 1 / -1; font-size: .875rem; }
${Array.from({ length: 11 }, (_, i) => `& .p-routing:has([data-route-preview="${i}"]:is(:hover, :focus), [data-route-note="${i}"]:hover) [data-route-note="${i}"] { display: block; }`).join('\n')}
`);

function example(level, caption, prompt, input, choices) {
  const output = Object.fromEntries(choices.map(([name, label, description]) => [name, [label, description]]));
  const links = choices.map(([name, , , note, selected]) => [`route-${name}`, 'input', name, note, selected ? 'flow' : 'linked']);
  return lesson(id, level, { caption, prompt, parts: { input, ...output }, links,
    fields: { input: 'input', options: choices.map(([name, , , , selected]) => ({ relation: `route-${name}`, selected })) } });
}
export const examples = [
  example('introductory', 'Where does the parcel go?', 'Show which delivery lane takes a parcel labelled for the east district.', ['East parcel', 'The label specifies the east district.'], [
    ['north', 'North lane', 'This lane serves the north district.', 'This parcel is not assigned to the north lane.', false],
    ['east', 'East lane', 'This lane serves the east district.', 'The yard routes the parcel to the east lane.', true],
    ['south', 'South lane', 'This lane serves the south district.', 'This parcel is not assigned to the south lane.', false],
    ['west', 'West lane', 'This lane serves the west district.', 'This parcel is not assigned to the west lane.', false],
  ]),
  example('advanced', 'Two experts receive a single token', 'In this toy sparse mixture-of-experts layer, identify the two experts chosen by the gate and the experts it leaves idle.', ['Token 17', 'The router scores six experts for this token.'], [
    ['a', 'Expert A', 'Gate score 0.06.', 'A is below the two winning scores.', false],
    ['b', 'Expert B', 'Gate score 0.32.', 'The gate sends the token to B, the second-highest score.', true],
    ['c', 'Expert C', 'Gate score 0.12.', 'C is below the two winning scores.', false],
    ['d', 'Expert D', 'Gate score 0.03.', 'D is below the two winning scores.', false],
    ['e', 'Expert E', 'Gate score 0.40.', 'The gate sends the token to E, the highest score.', true],
    ['f', 'Expert F', 'Gate score 0.07.', 'F is below the two winning scores.', false],
  ]),
];
