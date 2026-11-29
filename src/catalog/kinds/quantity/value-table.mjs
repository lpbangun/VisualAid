import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { renderBlock } from '../../frame.mjs';
import { align, altOf, bindSeries, individualAlt, rowLabel, sameAxes, sameRows, seriesIds, withPointNames } from '../../lib/quantity/data.mjs';
import { chartStyles } from '../../lib/quantity/chart.mjs';

export const id = 'value-table';
export const schema = object({ datasets: seriesIds(1, 64),
  layout: { type: 'string', enum: ['matrix', 'transposed'], description: 'Optional orientation for aligned grid datasets.' }, rowAxis: identifier }, ['datasets']);

export function matrixAlt(spec, transpose = false, rowAxis = 'Series') {
  const { x, y, series, rows } = spec;
  const values = v => formatValue(v, y.unit);
  return [paragraph(`${axisName(y)} · ${transpose ? `${axisName(x)} by ${rowAxis}` : `${rowAxis} by ${axisName(x)}`}`), transpose ?
    table([axisName(x), ...series], rows.map(r => [r.label, ...r.values.map(values)])) :
    table([rowAxis, ...rows.map(r => r.label)], series.map((s, i) => [s, ...rows.map(r => values(r.values[i]))]))];
}
export function compile({ datasets, layout, rowAxis }, ctx) {
  requireAt(!rowAxis || layout, '/fields/rowAxis', 'The row-axis label applies only to a matrix layout.');
  const bound = bindSeries(datasets, ctx);
  const first = bound[0];
  const aligned = bound.every(d => sameAxes(d, first) && sameRows(d, first)) && new Set(bound.map(d => d.title)).size === bound.length;
  const alt = layout ? matrixAlt(align(bound), layout === 'transposed', rowAxis ? ctx.claim(rowAxis, '/fields/rowAxis') : undefined) :
    aligned ? withPointNames(altOf(align(bound)), bound) :
    bound.flatMap(d => individualAlt({ ...d, rows: d.rows.map(r => ({ label: rowLabel(d, r), value: r.y, name: r.x !== undefined ? r.object?.label : undefined })) }));
  return { spec: { blocks: alt }, alt, diagnostics: [] };
}
export function render({ blocks }) {
  return blocks.map(block => block.type !== 'table' ? renderBlock(block) : `<div class="q-sheet"${block.headers.length > 4 ? ' tabindex="0" role="region" aria-label="Exact values; scroll across columns"' : ''}>${renderBlock(block)}</div>`).join('');
}
export const styles = chartStyles(id, `
& .q-sheet { max-inline-size: 100%; overflow-x: auto; }
& .va-visual > p { font-weight: 650; font-size: .9rem; }
& .q-sheet .va-table { font-size: .86rem; border-block-start: 2px solid var(--va-hue-ink); }
& .q-sheet .va-table thead { background: var(--va-hue-tint); }
& .q-sheet .va-table tbody tr:nth-child(even) { background: var(--va-paper-2); }
& .q-sheet .va-table tbody th { font-weight: 600; }
& .q-sheet .va-table :is(th, td):not(:first-child) { text-align: end; }
& .q-sheet .va-table :is(th, td) { padding: .5rem .55rem; }
& .q-sheet[tabindex] :is(th, td) { white-space: nowrap; }
`);
export const examples = [
  dataExample(id, 'introductory', { caption: 'The class plant survey', prompt: 'Make the exact leaf counts easy to find.', category: 'Plant',
    labels: ['Bean', 'Pea', 'Basil'], unit: 'leaves', measure: 'Leaf count', series: [['survey', 'Class survey', [5, 12, 8]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Conductivity readings after dilution', prompt: 'Compare exact readings across runs at each uneven sample time.',
    category: 'Elapsed time', x: [0, 0.5, 2, 4.5, 6, 10], xUnit: 'min', unit: 'µS/cm', measure: 'Conductivity',
    series: [['run-a', 'Run A', [111.125, 106.45, 98.001, 95, 94.5, 93.0012]], ['run-b', 'Run B', [110.25, 105.312, 97.568, 94.67, 94.1, 92.5983]]], fields: { datasets: ['run-a', 'run-b'] } }),
];
