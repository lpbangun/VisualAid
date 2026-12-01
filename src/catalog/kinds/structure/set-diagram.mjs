import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape, lineStyle } from '../../drawing.mjs';
import { hueById } from '../../tokens.mjs';
import { diagram, glyph, link, palette, part, stylesFor, svgPlot } from '../../lib/process/inspection.mjs';
import { regionPaths } from '../../lib/structure/set-regions.mjs';
export { mount } from '../../lib/process/inspection.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity } from '../../reference/quantity.mjs';
import { common, scoped, svg, text } from '../../lib/structure/presentation.mjs';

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

export function render({ sets, regions }) {
  const { height, circles, positions } = geometry[sets.length];
  const hues = sets.map(({ name }, i) => {
    const named = name.toLowerCase().match(/^(blue|green|violet|purple|amber|magenta|orange|teal|red)\b/)?.[1];
    return hueById[named === 'purple' ? 'violet' : named] ?? palette(i,sets.length);
  });
  const membership = mask => sets.flatMap((s,i)=>mask&(1<<i)?[i]:[]);
  const paths = regionPaths(circles,67,280,height);
  const fill = regions.map(({ mask, code, members }) => {
    const includes=membership(mask), hue=hues[includes[0]]??palette(0,1), [x,y]=positions[mask];
    const label=includes.map(i=>sets[i].name).join(' + ')||'Outside all sets';
    return part(`<path data-va-region-highlight="set" class="st-region st-region-${includes.length}" data-va-hue="${hue.id}" fill-rule="evenodd" d="${paths[mask]}"/>`, `region-${mask}`, `${code} · ${label}`, [['Count',members.length],['Members',members.join(', ')||'None']],{x,y,order:sets.length+mask,hue:hue.id,swatches:includes.length ? includes.map(i=>hues[i].id) : ['neutral']});
  }).join('');
  const labels = regions.map(({mask,members})=>{
    const [x,y]=positions[mask];
    return `<text class="st-svg-label" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" ${link(`region-${mask}`)}>${members.length}</text>`;
  }).join('');
  const contours = circles.map(([x,y],i)=>{
    const [ax,ay] = (sets.length===2 ? [[38,88],[242,88]] : [[29,85],[251,85],[140,217]])[i];
    const set = sets[i], hue = hues[i];
    return part(`<circle class="st-ring" data-va-hue="${hue.id}" cx="${x}" cy="${y}" r="67" stroke-dasharray="${lineStyle(hue)}"/>`, `set-${i}`, set.name, [['Set',set.letter],['Count',regions.filter(r=>r.mask&(1<<i)).reduce((n,r)=>n+r.members.length,0)]], {x:ax,y:ay,hit:[ax-3,ay-3,ax+3,ay+3],order:i,hue:hue.id,geometry:'stroke',readoutOnly:true});
  }).join('');
  const figure = svg(280,height,fill+contours+labels).replace('<svg ',`<svg ${svgPlot} `);
  const key=sets.map(({letter,name},i)=>`<li class="diagram-key-row" ${link(`set-${i}`)} data-va-hue="${hues[i].id}">${glyph(hues[i])}${text(`${letter} · ${name}`)}</li>`).join('');
  return diagram(`<ul class="st-set-key" aria-label="Sets">${key}</ul><div class="st-sets">${figure}<ul class="st-region-grid" aria-label="Exact regions">${[...regions.slice(1),regions[0]].map(({code,mask,members})=>{
    const includes=membership(mask);
    return `<li class="diagram-key-row" ${link(`region-${mask}`)}><span class="st-region-code">${includes.map(i=>glyph(hues[i])).join('')}<strong>${escape(code)}</strong></span><span>${text(members.join(', ')||'No members')}</span></li>`;
  }).join('')}</ul></div><p class="st-area-note" data-va-axis-label>Numbers count members; area does not.</p>`, 'Inspect sets and exact regions');
}
export const fallback = ({ datasets }) => ({ datasets });
export const styles = stylesFor(id) + common(id) + scoped(id, `
$ .diagram-inspection { max-inline-size:43rem; }
$ .st-sets { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr)); gap:12px; align-items:center; }
$ .st-svg { max-inline-size:340px; outline:1px solid var(--va-grid); border-radius:6px; }
$ .st-svg-label { font:650 15px var(--va-sans); }
$ .st-region { fill:var(--va-hue-tint); }
$ .st-region-0 { fill:var(--va-paper); }
$ .st-region-2 { fill:var(--va-paper-3); }
$ .st-region-3 { fill:var(--va-paper-3); }
$ .st-ring { fill:none; stroke:var(--va-hue-mark); stroke-width:2; stroke-linecap:round; pointer-events:stroke; }
$ :is(.st-set-key,.st-region-grid) { list-style:none; padding:0; margin:0; }
$ .st-set-key, $ .st-region-code { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }
$ .st-region-code { inline-size:7rem; flex:none; flex-wrap:nowrap; }
$ .st-region-code svg { inline-size:14px; }
$ .st-area-note { color:var(--va-ink-3); }
@media (forced-colors:active) { $ .st-ring { stroke:currentColor; } }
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
