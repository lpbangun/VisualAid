import { requireAt } from '../../contracts.mjs';

// Legacy proposals can supply a checked numeric index; full text tables use
// the same brief and identify the exact rows instead.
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
export const indexFallback = ({ indexDataset, textTable }) => textTable ? { textTable } : indexDataset ? { datasets: [indexDataset] } : null;
export function checkedTextRows(ctx, id, block) {
  if (!id) return;
  const at = '/fields/textTable';
  const source = ctx.textTable(id, at);
  requireAt(JSON.stringify(source.headers) === JSON.stringify(block.headers) && JSON.stringify(source.rows) === JSON.stringify(block.rows), at,
    'Use a checked table matching the visible entries and order.', { code: 'text-table-mismatch' });
}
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
