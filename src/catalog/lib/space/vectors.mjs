import { list, identifier, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { components, tuple } from './data.mjs';

export const vectorDataField = { ...list(identifier, 2, 4), description: 'Component datasets in order: horizontal, vertical; optionally horizontal tail and vertical tail.' };

export function bindVectors(datasets, ctx, at = '/fields/datasets') {
  requireAt(datasets.length !== 3, at, 'Supply both tail coordinates or omit both.');
  const { axes, points } = components(datasets, ctx, at);
  return { unit: axes[0].unit, axes, vectors: points.map(({ values: [u, v, x = 0, y = 0], ...entity }) => ({
    ...entity, u, v, x, y, tipX: x + u, tipY: y + v, magnitude: Math.hypot(u, v),
  })) };
}

export const vectorAlt = ({ unit, vectors }) => table(['Vector', 'Tail', 'Components', 'Tip', 'Magnitude', 'Description'], vectors.map(v => [
  v.label, formatValue(tuple(v.x, v.y), unit), formatValue(tuple(v.u, v.v), unit), formatValue(tuple(v.tipX, v.tipY), unit), formatValue(v.magnitude, unit), v.note,
]));