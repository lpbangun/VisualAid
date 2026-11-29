import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';

export const oneDataset = object({ dataset: identifier });
export const seriesIds = (min = 2, max = 4) => list(identifier, min, max);
export const exactFallback = ({ dataset, datasets }) => ({ datasets: datasets ?? [dataset] });
export const rowIndex = { type: 'integer', minimum: 0, maximum: 15 };
export const round = (n, places = 6) => Number(n.toFixed(places));
export const signed = (n, unit) => `${n > 0 ? '+' : ''}${formatValue(n, unit)}`;
const mismatch = { code: 'dataset-mismatch' };
const rowKey = r => r.x ?? r.entity;
export const rowLabel = (d, r) => r.x === undefined ? r.object.label : formatValue(r.x, d.x.unit);
export const bindSeries = (ids, ctx) => ids.map((id, i) => ctx.dataset(id, `/fields/datasets/${i}`));
export const bindOne = (dataset, ctx) => ctx.dataset(dataset, '/fields/dataset');
export const sameAxis = (a, b) => a.label === b.label && a.unit === b.unit;
export const sameAxes = (a, b) => a.kind === b.kind && sameAxis(a.x, b.x) && sameAxis(a.y, b.y);
export const sameRows = (a, b) => a.rows.length === b.rows.length && a.rows.every(r => b.rows.some(s => rowKey(r) === rowKey(s)));

export function requireKind(d, kind, at) {
  requireAt(d.kind === kind, at, `Choose a ${kind === 'category' ? 'categorical' : 'numeric'} dataset.`, { code: 'encoding-mismatch' });
}
export function distinctTitles(datasets, at = '/fields/datasets') {
  const titles = new Set();
  datasets.forEach((d, i) => {
    requireAt(!titles.has(d.title), `${at}/${i}`, 'Choose series with distinct source-bound names.', mismatch);
    titles.add(d.title);
  });
}
export function align(datasets, { kind, at = '/fields/datasets' } = {}) {
  const first = datasets[0];
  datasets.forEach((d, i) => {
    const path = at === '/fields/dataset' ? at : `${at}/${i}`;
    if (kind) requireKind(d, kind, path);
    requireAt(sameAxes(d, first) && sameRows(d, first), path, 'Choose series with the same axes, units and row keys.', mismatch);
  });
  distinctTitles(datasets, at);
  return { x: first.x, y: first.y, series: datasets.map(d => d.title), rows: first.rows.map(r => ({
    label: rowLabel(first, r), ...(r.x === undefined ? { entity: r.entity } : { x: r.x }),
    values: datasets.map(d => d.rows.find(s => rowKey(s) === rowKey(r)).y),
  })) };
}
export function unaligned(datasets, { numericX = false } = {}) {
  const first = datasets[0];
  distinctTitles(datasets);
  datasets.forEach((d, i) => {
    const path = `/fields/datasets/${i}`;
    if (numericX) requireKind(d, 'numeric', path);
    requireAt(numericX ? sameAxes(d, first) : sameAxis(d.y, first.y), path,
      'Choose series with the same measure and units, and the same x axis if it is plotted.', mismatch);
  });
  return datasets.map(d => ({ title: d.title, x: d.x, y: d.y, rows: d.rows.map(r => ({ label: rowLabel(d, r),
    ...(r.x === undefined ? {} : { x: r.x }), ...(r.x !== undefined && r.object ? { name: r.object.label } : {}), value: r.y })) }));
}
export const altOf = ({ x, y, rows, series }) => [paragraph(axisName(y)),
  table([axisName(x), ...series], rows.map(r => [r.label, ...r.values.map(v => formatValue(v, y.unit))]))];
export function individualAlt({ title, x, y, rows }) {
  const names = rows.some(r => r.name !== undefined);
  return [paragraph(`${title} · ${axisName(y)}`), table([axisName(x), ...(names ? ['Observation'] : []), axisName(y)],
    rows.map(r => [r.label, ...(names ? [r.name ?? '—'] : []), formatValue(r.value, y.unit)]))];
}
export function withPointNames(alt, datasets) {
  for (const d of datasets) {
    const named = d.kind === 'numeric' ? d.rows.filter(r => r.object) : [];
    if (named.length) alt.push(...individualAlt({ ...d, rows: named.map(r => ({ label: rowLabel(d, r), name: r.object.label, value: r.y })) }));
  }
  return alt;
}
export const result = (spec, alt = altOf(spec)) => ({ spec, alt, diagnostics: [] });
