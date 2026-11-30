import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { describe, distinctNames, lesson } from '../../lib/process/evidence.mjs';
import { arrow, bdi } from '../../lib/process/visual.mjs';
import { diagram, glyph, link, palette, part, stylesFor, svgPlot } from '../../lib/process/inspection.mjs';
export { mount } from '../../lib/process/inspection.mjs';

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
  const score=choices[0].score!==undefined, spacing=score?76:58, start=score?92:77, last=start+spacing*(choices.length-1), w=334,h=last+spacing/2;
  const status=c=>c.selected?'Selected':'Not selected';
  const rows=choices.map((c,i)=>{
    const y=start+i*spacing, hue=palette(0,1), key=`branch-${i}`, end=c.selected?69:73, d=`M24 ${y}H${end}`;
    const stroke=part(`<path class="${score&&c.selected?'weighted-route':'branch-route'}${!c.selected?' branch-idle':''}" d="${d}"${score&&c.selected?` stroke-width="${2+10*c.score}"`:''}/>`,key,`${source.label} → ${c.label}`,[['Route',status(c)],['Gate score',score?exactScore(c.score):null],['Description',c.note]],{x:51,y,route:[[24,y],[end,y]],order:1+3*i,hue:hue.id,neutral:!c.selected,readoutOnly:true});
    const card=part(`<rect class="rt-card" x="81" y="${y-spacing/2+5}" width="247" height="${spacing-10}" rx="6"/>`,`destination-${i}`,c.label,[['Route',status(c)],['Gate score',score?exactScore(c.score):null],['Description',c.description]],{x:119,y:y-5,order:2+3*i,hue:hue.id,neutral:!c.selected,readoutOnly:true});
    const meter=score?`<path class="rt-track" d="M93 ${y+17}H${93+173}"/>${part(`<rect class="rt-bar" x="93" y="${y+12}" width="${Math.max(2,c.score*173)}" height="10" rx="1"/>`,`score-${i}`,c.label,[['Gate score',exactScore(c.score)]],{x:93+Math.max(2,c.score*173)/2,y:y+17,order:3+3*i,hue:hue.id,neutral:!c.selected,readoutOnly:true})}<text x="318" y="${y+17}" class="rt-value" dominant-baseline="central" text-anchor="end" ${link(`score-${i}`)}>${exactScore(c.score)}</text>`:'';
    return `<g data-va-hue="${hue.id}"${c.selected?'':' class="rt-idle"'}>${stroke}${c.selected?`<g ${link(key)}><path class="rt-arrow" d="M78 ${y}l-12 -7v14z"/></g>`:`<circle class="rt-open" ${link(key)} cx="77" cy="${y}" r="4"/>`}${card}
      <foreignObject x="91" y="${y+(score?-27:-17)}" width="227" height="${score?31:34}"><div class="rt-label" ${link(`destination-${i}`)}><strong>${bdi(c.label)}</strong><span>${c.selected?glyph(hue):''}${status(c)}</span></div></foreignObject>${meter}</g>`;
  }).join('');
  const input=part('<rect class="rt-input" x="5" y="3" width="323" height="33" rx="6"/>','source',source.label,[['Role','Input'],['Description',source.description]],{x:160,y:20,order:0});
  const trunk=part(`<path class="rt-trunk" d="M24 36V${last}"/>`,'trunk','Input distribution',[['Source',source.label],['Options',choices.length]],{x:24,y:56,route:[[24,36],[24,last]],order:1});
  return diagram(`<svg ${svgPlot} class="p-figure" viewBox="0 0 ${w} ${h}" aria-hidden="true">${trunk}${input}<foreignObject x="13" y="5" width="305" height="30"><div class="rt-label" ${link('source')}><strong>${bdi(source.label)}</strong><span>${choices.filter(c=>c.selected).length} of ${choices.length} selected</span></div></foreignObject>${score?'<text x="92" y="54" class="rt-value" data-va-axis-label="">Gate score (0–1)</text>':''}${rows}</svg>`, 'Inspect the input and its routes', 'rt-figure');
}
export const styles = stylesFor(id)+`
[data-va-kind="routing"] .rt-figure { max-inline-size:388px; }
[data-va-kind="routing"] .p-figure { display:block; width:100%; height:auto; }
[data-va-kind="routing"] .rt-label strong { font-weight:600; }
[data-va-kind="routing"] .rt-compact-name { font-size:14px; }
[data-va-kind="routing"] :is(.branch-route,.weighted-route,.rt-trunk,.rt-track) { fill:none; stroke:var(--va-hue-ink); stroke-linecap:round; pointer-events:stroke; }
[data-va-kind="routing"] .branch-route { stroke-width:2; }
[data-va-kind="routing"] .branch-idle { stroke-dasharray:4 4; }
[data-va-kind="routing"] .rt-trunk { stroke:var(--va-rule); stroke-width:1.5; }
[data-va-kind="routing"] .rt-track { stroke:var(--va-grid); stroke-width:10; stroke-linecap:butt; }
[data-va-kind="routing"] :is(.rt-card,.rt-open,.rt-input) { fill:var(--va-paper); stroke:var(--va-hue-mark); stroke-width:1.3; }
[data-va-kind="routing"] .rt-input { stroke:var(--va-blue-mark); fill:var(--va-blue-tint); }
[data-va-kind="routing"] :is(.rt-bar,.rt-arrow) { fill:var(--va-hue-mark); }
[data-va-kind="routing"] .rt-arrow { stroke:var(--va-hue-mark); stroke-width:1.1; }
[data-va-kind="routing"] .rt-label { display:flex; justify-content:space-between; align-items:center; gap:5px; height:100%; font:550 15px/1.1 var(--va-sans); overflow-wrap:anywhere; }
[data-va-kind="routing"] .rt-label span { flex:none; }
[data-va-kind="routing"] .rt-label svg { margin-inline-end:3px; }
[data-va-kind="routing"] .rt-idle :is(.branch-route,.rt-open,.rt-card) { stroke:var(--va-rule); }
[data-va-kind="routing"] .rt-idle .rt-bar { fill:var(--va-rule); }
[data-va-kind="routing"] .rt-value { font:650 15px var(--va-sans); fill:var(--va-ink); }
@media (forced-colors:active) { [data-va-kind="routing"] :is(.rt-card,.rt-open,.rt-input,.branch-route,.weighted-route,.rt-trunk,.rt-track) { stroke:currentColor; } [data-va-kind="routing"] :is(.rt-bar,.rt-arrow,.rt-value) { fill:currentColor; } }
`;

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
