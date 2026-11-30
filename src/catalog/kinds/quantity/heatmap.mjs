export { mount } from '../../lib/inspect.mjs';
import { identifier, object, paragraph, requireAt } from '../../contracts.mjs';
import { hueById } from '../../tokens.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, bindSeries, result, seriesIds } from '../../lib/quantity/data.mjs';
import { axisTitle, chartStyles, e, fits, key, note, reading, rect, record, responsive, size, svg, text, widthOf } from '../../lib/quantity/chart.mjs';
import { matrixAlt, measurementTable } from './value-table.mjs';
import { exactSource, matrixAltBlocks } from '../../lib/table-evidence.mjs';

export const id = 'heatmap';
export const schema = object({ datasets: seriesIds(2, 64), matrix: identifier, rowAxis: identifier, columnAxis: identifier,
  orientation: { type: 'string', enum: ['rows', 'columns'] },
  texture: { type: 'string', enum: ['auto', 'dots', 'none'] } }, []);
const ramp = 'Darker cells indicate higher values. In the texture view, larger dots indicate higher values. Exact values are available in the table.';
export const fallback = ({ datasets, matrix, rowAxis, columnAxis, orientation }) => {
  const transpose = orientation === 'columns';
  const axis = matrix && transpose ? columnAxis : rowAxis;
  return { ...(matrix ? { matrix } : { datasets }), ...(axis && { rowAxis: axis }), layout: transpose ? 'transposed' : 'matrix' };
};
export function compile(fields, ctx) {
  exactSource(fields, ['datasets', 'matrix']);
  const { datasets, matrix, rowAxis, columnAxis, orientation = 'rows', texture = 'auto' } = fields;
  if (matrix) {
    const grid = ctx.matrix(matrix, '/fields/matrix');
    const seriesAxis = rowAxis ? ctx.claim(rowAxis, '/fields/rowAxis') : 'Row';
    const columnLabel = columnAxis ? ctx.claim(columnAxis, '/fields/columnAxis') : 'Column';
    const spec = { x: { label: columnLabel }, y: { label: grid.title, unit: grid.unit }, series: grid.rowLabels,
      rows: grid.columnLabels.map((label, j) => ({ label, values: grid.values.map(row => row[j]) })), seriesAxis, orientation, texture };
    const exact = matrixAltBlocks(grid, orientation === 'columns', orientation === 'columns' ? columnLabel : seriesAxis);
    return result({ ...spec, exact }, [paragraph(ramp), ...exact]);
  }
  requireAt(rowAxis && !columnAxis, '/fields/rowAxis', 'For aligned datasets, bind the row axis and use the dataset’s column axis.');
  const bound = bindSeries(datasets, ctx);
  // V2 caps the row count of each dataset at 16. The long dimension can
  // instead be encoded by the series (e.g. one dataset per time slice).
  requireAt(bound.length * bound[0].rows.length <= 960, '/fields/datasets', 'Use at most 960 cells in one source grid.', { code: 'resource-limit' });
  const spec = align(bound);
  const seriesAxis = ctx.claim(rowAxis, '/fields/rowAxis');
  return result({ ...spec, seriesAxis, orientation, texture }, [paragraph(ramp), ...matrixAlt(spec, orientation === 'columns', seriesAxis)]);
}

const cell = (x, y, w, h, v, bins, textureClass, mark) => {
  const bin = bins(v), r = Math.min(w, h) * [.065, .135, .205, .285, .375][bin];
  return rect(x, y, w, h, 'q-heat-tint') + mark(rect(x, y, w, h, `q-heat-level q-heat-${bin}`)) +
    `<circle class="q-heat-dot q-dot-${bin} ${textureClass}" cx="${size(x + w / 2)}" cy="${size(y + h / 2)}" r="${size(r)}"/>`;
};
const sampled = (length, limit) => {
  const count = Math.min(length, Math.max(2, limit));
  if (count === 1) return new Set([0]);
  return new Set(Array.from({ length: count }, (_, i) => Math.round(i * (length - 1) / (count - 1))));
};
export function render(spec) {
  const { x, y, series, rows, seriesAxis, orientation, exact, texture = 'auto' } = spec;
  const transpose = orientation === 'columns';
  const axisValues = rows.map(r => r.x === undefined ? r.label : formatValue(r.x));
  const horizontal = transpose ? series : axisValues;
  const risingVertical = transpose && rows[0].x !== undefined;
  const vertical = transpose ? (risingVertical ? axisValues.slice().reverse() : axisValues) : series;
  const cellValue = (i, j) => transpose ? rows[risingVertical ? rows.length - 1 - i : i].values[j] : rows[j].values[i];
  const xLabel = transpose ? seriesAxis : axisName(x), yLabel = transpose ? axisName(x) : seriesAxis;
  const values = rows.flatMap(r => r.values), min = Math.min(...values), max = Math.max(...values);
  const bins = v => min === max ? 2 : Math.min(4, Math.floor((v - min) / (max - min) * 5));

  const view = responsive((w, narrow) => {
    const left = Math.min(narrow?82:128, Math.max(49,...vertical.map(s=>widthOf(s)+12))), right = w - 12, top = 31;
    const cellW = (right - left) / horizontal.length;
    const cellH = Math.min(narrow ? 34 : 38, Math.max(3.2, (narrow ? 180 : 246) / vertical.length));
    const bottom = top + vertical.length * cellH;
    const compact = cellW >= 38 && cellH >= 29;
    const xLimit = Math.min(10, Math.floor((right - left) / (narrow ? 39 : 51)));
    const xStride = Math.ceil(horizontal.length / xLimit);
    const xTicks = horizontal.every(s => /^-?\d+(?:\.\d+)?$/.test(s)) ? new Set(horizontal.flatMap((_,j) => j % xStride ? [] : [j])) : sampled(horizontal.length, xLimit);
    const stride = Math.max(1, Math.ceil(20 / cellH));
    const yTicks = new Set(vertical.flatMap((_,i) => (risingVertical ? vertical.length-1-i : i) % stride === (risingVertical ? stride-1 : 0) ? [i] : []));
    const textureClass = texture === 'dots' ? 'q-dot-always' : texture === 'none' || Math.min(cellW,cellH) * (narrow ? 1 : 1.6) < 14 ? 'q-dot-dense' : 'q-dot-auto';
    const xNumbered = [...xTicks].some(j => !fits(horizontal[j], (right - left) / xTicks.size - 5, 14));
    const yNumbered = [...yTicks].some(i => !fits(vertical[i], left - 9, 14));
    const marks = vertical.map((_, i) => horizontal.map((_, j) => {
      const px = left + j * cellW, py = top + i * cellH;
      const value = cellValue(i, j);
      const gap = compact ? 1 : 0;
      const cx=px+cellW/2, cy=py+cellH/2;
      return cell(px+gap,py+gap,cellW-gap*2,cellH-gap*2,value,bins,compact && texture==='auto'?'q-dot-dense':textureClass,mark=>
        record(mark,cx,cy,i,' ',hueById.blue,[reading(transpose?{label:seriesAxis}:x,horizontal[j]),reading(transpose?x:{label:seriesAxis},vertical[i]),[y.label,value,y.unit]],{hit:[px,py,px+cellW,py+cellH],cell:[j,i],order:i*horizontal.length+j})) +
        (compact && texture!=='dots' && fits(formatValue(value),cellW-6) ? text(cx,cy+5,formatValue(value),'middle',`q-heat-number${bins(value)>=3?' q-heat-reverse':''}`) : '');
    }).join('')).join('');
    const labels = vertical.map((label, i) => yTicks.has(i) ? text(left - 6, top + (i + .5) * cellH + 4, yNumbered ? i + 1 : label, 'end', '', 'data-va-axis-label=""') : '').join('') +
      horizontal.map((label, j) => xTicks.has(j) ? text(left + (j + .5) * cellW, bottom + 15, xNumbered ? j + 1 : label, j === 0 && cellW < 24 ? 'start' : j === horizontal.length - 1 && cellW < 24 ? 'end' : 'middle', '', 'data-va-axis-label=""') : '').join('');
    return svg(w,bottom+54,`${axisName(y)}: ${yLabel} by ${xLabel}`,axisTitle(0,16,{label:yLabel})+marks+rect(left,top,right-left,bottom-top,'q-edge')+labels+
      axisTitle((left+right)/2,bottom+45,{label:xLabel},'middle')) +
      (yNumbered ? note(`${yLabel} labels`) + key(vertical) : '') + (xNumbered ? note(`${xLabel} labels`) + key(horizontal) : '');
  });
  const steps = min === max ? [2] : [0,1,2,3,4];
  const marks = min === max ? [min] : [min, min/2+max/2, max];
  const legend = `<div class="q-heat-key"><svg width="240" height="12" viewBox="0 0 240 12" preserveAspectRatio="none" aria-hidden="true">${steps.map((v,i) => rect(i*240/steps.length,0,240/steps.length,12,'q-heat-tint') + rect(i*240/steps.length,0,240/steps.length,12,`q-heat-level q-heat-${v}`)).join('')}</svg><div class="q-heat-scale" aria-label="Colour scale for ${e(y.label)}">${marks.map(n => `<bdi>${e(formatValue(+n.toPrecision(6), y.unit).replace(/^-(?=\d)/,'−'))}</bdi>`).join('')}</div></div>`;
  const dense = horizontal.length > 8 || vertical.length > 6;
  const inspect = dense ? `<details class="q-heat-inspect"><summary>Inspect exact cells</summary><p>Scroll for more rows and columns. Readings in ${e(y.unit)}.</p><div role="region" aria-label="Exact cells; scroll for more rows and columns" tabindex="0">${measurementTable({headers:[yLabel,...horizontal],rows:vertical.map((label,i)=>[label,...horizontal.map((_,j)=>formatValue(cellValue(i,j),y.unit))])},{value:y.unit},false,false)}</div></details>` : '';
  return `<div class="q-heat-meta"><strong>${e(axisName(y))}</strong>${legend}</div>` + view + inspect;
}
export const styles = chartStyles(id, `
& .q-chart .q-heat-number { fill:var(--va-ink); font-weight:600; }
& .q-chart .q-heat-reverse { fill:var(--va-paper); }
& .q-heat-dot { pointer-events:none; }
& .q-heat-tint { fill: var(--va-hue-tint); }
& .q-heat-level { fill: var(--va-hue-ink); }
& .q-heat-0 { opacity: .09; }
& .q-heat-1 { opacity: .20; }
& .q-heat-2 { opacity: .32; }
& .q-heat-3 { fill: var(--va-hue-mark); }
& .q-heat-dot { fill: var(--va-ink); }
& :is(.q-dot-3, .q-dot-4) { fill: var(--va-paper); }
& .q-heat-meta { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,16rem),1fr)); gap: .35rem 1rem; align-items: start; font-size: 14px; }
& .q-heat-meta { max-width:320px; margin:0 auto 14px 0; grid-template-columns: 1fr; }
& .q-heat-meta strong { font-weight: 650; }
& .q-heat-key svg { display: block; inline-size: 100%; }
& .q-heat-scale { display: flex; justify-content: space-between; font-variant-numeric: tabular-nums; margin-top: .25rem; }
& .q-dot-dense { display: none; }
@container (width < 825px) { & :is(.q-wide,.q-full) .q-dot-auto { display: none; } }
& + .va-alt > table, & .q-heat-inspect > div { display: block; max-width: 100%; overflow: auto; }
& .q-heat-inspect table { width: max-content; min-width:100%; table-layout:auto; }
& .q-heat-inspect .q-decimal, & .q-heat-inspect .q-col-number { text-align:end; }
& .q-heat-inspect .q-shared-unit { text-align:start; }
& .q-heat-inspect .q-decimal span { visibility:hidden; }
& + .va-alt :is(th, td), & .q-heat-inspect :is(th, td) { white-space: nowrap; font-size: 14px; }
& .q-heat-inspect { font-size: 14px; }
& .q-heat-inspect > div { max-height: 19rem; }
& .q-heat-inspect thead { position: sticky; top: 0; }
@media (forced-colors: active) {
  & :is(.q-heat-tint, .q-heat-level) { fill: none; }
  & .q-heat-dot { display: inline; fill: currentColor; }
}
`);

function example(level, options, seriesAxis, orientation) {
  const e = dataExample(id, level, { ...options, fields: { datasets: options.series.map(s => s[0]), rowAxis: 'series-axis', orientation } });
  e.brief.claims.push({ ...e.brief.claims[0], id: 'series-axis', text: seriesAxis });
  return e;
}
const frames = Array.from({ length: 44 }, (_, i) => {
  const ridge = i < 16 ? 2.5 + i / 7 : i < 26 ? 4.8 : 4.8 + (i - 26) / 7;
  const values = Array.from({ length: 16 }, (_, j) => Math.round(-64 + 46 * Math.exp(-((j - ridge) ** 2) / .8) +
    30 * Math.exp(-((j - (2 * ridge + 1)) ** 2) / 2) + ((i * 7 + j * 11) % 9)));
  return [`frame-${i}`, String(i * 10), values];
});
const attention = example('introductory', { caption: 'Which earlier words receive attention?', prompt: 'Trace where each query puts its weight in this toy causal-attention matrix. Treat zero as a supplied cell, not missing data.',
  category: 'Key token', labels: ['The', 'blue', 'kite', 'rose'], unit: '%', measure: 'Attention weight',
  series: [['the', 'The', [100, 0, 0, 0]], ['blue', 'blue', [25, 75, 0, 0]], ['kite', 'kite', [5, 45, 50, 0]], ['rose', 'rose', [5, 10, 65, 20]]] }, 'Query token', 'rows');
const attentionClaims = Object.fromEntries(attention.brief.claims.map(c => [c.text, c.id]));
const words = ['The', 'blue', 'kite', 'rose'].map(word => attentionClaims[word]);
attention.brief.claims.push({ ...attention.brief.claims[0], id: 'key-axis', text: 'Key token' },
  { ...attention.brief.claims[0], id: 'measure-title', text: 'Attention weight' });
// The matrix is the evidence source, so there is no primary v2 dataset.
attention.brief.task.need = 'other';
delete attention.brief.task.dataset;
delete attention.brief.datasets;
attention.evidence = { matrices: [{ id: 'attention', claim: 'measure-title', rowLabels: words, columnLabels: words, unit: '%',
  values: [[100, 0, 0, 0], [25, 75, 0, 0], [5, 45, 50, 0], [5, 10, 65, 20]] }] };
attention.proposal.fields = { matrix: 'attention', rowAxis: 'series-axis', columnAxis: 'key-axis' };
export const examples = [
  attention,
  example('advanced', { caption: 'A rising tone and a weaker harmonic', prompt: 'Use the teaching spectrogram to trace the dominant band and its weaker companion across all 44 windows. The column titles give the window centers in milliseconds.',
    category: 'Frequency', x: Array.from({ length: 16 }, (_, i) => 250 * (i + 1)), xUnit: 'Hz', unit: 'dB', measure: 'Relative level', series: frames }, 'Window center (ms)', 'columns'),
];
