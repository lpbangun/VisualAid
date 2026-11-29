import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { renderBlock } from '../../frame.mjs';
import { align, altOf, bindSeries, individualAlt, rowLabel, sameAxes, sameRows, seriesIds, withPointNames } from '../../lib/quantity/data.mjs';
import { chartStyles } from '../../lib/quantity/chart.mjs';
import { exactSource, matrixAltBlocks, textTableAlt } from '../../lib/table-evidence.mjs';

export const id = 'value-table';
export const schema = object({ datasets: seriesIds(1, 64), textTable: identifier, matrix: identifier,
  layout: { type: 'string', enum: ['matrix', 'transposed'], description: 'Optional orientation for aligned grid data.' }, rowAxis: identifier }, []);

export function matrixAlt(spec, transpose = false, rowAxis = 'Series') {
  const { x, y, series, rows } = spec;
  const values = v => formatValue(v, y.unit);
  return [paragraph(`${axisName(y)} · ${transpose ? `${axisName(x)} by ${rowAxis}` : `${rowAxis} by ${axisName(x)}`}`), transpose ?
    table([axisName(x), ...series], rows.map(r => [r.label, ...r.values.map(values)])) :
    table([rowAxis, ...rows.map(r => r.label)], series.map((s, i) => [s, ...rows.map(r => values(r.values[i]))]))];
}
export function compile(fields, ctx) {
  exactSource(fields, ['datasets', 'textTable', 'matrix']);
  const { datasets, layout, rowAxis, textTable, matrix } = fields;
  requireAt(!rowAxis || layout || matrix, '/fields/rowAxis', 'The row-axis label applies only to a matrix layout.');
  if (textTable || matrix) {
    requireAt(!textTable || !layout, '/fields/layout', 'A text table uses its admitted layout.');
    const alt = textTable ? textTableAlt(ctx, textTable) : matrixAltBlocks(ctx.matrix(matrix, '/fields/matrix'), layout === 'transposed',
      rowAxis ? ctx.claim(rowAxis, '/fields/rowAxis') : undefined);
    return { spec: { blocks: alt, ...(textTable && { text: true }) }, alt, diagnostics: [] };
  }
  const bound = bindSeries(datasets, ctx);
  const first = bound[0];
  const aligned = bound.every(d => sameAxes(d, first) && sameRows(d, first)) && new Set(bound.map(d => d.title)).size === bound.length;
  const alt = layout ? matrixAlt(align(bound), layout === 'transposed', rowAxis ? ctx.claim(rowAxis, '/fields/rowAxis') : undefined) :
    aligned ? withPointNames(altOf(align(bound)), bound) :
    bound.flatMap(d => individualAlt({ ...d, rows: d.rows.map(r => ({ label: rowLabel(d, r), value: r.y, name: r.x !== undefined ? r.object?.label : undefined })) }));
  return { spec: { blocks: alt }, alt, diagnostics: [] };
}
export function render({ blocks, text }) {
  return blocks.map(block => block.type !== 'table' ? renderBlock(block) : `<div class="q-sheet${text ? ' q-sheet-text' : ''}"${block.headers.length > 4 && !text ? ' tabindex="0" role="region" aria-label="Exact values; scroll across columns"' : ''}>${renderBlock(block)}</div>`).join('');
}
export const styles = chartStyles(id, `
& .q-sheet { max-inline-size: 100%; overflow-x: auto; }
& .va-visual > p { font-weight: 650; font-size: .9rem; }
& .q-sheet .va-table { font-size: .86rem; border-block-start: 2px solid var(--va-hue-ink); }
& .q-sheet .va-table thead { background: var(--va-hue-tint); }
& .q-sheet .va-table tbody tr:nth-child(even) { background: var(--va-paper-2); }
& .q-sheet .va-table tbody th { font-weight: 600; }
& .q-sheet:not(.q-sheet-text) .va-table :is(th, td):not(:first-child) { text-align: end; }
& .q-sheet .va-table :is(th, td) { padding: .5rem .55rem; }
& .q-sheet[tabindex] :is(th, td) { white-space: nowrap; }
`);
export const examples = [
  dataExample(id, 'introductory', { caption: 'The class plant survey', prompt: 'Make the exact leaf counts easy to find.', category: 'Plant',
    labels: ['Bean', 'Pea', 'Basil'], unit: 'leaves', measure: 'Leaf count', series: [['survey', 'Class survey', [5, 12, 8]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Conductivity readings after dilution', prompt: 'Compare exact readings across runs at each uneven sample time.',
    category: 'Elapsed time', x: [0, .5, 1, 2, 3, 4.5, 6, 8, 10, 14, 18, 24], xUnit: 'min', unit: 'µS/cm', measure: 'Conductivity',
    series: [['run-a', 'Run A', [111.125, 106.45, 102.2, 98.001, 96.4, 95, 94.5, 93.38, 93.0012, 92.79, 92.72, 92.71]], ['run-b', 'Run B', [110.25, 105.312, 101.4, 97.568, 95.8, 94.67, 94.1, 92.88, 92.5983, 92.31, 92.23, 92.23]]], fields: { datasets: ['run-a', 'run-b'] } }),
];
