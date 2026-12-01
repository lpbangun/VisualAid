import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { arrow, common, keyLabel, scoped, svg, text } from '../../lib/structure/presentation.mjs';
import { diagram, domPlot, link, part, stylesFor } from '../../lib/process/inspection.mjs';
export { mount } from '../../lib/process/inspection.mjs';
const valueText = (value, unit) => formatValue(value, value === 1 && unit === 'points' ? 'point' : unit);

export const id = 'lookup';
export const schema = object({
  dataset: { ...identifier, description: 'Checked table: category or numeric x gives the exact key; y gives the output.' },
  row: { type: 'integer', minimum: 1, maximum: 16, description: 'One-based index of the row to demonstrate. The key and result come from the dataset.' },
});
export function compile({ dataset, row }, ctx) {
  const data = ctx.dataset(dataset, '/fields/dataset');
  requireAt(row <= data.rows.length, '/fields/row', 'Choose a row that exists in the bound table.', { code: 'lookup-row' });
  const rows = data.rows.map(({ object, x, y }) => ({ key: data.kind === 'category' ? object.label : formatValue(x, data.x.unit),
    output: valueText(y, data.y.unit), detail: object ? `${data.kind === 'numeric' ? `${object.label}: ` : ''}${object.description}` : null }));
  const input = axisName(data.x), output = axisName(data.y), selection = rows[row - 1];
  const alt = [paragraph(`${data.title}. Exact key ${selection.key} selects row ${row}. Output: ${selection.output} (${output}).`),
    table(['Row', input, output, 'Detail'], rows.map(({ key, output, detail }, i) => [String(i + 1), key, output, detail ?? '—']))];
  return { spec: { title: data.title, input, output, selected: row - 1, rows }, alt, diagnostics: [] };
}

const pointer = () => svg(28, 26, '<path class="st-lookup-line" d="M 3 13 H 25"/>' + arrow(25, 13, 1, 0), 'st-lookup-arrow');
import { namedRelation, operandEdge, relationPart, relationOperand, selectedOperands } from '../../lib/relation-drawing.mjs';

export function render({ title, input, output, selected, rows, relationMarks }) {
  const current = rows[selected];
  const data = [[input, current.key], ['Match', `Row ${selected+1}`], [output, current.output]];
  const trace = data.map(([label,value],i)=>`<div class="st-endpoint${i===1?' st-endpoint-selected':''}" ${link(`${selected}-${[1,0,2][i]}`)}><span>${label}</span><strong>${text(value)}</strong></div>`).join(pointer());
  return diagram(`<div ${domPlot}><div class="st-lookup-trace" aria-label="Lookup trace">${trace}</div>
    <table class="st-lookup-table"><caption data-va-axis-label>${text(title)}</caption><thead data-va-axis-label><tr><th scope="col">Row</th><th scope="col">${text(input)}</th><th scope="col">${text(output)}</th></tr></thead><tbody>${rows.map(({ key, output: result }, i) => {
    const active = i === selected, notes=[[[input,key],[output,result]],[[input,key]],[[output,result]]];
    const cell=(mark,j)=>part(mark,`${i}-${j}`,`Row ${i+1}`,notes[j],{series:i,order:j,cell:[j,i],readoutOnly:true});
    const annotations=(relationMarks??[]).filter(r=>i===Math.max(1,...selectedOperands(r).map(p=>p.row))-1);
    return `<tr${active ? ' class="st-match"' : ''}${operandEdge(relationOperand(relationMarks,i))}>${cell(`<td>${i+1}${active ? svg(16,16,keyLabel(8,8,'✓'),'st-match-mark'):''}</td>`,0)}${cell(`<th scope="row">${text(key)}</th>`,1)}${cell(`<td>${text(result)}</td>`,2)}</tr>${annotations.map(r=>`<tr class="va-rel-table-note"><td colspan="3">${relationPart(r,namedRelation(r))}</td></tr>`).join('')}`;
  }).join('')}</tbody></table></div>`, title, 'st-lookup-layout');
}
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = stylesFor(id) + common(id) + scoped(id, `
$ .st-lookup-layout { max-inline-size: 36rem; }
$ .st-lookup-trace { margin-block-end:16px; }
$ .st-lookup-trace { display: grid; align-items: stretch; grid-template-columns: minmax(0, 1fr) min(1.35rem, 5%) minmax(0, 1fr) min(1.35rem, 5%) minmax(0, 1.45fr); gap: .25rem; text-align: center; }
$ .st-endpoint { background: var(--va-paper-2); border: 1px solid var(--va-rule); border-radius: 5px; padding: 9px 4px; font: 650 15px/1.4 var(--va-sans); }
$ .st-endpoint span { display: block; font: 550 14px/1.4 var(--va-sans); color: var(--va-blue-ink); }
$ .st-endpoint-selected { background: var(--va-hue-tint); border: 2px solid var(--va-hue-mark); }
$ .st-lookup-arrow { align-self:center; }
$ .st-lookup-line { fill: none; stroke: currentColor; stroke-width: 1.7; }
$ .st-lookup-table { inline-size: 100%; table-layout: fixed; border-collapse: collapse; font-size: .88rem; font-variant-numeric: tabular-nums; }
$ .st-lookup-table caption { text-align: start; font-weight:650; margin-block-end: 6px; }
$ .st-lookup-table thead { background: var(--va-paper-2); border-block-start: 1px solid var(--va-rule); }
$ .st-lookup-table th, $ .st-lookup-table td { text-align: start; vertical-align: middle; padding: 7px; border-block-end: 1px solid var(--va-grid); overflow-wrap:anywhere; }
$ .st-lookup-table :is(th,td):last-child { text-align:end; }
.va-frame $ .st-lookup-table [data-va-focused] { outline-offset:-3px; }
$ .st-lookup-table thead th { color: var(--va-ink-3); }
$ .st-lookup-table thead th:first-child { inline-size: 3.1rem; }
$ .st-lookup-table thead th:nth-child(2) { inline-size: 34%; }
$ .st-lookup-table td:first-child { border-inline-start: 3px solid transparent; }
$ .st-lookup-table .st-match { background: var(--va-hue-tint); font-weight: 700; }
$ .st-match td:first-child { border-inline-start-color: var(--va-hue-mark); }
$ .st-match-mark { display: inline-block; inline-size: .9rem; vertical-align: -.12em; margin-inline-start: .2rem; }
$ .st-key-cell { padding: 0 .2rem; font-weight: 500; }
$ .st-key-cell .st-note { font-weight: 400; }
@media (forced-colors: active) {
  $ .st-endpoint-selected, $ .st-match td:first-child { border-color: currentColor; }
}
`);

export const examples = [
  dataExample(id, 'introductory', { caption: 'How many points is the tile worth?', prompt: 'Primary arithmetic: find B in the game’s tile table and read its score. Make the exact match easy to follow.',
    category: 'Tile', labels: ['A', 'B', 'C', 'D'], unit: 'points', measure: 'Score', series: [['tiles', 'Class word game', [1, 3, 3, 2]]], fields: { dataset: 'tiles', row: 2 } }),
  dataExample(id, 'advanced', { caption: 'A sample index into a calibration table', prompt: 'Undergraduate chemistry lab: use sample index 128 exactly as the key for this calibration buffer. Do not interpolate among the measured rows.',
    category: 'Sample index', x: [64, 80, 96, 112, 128, 144, 160, 176], xUnit: '1', measure: 'Concentration', unit: 'µmol/L',
    series: [['calibration', 'Calibration reference buffer', [0.3125, 0.49, 0.61, 0.785, 1.03125, 1.212, 1.563, 1.729]]], fields: { dataset: 'calibration', row: 5 } }),
];
