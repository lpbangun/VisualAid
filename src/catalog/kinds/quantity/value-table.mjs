import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { renderBlock } from '../../frame.mjs';
import { align, altOf, bindSeries, individualAlt, rowLabel, sameAxes, sameRows, seriesIds, withPointNames } from '../../lib/quantity/data.mjs';
import { chartStyles } from '../../lib/quantity/chart.mjs';
import { inspectPart } from '../../lib/inspect.mjs';
export { mount } from '../../lib/inspect.mjs';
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
    const grid = matrix && ctx.matrix(matrix,'/fields/matrix');
    const alt = textTable ? textTableAlt(ctx, textTable) : matrixAltBlocks(grid, layout === 'transposed',
      rowAxis ? ctx.claim(rowAxis, '/fields/rowAxis') : undefined);
    return { spec: { blocks: alt, ...(textTable ? { text:true } : {units:[{value:grid.unit}]}) }, alt, diagnostics: [] };
  }
  const bound = bindSeries(datasets, ctx);
  const first = bound[0];
  const aligned = bound.every(d => sameAxes(d, first) && sameRows(d, first)) && new Set(bound.map(d => d.title)).size === bound.length;
  const alt = layout ? matrixAlt(align(bound), layout === 'transposed', rowAxis ? ctx.claim(rowAxis, '/fields/rowAxis') : undefined) :
    aligned ? withPointNames(altOf(align(bound)), bound) :
    bound.flatMap(d => individualAlt({ ...d, rows: d.rows.map(r => ({ label: rowLabel(d, r), value: r.y, name: r.x !== undefined ? r.object?.label : undefined })) }));
  const units = layout ? [{ value:first.y.unit, ...(layout === 'transposed' && first.x.unit && {x:first.x.unit}) }] : aligned ?
    [{ value:first.y.unit, ...(first.x.unit && {x:first.x.unit}) }, ...bound.filter(d=>d.kind==='numeric' && d.rows.some(r=>r.object)).map(d=>({ value:d.y.unit, x:d.x.unit, last:true }))] :
    bound.map(d => ({value:d.y.unit, ...(d.x.unit && {x:d.x.unit}), last:true}));
  return { spec: { blocks: alt, units }, alt, diagnostics: [] };
}

import { namedRelation, operandEdge, relationOperand, relationPart, relationScales, selectedOperands } from '../../lib/relation-drawing.mjs';

const suffix = unit => !unit || unit === '1' ? '' : unit === '%' ? '%' : ` ${unit}`;
export function measurementTable({headers,rows}, meta, inspection = false, showUnits = true, relate = () => [], afterRow = () => []) {
  const column = i => i===0 ? meta.x : !meta.last || i===headers.length-1 ? meta.value : undefined;
  const numeric = (s,i) => {
    const unit = suffix(column(i));
    const value = unit && s.endsWith(unit) ? s.slice(0,-unit.length) : s;
    return /^(-?\d+)(\.\d+)?$/.test(value) && (i>0 && column(i) !== undefined || i===0 && meta.x !== undefined) ? value : null;
  };
  const decimals = headers.map((_,i)=>Math.max(0,...rows.map(r=>(numeric(r[i],i)?.split('.')[1] ?? '').length)));
  const shared = showUnits && !meta.last && headers.length > 2 && suffix(meta.value);
  const header = headers.map((label,i)=>{
    const unit=column(i);
    return !showUnits || (shared && i > 0) || !suffix(unit) || label.endsWith(`(${unit})`) ? label : `${label} (${unit})`;
  });
  return `<table class="va-table"><thead>${shared ? `<tr><td></td><th class="q-shared-unit" scope="colgroup" colspan="${headers.length-1}">${escape(meta.value)}</th></tr>` : ''}<tr>${header.map((s,i)=>`<th scope="col"${rows.some(r=>numeric(r[i],i)!==null) ? ' class="q-col-number"' : ''}><bdi>${escape(s)}</bdi></th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((s,i)=>{
    const tag=i?'td':'th', n=numeric(s,i);
    const part = inspection ? ` ${inspectPart({name:row[0],hue:'blue',cell:[i,rows.indexOf(row)],rows:i ? [[headers[i],n??s,n===null?undefined:column(i)]] : row.slice(1).map((v,j)=>[headers[j+1],v]),readoutOnly:true})}` : '';
    const [whole,fraction] = n===null ? [] : n.replace(/^-/u,'−').split('.');
    const printed = n===null ? escape(s) : decimals[i] ? `${escape(whole)}<span class="q-fraction" style="--q-decimals:${decimals[i]}">${fraction ? `.${escape(fraction)}` : ''}</span>` : escape(whole);
    return `<${tag}${i?'':' scope="row"'}${n===null?'':' class="q-decimal"'}${part}${operandEdge(relate(rows.indexOf(row),i))}><bdi>${printed}</bdi></${tag}>`;
  }).join('')}</tr>${afterRow(rows.indexOf(row)).map(r=>`<tr class="va-rel-table-note"><td colspan="${headers.length}">${relationPart(r,namedRelation(r))}</td></tr>`).join('')}`).join('')}</tbody></table>`;
}
export function render({ blocks, text, units = [], relationMarks }) {
  let i=0;
  const marked=relationMarks?.filter(r=>r.type!=='paired-scale');
  const content=blocks.map(block => {
    if (block.type !== 'table') {
      const unit=units[i]?.value, ending=unit && unit !== '1' ? ` (${unit})` : '';
      return renderBlock(block.type==='paragraph' && ending && block.text.endsWith(ending) ? {...block,text:block.text.slice(0,-ending.length)} : block);
    }
    const meta=units[i++];
    const relate=(row,col)=>col===0&&!text ? [] : relationOperand(marked,row,meta?.last ? i-1 : text ? col : col-1);
    const afterRow=row=>(marked??[]).filter(r=>{
      const ps=selectedOperands(r);
      if (!ps.length) return i===1 && row===0;
      const series=meta?.last?Math.max(...ps.map(p=>p.series)):null;
      return (series===null || series===i-1) && row===Math.max(...ps.filter(p=>series===null || p.series===series).map(p=>p.row))-1;
    });
    return `<div class="q-table-inspection"${relationMarks?.length?'':' data-va-inspection data-va-direct aria-label="Exact values"'}><div class="q-sheet${text ? ' q-sheet-text' : ''}"${block.headers.length > 4 ? ' tabindex="0" role="region" aria-label="Scroll across columns"' : ''}>${measurementTable(block,meta ?? {},true,true,relate,afterRow)}</div><div data-va-tip-lane></div></div>`;
  }).join('');
  const scales=(relationMarks??[]).filter(r=>r.type==='paired-scale').map(relationScales).join('');
  return relationMarks?.length ? `<div data-va-inspection data-va-direct aria-label="Exact values">${content}${scales?`<div class="va-rel-inline">${scales}</div>`:''}</div>` : content;
}
export const styles = chartStyles(id, `
& .q-table-inspection { margin-inline: 0; }
& .q-sheet { overflow-x: auto; }
& .q-sheet .va-table { table-layout: fixed; }
& .q-sheet[tabindex] .va-table { table-layout: auto; }
& > p { font-weight: 650; font-size: 15px; }
& .q-sheet .va-table { font-size: 14px; border-block-start: 2px solid var(--va-hue-ink); }
& .q-sheet .va-table thead { background: var(--va-hue-tint); }
& .q-sheet .va-table tbody tr:nth-child(even) { background: var(--va-paper-3); }
& .q-sheet .va-table tbody th { font-weight: 600; }
& .q-sheet .va-table :is(.q-decimal,.q-col-number) { text-align:right; }
& .q-sheet .va-table :is(th, td) { padding: .5rem .55rem; }
& .q-decimal bdi { white-space:nowrap; font-variant-numeric:tabular-nums lining-nums; direction:ltr; }
& .q-fraction { display:inline-block; min-inline-size:calc(var(--q-decimals) * 1ch + .45ch); text-align:start; }
& .q-sheet .va-table th.q-shared-unit { text-align:center; border-block-end-color:var(--va-rule); }
& .q-sheet .va-table tr:has([data-va-focused]) { background:var(--va-blue-tint); }
& .q-sheet .va-table [data-va-focused] { outline-offset:-2px; border-radius:0; box-shadow:none; }
& .q-sheet[tabindex] :is(th, td) { white-space: nowrap; }
`);
export const examples = [
  dataExample(id, 'introductory', { caption: 'The class plant survey', prompt: 'Make the exact leaf counts easy to find.', category: 'Plant',
    labels: ['Bean', 'Pea', 'Basil'], unit: 'leaves', measure: 'Leaf count', series: [['survey', 'Class survey', [5, 12, 8]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Conductivity readings after dilution', prompt: 'Compare exact readings across runs at each uneven sample time.',
    category: 'Elapsed time', x: [0, .5, 1, 2, 3, 4.5, 6, 8, 10, 14, 18, 24], xUnit: 'min', unit: 'µS/cm', measure: 'Conductivity',
    series: [['run-a', 'Run A', [111.125, 106.45, 102.2, 98.001, 96.4, 95, 94.5, 93.38, 93.0012, 92.79, 92.72, 92.71]], ['run-b', 'Run B', [110.25, 105.312, 101.4, 97.568, 95.8, 94.67, 94.1, 92.88, 92.5983, 92.31, 92.23, 92.23]]], fields: { datasets: ['run-a', 'run-b'] } }),
];
