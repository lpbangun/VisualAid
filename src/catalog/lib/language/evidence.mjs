import { requireAt } from '../../contracts.mjs';

// The existing table/matrix kinds only accept numeric v2 datasets. Use a checked
// index of the same entries when one exists; never create a dataset during fallback.
export function checkedIndex(ctx, id, entries) {
  if (!id) return;
  const at = '/fields/indexDataset';
  const dataset = ctx.dataset(id, at);
  requireAt(dataset.kind === 'category' && dataset.rows.length === entries.length && dataset.y.unit === '1', at,
    'Choose a dimensionless categorical index with one row per displayed entry.', { code: 'index-mismatch' });
  dataset.rows.forEach(({ object, y }, i) => {
    requireAt(object.label === entries[i][0] && y === entries[i][1], at,
      `Index row ${i + 1} does not match the displayed entry and its position.`, { code: 'index-mismatch' });
  });
}
export const indexFallback = ({ indexDataset }) => indexDataset ? { datasets: [indexDataset] } : null;
export const orderedIndex = labels => labels.map((label, i) => [label, i + 1]);

// Author the index as part of a local lesson example, not as part of compilation.
export function exampleIndex({ claims, entities }, { title, category, measure, rows }) {
  claims['lookup-index'] = title;
  return { id: 'lookup-index', claim: 'lookup-index', kind: 'category', x: { label: category }, y: { label: measure, unit: '1' },
    rows: rows.map(([label, y], i) => {
      const id = `index-row-${i}`;
      claims[id] = label;
      entities.push({ id, label: id, description: id });
      return { entity: id, y };
    }),
  };
}
