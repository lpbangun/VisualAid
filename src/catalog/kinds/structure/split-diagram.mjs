import { identifier, items, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { scoped, text } from '../../lib/structure/presentation.mjs';
import { chip, diagram, domPlot, link, palette, part, stylesFor } from '../../lib/process/inspection.mjs';
export { mount } from '../../lib/process/inspection.mjs';

export const id = 'split-diagram';
export const schema = object({ dataset: { ...identifier, description: 'Categorical dataset: each row is a named portion, with a positive size in the same unit. Row order is the order of slices.' } });
export function compile({ dataset }, ctx) {
  const data = ctx.dataset(dataset, '/fields/dataset');
  requireAt(data.kind === 'category', '/fields/dataset', 'Use a categorical dataset with one row per named portion.', { code: 'split-categories' });
  requireAt(data.rows.every(r => r.y > 0), '/fields/dataset', 'Every portion needs a strictly positive size.', { code: 'split-size' });
  // v2 values have at most six decimal places, so accumulate in exact millionths.
  const micros = data.rows.map(r => Math.round(r.y * 1e6));
  const total = micros.reduce((sum, value) => sum + value, 0);
  let start = 0;
  const portions = data.rows.map(({ object, y }, i) => {
    const next = start + micros[i];
    const portion = { label: object.label, note: object.description, value: y, start: start / total, end: next / total };
    start = next;
    return portion;
  });
  const totalText = formatValue(total / 1e6, data.y.unit);
  const alt = [paragraph(`${data.title}. Total: ${totalText}. Portions are listed in the same order as the block, left to right.`),
    table([data.x.label, axisName(data.y)], portions.map(({ label, value }, i) => [`${i + 1}. ${label}`, formatValue(value, data.y.unit)])),
    items(portions.map(({ label, note }) => `${label}: ${note}`), false)];
  return { spec: { title: data.title, unit: data.y.unit, total: totalText, portions }, alt, diagnostics: [] };
}

import { operandEdge, relationNotes, relationOperand } from '../../lib/relation-drawing.mjs';

export function render({ title, unit, total, portions, relationMarks }) {
  const fractions = portions.map(({ start,end }) => end-start);
  const minimum = Math.min(.07, .8/portions.length);
  const narrow = fractions.map(value => value < minimum);
  const promoted = narrow.filter(Boolean).length;
  const remainder = fractions.reduce((sum,f,i)=>sum+(narrow[i]?0:f),0);
  const tracks = fractions.map((f,i) => `${100*(narrow[i]?minimum:f/remainder*(1-minimum*promoted))}%`).join(' ');
  const slices = portions.map(({label, note, value}, i) => {
    const hue = palette(i,portions.length), n=i+1;
    const marks=relationOperand(relationMarks,i), grouped=marks.find(r=>r.type==='group'&&r.size);
    const rect = part(`<div class="st-slice" data-va-hue="${hue.id}">${narrow[i]||grouped?'':`<span class="st-slice-number">${n}</span><span class="st-slice-direct">${n} · ${text(label)}<br>${escape(formatValue(value,unit))}</span>`}</div>`, n,label,[['Size',value,unit],['Description',note?.endsWith('is one category in the source.') ? null : note]], {order:i,hue:hue.id,readoutOnly:true});
    const count=grouped ? value/grouped.size : 1;
    const cuts=count>1 ? `<span class="va-rel-cuts" aria-hidden="true">${Array.from({length:count-1},(_,i)=>`<i style="left:${100*(i+1)/count}%"></i>`).join('')}</span>` : '';
    return `<div class="st-slice-column"${operandEdge(marks)}>${rect}${cuts}${narrow[i]?`<span ${link(n)} class="st-leader" data-va-hue="${hue.id}">${n}</span>`:''}</div>`;
  }).join('');
  return diagram(`<div class="st-split-title" data-va-axis-label>${text(title)}<strong>${text(total)} total</strong></div><div class="st-slice-track" ${domPlot} style="grid-template-columns:${tracks}">${slices}</div>${relationNotes(relationMarks)}
    ${promoted?'<p class="st-slice-note" data-va-axis-label>Leader marks a slice widened for visibility.</p>':''}
    <ol class="diagram-key" aria-label="Slices, left to right">${portions.map(({label,value},i) => `<li class="diagram-key-row" ${link(i+1)}>${chip(palette(i,portions.length),i+1)}<div><strong>${text(label)}</strong> · <span class="st-amount">${escape(formatValue(value,unit))}</span></div></li>`).join('')}</ol>`, title, 'st-split-sheet');
}
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = stylesFor(id) + scoped(id, `
$ .st-split-sheet { max-inline-size:46rem; }
$ .st-split-title { display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 12px; margin-block-end:9px; }
$ .st-slice-track { display:grid; }
$ .st-slice-column { text-align:center; min-inline-size:0; container-type:inline-size; }
$ .st-slice-direct { display:none; min-inline-size:0; max-inline-size:100%; overflow-wrap:anywhere; }
@container (min-width:135px) { $ .st-slice-direct { display:block; padding:4px; } $ .st-slice-number { display:none; } }
$ .st-slice { display:grid; place-items:center; min-block-size:52px; border:1px solid var(--va-hue-mark); border-block-start:4px solid var(--va-hue-mark); background:var(--va-hue-tint); font-weight:650; }
$ .st-leader { display:block; position:relative; padding-block-start:14px; font-weight:650; color:var(--va-hue-ink); }
$ .st-leader::before { content:''; position:absolute; inset-block-start:0; inset-inline-start:50%; height:11px; border-inline-start:1px solid currentColor; }
$ .st-slice-note { color:var(--va-ink-3); }
$ .st-amount { white-space:nowrap; }
@media (forced-colors:active) { $ .st-slice { border-color:currentColor; } }
`);

export const examples = [
  dataExample(id, 'introductory', { caption: 'Three cuts from one ribbon', prompt: 'Primary mathematics: show one continuous ribbon divided by two cuts. Keep the pieces in cutting order.',
    category: 'Piece', labels: ['Bow', 'Hanging loop', 'Tag tie'], unit: 'cm', measure: 'Length', series: [['ribbon', 'Ribbon before cutting', [20, 12, 8]]], fields: { dataset: 'ribbon' } }),
  dataExample(id, 'advanced', { caption: 'The address space of a model device', prompt: 'Computer architecture lab: show this toy memory map as one contiguous block. Keep the tiny status region visible without giving it extra space.',
    category: 'Region', labels: ['Boot ROM', 'Program memory', 'Scratch RAM', 'Display buffer', 'Status registers'], unit: 'KiB', measure: 'Capacity',
    series: [['memory', 'Contiguous address space', [16, 48, 32, 31.5, 0.5]]], fields: { dataset: 'memory' } }),
];
