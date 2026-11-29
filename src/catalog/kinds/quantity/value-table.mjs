import { identifier, list, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity, renderTable } from '../../reference/quantity.mjs';

export const id = 'value-table';
export const schema = object({ datasets: list(identifier, 1, 4) });
export const compile = ({ datasets }, ctx) => {
  const result = bindQuantity(datasets, ctx);
  return { ...result, spec: { alt: result.alt } };
};
export const render = renderTable;

export const examples = [
  dataExample(id, 'introductory', { caption: 'The class plant survey', prompt: 'Make the exact leaf counts easy to find.', category: 'Plant',
    labels: ['Bean', 'Pea', 'Basil'], unit: 'leaves', measure: 'Leaf count', series: [['survey', 'Class survey', [5, 12, 8]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Conductivity readings after dilution', prompt: 'Preserve the exact uneven sample times and measurements.',
    category: 'Elapsed time', x: [0, 0.5, 2, 6], xUnit: 'min', unit: 'µS/cm', measure: 'Conductivity',
    series: [['run', 'Sample run', [111.125, 106.45, 98.001, 93.0012]]], fields: { datasets: ['run'] } }),
];
