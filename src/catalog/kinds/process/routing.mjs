import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { describe, distinctNames, lesson } from '../../lib/process/evidence.mjs';
import { arrow, bdi, dot, path, svg, visualStyles } from '../../lib/process/visual.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';

const exactScore = score => score.toFixed(Math.max(2,String(score).split('.')[1]?.length ?? 0));
export const id = 'routing';
export const schema = object({ input: identifier, options: list(object({ relation: identifier,
  selected: { type: 'boolean', description: 'Selected options use flow evidence from the input; unselected options use linked evidence.' } }), 3, 10),
  scores: { ...identifier, description: 'Optional dimensionless category dataset; one 0–1 gate score for every destination.' } }, ['input','options']);
export function compile({ input, options, scores }, ctx) {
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
  if (scores) {
    const data = ctx.dataset(scores, '/fields/scores');
    requireAt(data.kind === 'category' && data.y.unit === '1' && data.rows.length === choices.length && data.rows.every(r=>targets.has(r.entity) && r.y>=0 && r.y<=1), '/fields/scores', 'Supply one checked score from 0 to 1 per destination.');
    const score = new Map(data.rows.map(r=>[r.entity,r.y]));
    for (const c of choices) c.score=score.get(c.id);
  }
  return { spec: { source, choices }, alt: [paragraph(describe(source)), items(choices.map(c =>
    `${c.selected ? 'Selected' : 'Not selected'}: ${describe(c)}${c.score === undefined ? '' : ` Gate score ${exactScore(c.score)} on a 0–1 scale.`} ${c.note}`), false)], diagnostics: [] };
}
export function fallback({ input }, { choices }) {
  const first = choices.find(c => c.selected);
  return { sequence: [input, first.id], links: [first.relation] };
}
export function render({ source, choices }) {
  return `<div class="p-routing"><div class="p-input"><span>Input · ${choices.filter(c => c.selected).length} of ${choices.length} selected</span><h3>${bdi(source.label)}</h3><p>${bdi(source.description)}</p>${choices[0].score === undefined ? '' : '<p class="p-route-legend">Selected branch width follows its gate score.</p>'}</div><ol>${choices.map((c, i) => {
    const status = c.selected ? 'Selected' : 'Not selected';
    const stroke = c.score !== undefined && c.selected ? `<path class="weighted-route" d="M3 18H48" stroke-width="${1.4+12*c.score}"/>` : path('M 3 18 H 48', c.selected ? 'p-line' : 'p-quiet');
    const branch = `<g${c.selected ? '' : ' stroke-dasharray="3 4"'}>${stroke}</g>` + (c.selected ? dot(3, 18, 2.5, 'p-tip') + (c.score === undefined ? arrow(48, 18, 1, 0) : `<path class="p-tip" d="M48 18l-12 ${-3-5*c.score}v${6+10*c.score}Z"/>`) : dot(46, 18, 2.5, 'p-paper'));
    const score = c.score === undefined ? '' : `<div class="p-score"><span>Gate score</span><span>${bdi(exactScore(c.score))}</span><div class="p-score-track" aria-hidden="true"><i style="inline-size:${c.score*100}%"></i></div><div class="p-score-axis" aria-hidden="true"><span>0</span><span>1</span></div></div>`;
    return `<li><div class="p-branch" aria-hidden="true">${svg(48, 36, branch)}</div><div data-route-preview="${i + 1}" class="p-choice${c.selected ? ' p-selected' : ''}" tabindex="0"><div class="p-choice-title"><h3>${bdi(c.label)}</h3><span class="p-status">${status}</span></div><p>${bdi(c.description)}</p>${score}<p class="p-route-explanation" data-route-note="${i + 1}">${bdi(c.note)}</p></div></li>`;
  }).join('')}</ol></div>`;
}
export const styles = visualStyles(id, `
& .p-routing { max-inline-size: 960px; margin-inline: auto; }
& .p-input, & .p-choice { padding: 9px 12px; border: 1px solid var(--va-rule); border-radius: 5px; background: var(--va-paper-2); }
& .p-input { border-inline-start: 4px solid var(--va-hue-mark); }
& .p-status, & .p-input > span { font: ${labelFace()}; color: var(--va-hue-ink); }
& .p-routing h3 { margin: 2px 0; font: ${titleFace()}; }
& .p-routing p { margin: 2px 0; font: ${readingFace()}; }
& .p-routing ol { list-style: none; margin: 0; padding: 0; }
& .p-routing li { display: grid; grid-template-columns: 44px minmax(0, 1fr); padding-block-start: 8px; }
& .p-branch { position: relative; display: grid; align-items: center; }
& .p-branch::before { content: ''; position: absolute; inset-block: -8px 0; inset-inline-start: 2.75px; border-inline-start: 1px solid var(--va-hue-ink); }
& li:last-child .p-branch::before { inset-block-end: 50%; }
& .p-branch svg { position: relative; }
& .weighted-route { fill:none; stroke:var(--va-hue-ink); vector-effect:non-scaling-stroke; }
& .p-score { display:grid; grid-template-columns:1fr auto; gap:2px 8px; font:${labelFace()}; margin:5px 0; }
& .p-score-track, & .p-score-axis { grid-column:1/-1; }
& .p-score-track { height:9px; border:1px solid var(--va-rule); background:var(--va-paper); }
& .p-score-track i { display:block; height:100%; background:var(--va-hue-mark); }
& .p-score-axis { display:flex; justify-content:space-between; color:var(--va-ink-3); }
@media (forced-colors:active) { & .weighted-route { stroke:currentColor; } & .p-score-track i { border-block-start:6px solid currentColor; } }
& .p-choice:is(:hover, :focus-visible) { border-color: var(--va-ink); }
& .p-choice:is(:hover, :focus-visible) .p-route-explanation { text-decoration: underline; text-underline-offset: .16em; }
& .p-choice-title { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 10px; }
& .p-selected { background: var(--va-hue-tint); border-inline-start: 4px solid var(--va-hue-mark); }
& .p-routing :is(.p-route-explanation,.p-route-legend) { color: var(--va-ink-3); font-size: 14px; }
& .p-score-track i { min-inline-size:0; }
@media (forced-colors: active) { & .p-branch::before, & .p-selected { border-color: currentColor; } }
`);

function example(level, caption, prompt, input, choices) {
  const output = Object.fromEntries(choices.map(([name, label, description]) => [name, [label, description]]));
  const links = choices.map(([name, , , note, selected]) => [`route-${name}`, 'input', name, note, selected ? 'flow' : 'linked']);
  const hasScores = choices.every(row=>typeof row[5] === 'number');
  return lesson(id, level, { caption, prompt, parts: { input, ...output }, links, extra: hasScores ? {'gate-score':'Gate scores for this token'} : {},
    datasets: hasScores ? [{id:'gate',claim:'gate-score',kind:'category',x:{label:'Expert'},y:{label:'Gate score',unit:'1'},rows:choices.map(([entity,,,,,y])=>({entity,y}))}] : [],
    fields: { input: 'input', options: choices.map(([name, , , , selected]) => ({ relation: `route-${name}`, selected })), ...(hasScores ? {scores:'gate'} : {}) } });
}
export const examples = [
  example('introductory', 'Where does the parcel go?', 'Show which delivery lane takes a parcel labelled for the east district.', ['East parcel', 'The label specifies the east district.'], [
    ['north', 'North lane', 'This lane serves the north district.', 'This parcel is not assigned to the north lane.', false],
    ['east', 'East lane', 'This lane serves the east district.', 'The yard routes the parcel to the east lane.', true],
    ['south', 'South lane', 'This lane serves the south district.', 'This parcel is not assigned to the south lane.', false],
    ['west', 'West lane', 'This lane serves the west district.', 'This parcel is not assigned to the west lane.', false],
  ]),
  example('advanced', 'Two experts receive a single token', 'In this toy sparse mixture-of-experts layer, identify the two experts chosen by the gate and the experts it leaves idle.', ['Token 17', 'The router scores six experts for this token.'], [
    ['a', 'Expert A', 'Candidate expert.', 'A is below the two winning scores.', false,.06],
    ['b', 'Expert B', 'Second-highest score.', 'The gate sends the token to B.', true,.32],
    ['c', 'Expert C', 'Candidate expert.', 'C is below the two winning scores.', false,.12],
    ['d', 'Expert D', 'Candidate expert.', 'D is below the two winning scores.', false,.03],
    ['e', 'Expert E', 'Highest score.', 'The gate sends the token to E.', true,.40],
    ['f', 'Expert F', 'Candidate expert.', 'F is below the two winning scores.', false,.07],
  ]),
];
