import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';

export const componentPair = list(identifier, 2, 2);
export const domainField = list({ type: 'number', minimum: -1e6, maximum: 1e6 }, 2, 2, false);
export const edgeField = object({ from: identifier, to: identifier, claim: identifier }, ['from', 'to']);
export const tuple = (x, y) => `(${formatValue(x)}, ${formatValue(y)})`;
export const textOf = (p, i) => p.label ?? String(i + 1);
export const datasetFallback = ({ datasets }) => ({ datasets });
export const axesAlt = (x, y) => paragraph(`Horizontal: ${axisName(x)}. Vertical: ${axisName(y)}.`);
export const pointsAlt = ({ x, y, points }) => table(['Point', axisName(x), axisName(y), 'Description'], points.map((p, i) => [
  textOf(p, i), formatValue(p.x, x.unit), formatValue(p.y, y.unit), p.note ?? '—',
]));

export function numeric(id, ctx, at) {
  const d = ctx.dataset(id, at);
  requireAt(d.kind === 'numeric', at, 'Choose a dataset with numeric x and y coordinates.', { code: 'encoding-mismatch' });
  return d;
}

export function numericPlane(id, ctx, at) {
  const d = numeric(id, ctx, at);
  return { x: d.x, y: d.y, titles: [d.title], points: d.rows.map(r => ({
    x: r.x, y: r.y, ...pointEntity(r.object),
  })) };
}

function pointEntity(entity) {
  return entity ? { entity: entity.id, label: entity.label, note: entity.description } : {};
}

// Same category keys and measure metadata also make these datasets valid for
// value-table and comparison-matrix. The dataset titles name the components.
export function components(ids, ctx, at = '/fields/datasets') {
  const data = ids.map((id, i) => ctx.dataset(id, `${at}/${i}`));
  const first = data[0], keys = first.rows.map(r => r.entity);
  data.forEach((d, i) => requireAt(d.kind === 'category' && d.x.label === first.x.label && d.y.label === first.y.label &&
    d.y.unit === first.y.unit && d.rows.length === keys.length && d.rows.every(r => keys.includes(r.entity)), `${at}/${i}`,
  'Use categorical component datasets with the same row entities, category label, measure label and unit.', { code: 'dataset-mismatch' }));
  requireAt(new Set(data.map(d => d.title)).size === data.length, at, 'Use distinct component titles.', { code: 'dataset-mismatch' });
  return {
    axes: data.map(d => ({ label: d.title, unit: d.y.unit })),
    points: first.rows.map(r => ({ ...pointEntity(r.object), values: data.map(d => d.rows.find(v => v.entity === r.entity).y) })),
  };
}

export function pairedPlane(ids, ctx) {
  const { axes: [x, y], points } = components(ids, ctx);
  return { x, y, titles: [], points: points.map(({ values: [x, y], ...p }) => ({ ...p, x, y })) };
}

export function pointIndex(points, key, at) {
  const i = points.findIndex(p => p.entity === key);
  requireAt(i >= 0, at, 'This mark must refer to a labelled point in the selected data.', { code: 'unknown-reference' });
  return i;
}

export function bindEdge(edge, points, ctx, at) {
  const from = pointIndex(points, edge.from, `${at}/from`), to = pointIndex(points, edge.to, `${at}/to`);
  const a = points[from], b = points[to];
  requireAt(a.x !== b.x || a.y !== b.y, at, 'Choose two geometrically distinct endpoints.');
  return { from, to, note: edge.claim ? ctx.claim(edge.claim, `${at}/claim`) : '' };
}

export function orderedDomain(domain, at) {
  requireAt(domain[1] - domain[0] >= 1e-12, at, 'Use an increasing interval at least 10⁻¹² wide.');
  return domain;
}

export const inside = (value, [lo, hi]) => lo <= value && value <= hi;
export const closeTo = (sample, exact) => Math.abs(sample - exact) <= 0.500001e-6;