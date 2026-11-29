import { identifier, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity } from '../../reference/quantity.mjs';
import { compareViews, comparisonStyles } from '../../lib/structure/comparison.mjs';
export { mount } from '../../lib/process/inspection.mjs';

export const id = 'side-by-side';
export const schema = object({ dataset: identifier });
export const compile = ({ dataset }, ctx) => bindQuantity([dataset], ctx, true, '/fields/dataset');
export const render = compareViews;
export const styles = comparisonStyles(id);
export const fallback = ({ dataset }) => ({ datasets: [dataset] });

export const examples = [
  dataExample(id, 'introductory', { caption: 'One scale, two kinds of mark', prompt: 'Keep the scale fixed while changing the mark.', category: 'Box',
    labels: ['Pencils', 'Pens'], unit: 'items', measure: 'Count', series: [['stock', 'Desk supplies', [6, 9]]], fields: { dataset: 'stock' } }),
  dataExample(id, 'advanced', { caption: 'Same elevation change, different marks', prompt: 'Compare signs without changing the domain or order.', category: 'Trail',
    labels: ['Loop', 'Shore', 'Crossing', 'Spur', 'Terrace', 'Lookout'], unit: 'm', measure: 'Net elevation change', series: [['trails', 'Trail survey', [0, -16.5, 23.25, 4, -23.25, 16.5]]], fields: { dataset: 'trails' } }),
];
