import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity } from '../../reference/quantity.mjs';
import { badge, common, keyLabel, observation, scoped, svg, text } from '../../lib/structure/presentation.mjs';

import { labelFace, readingFace } from '../../lib/process/figure-type.mjs';

export const id = 'set-diagram';
export const schema = object({ datasets: { ...list(identifier, 2, 3), description: 'One categorical dataset per set: same members and axes; y = 1 for in, 0 for out, unit 1.' } });
const letters = ['A', 'B', 'C'];
// Label anchors deliberately sit well inside their exact region, independent of counts.
const geometry = {
  2: { height: 172, circles: [[105, 88], [175, 88]], labels: [[56, 36], [224, 36]], positions: [[27, 149], [83, 88], [197, 88], [140, 88]] },
  3: { height: 226, circles: [[96, 85], [184, 85], [140, 150]], labels: [[44, 39], [236, 39], [198, 198]], positions: [[27, 195], [70, 70], [210, 70], [140, 57], [140, 176], [98, 122], [182, 122], [140, 105]] },
};

export function compile({ datasets }, ctx) {
  const { spec } = bindQuantity(datasets, ctx, true);
  requireAt(spec.y.unit === '1', '/fields/datasets', 'Set membership is dimensionless (unit 1).', { code: 'set-unit' });
  const regions = Array.from({ length: 2 ** datasets.length }, (_, mask) => ({ mask,
    code: letters.slice(0, datasets.length).filter((_, i) => mask & (1 << i)).join('') || '∅', members: [] }));
  spec.rows.forEach(({ label, values }) => {
    requireAt(values.every(v => v === 0 || v === 1), '/fields/datasets', 'Membership must be 0 (out) or 1 (in) for every member.', { code: 'set-membership' });
    const mask = values.reduce((m, v, i) => m | (v << i), 0);
    regions[mask].members.push(label);
  });
  const sets = spec.series.map((name, i) => ({ name, letter: letters[i] }));
  const membership = mask => sets.map(({ name }, i) => `${mask & (1 << i) ? 'in' : 'not in'} ${name}`).join('; ');
  const alt = [paragraph(`${sets.map(({ letter, name }) => `${letter}: ${name}`).join('; ')}. Numbers count members in each exact region; circle area does not encode count.`),
    items([...regions.slice(1), regions[0]].map(({ mask, code, members }) => `${code} (${membership(mask)}) · ${members.length}: ${members.join('; ') || 'No members'}`), false)];
  return { spec: { sets, regions }, alt, diagnostics: [] };
}

export function render({ sets, regions }, { hue }) {
  const { height, circles, labels, positions } = geometry[sets.length];
  const hues = seriesHues(hue.id, sets.length);
  const figure = svg(280, height, `${circles.map(([x, y], i) =>
    `<circle class="st-ring" data-va-hue="${hues[i].id}" cx="${x}" cy="${y}" r="67" stroke-dasharray="${lineStyle(hues[i])}"/>`).join('')}
    ${labels.map(([x, y], i) => `<rect class="st-set-tag" data-va-hue="${hues[i].id}" x="${x - 10}" y="${y - 10}" width="20" height="20" rx="4"/>${keyLabel(x, y, sets[i].letter)}`).join('')}
    ${regions.map(({ mask, members }) => keyLabel(...positions[mask], members.length)).join('')}
    <text class="st-outside" x="${positions[0][0]}" y="${positions[0][1] + 16}" text-anchor="middle">Outside</text>`);
  const key = sets.map(({ letter, name }, i) => `<li data-va-hue="${hues[i].id}">${marker(hues[i])} ${text(`${letter} · ${name}`)}</li>`).join('');
  return `<div class="st-sets"><div class="st-overlap">${figure}<p>Count of members · area is not proportional</p></div><div class="st-membership"><ul class="st-set-key" aria-label="Sets">${key}</ul>
    <div class="st-region-grid" role="group" aria-label="Exact regions">${[...regions.slice(1), regions[0]].map(({ code, mask, members }) => {
      const names = sets.filter((_, i) => mask & (1 << i)).map(set => set.name).join(' + ');
      return observation(`${names ? `${names}${mask === regions.length - 1 ? '' : ' only'}` : 'Outside all sets'} · ${members.length}`,  members.join('; ') || 'No members', { prefix: badge(code) });
    }).join('')}</div></div></div>`;
}
export const fallback = ({ datasets }) => ({ datasets });
export const styles = common(id) + scoped(id, `
$ .st-sets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 12px; align-items: start; }
$ .st-overlap, $ .st-membership { padding: 9px; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; }
$ .st-overlap p { text-align: center; margin: 2px 0; color: var(--va-ink-3); font: ${labelFace()}; }
$ .st-svg { max-inline-size: 430px; }
$ .st-outside { fill: currentColor; font: ${labelFace(11)}; }
$ .st-ring { fill: none; stroke: var(--va-hue-mark); stroke-width: 2.4; stroke-linecap: round; }
$ .st-set-tag { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.5; }
$ .st-set-key { display: flex; flex-wrap: wrap; list-style: none; padding: 0; gap: .3rem .65rem; margin: 0 0 .55rem; font-size: .86rem; }
$ .st-set-key li { display: inline-flex; align-items: center; gap: .3rem; }
$ .st-region-grid { display: grid; gap: 4px; font: ${readingFace(14)}; }
$ .st-region-grid .st-observation { border: 1px solid var(--va-grid); background: var(--va-paper); padding: 5px; }
$ .st-region-grid .st-note { display: block; border: none; padding: 1px 4px 1px 2rem; background: var(--va-paper); }
$ .st-region-grid .st-badge { min-inline-size: 1.65rem; }
@media (forced-colors: active) {
  $ :is(.st-ring, .st-set-tag) { stroke: currentColor; }
}
`);

export const examples = [
  dataExample(id, 'introductory', { caption: 'Green leaves, purple flowers, or both?', prompt: 'Primary gardening club: show who belongs in both sets or just one. A 1 means the plant has that feature; 0 means it does not, in this garden record.',
    category: 'Plant', labels: ['Basil', 'Lavender', 'Mint', 'Purple sage', 'Purple basil'], unit: '1', measure: 'Recorded feature',
    series: [['green-leaves', 'Green leaves', [1, 0, 1, 0, 0]], ['purple-flowers', 'Purple flowers', [0, 1, 1, 1, 0]]], fields: { datasets: ['green-leaves', 'purple-flowers'] } }),
  dataExample(id, 'advanced', { caption: 'Who meets which admissions rule?', prompt: 'University discrete mathematics: show all seven exact combinations of the three predicates in this fictional admissions exercise, plus applicants with none. Here 1 means the condition is met.',
    category: 'Applicant', labels: ['Amal', 'Bea', 'Chen', 'Dara', 'Emil', 'Farah', 'Gina', 'Hugo', 'Inez', 'Jae', 'Kim', 'Lin'], unit: '1', measure: 'Rule met',
    series: [['course', 'Course credit', [1, 1, 1, 0, 1, 0, 0, 0, 0, 1, 1, 0]], ['paper', 'Writing sample', [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1]],
      ['portfolio', 'Portfolio', [1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0]]], fields: { datasets: ['course', 'paper', 'portfolio'] } }),
];
