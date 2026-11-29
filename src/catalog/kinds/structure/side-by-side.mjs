import { identifier, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity, comparison } from '../../reference/quantity.mjs';
import { labelFace, titleFace } from '../../lib/process/figure-type.mjs';
import { scoped } from '../../lib/structure/presentation.mjs';

export const id = 'side-by-side';
export const schema = object({ dataset: identifier });
export const compile = ({ dataset }, ctx) => bindQuantity([dataset], ctx, true, '/fields/dataset');
export const render = (spec, ctx) => comparison(spec, ctx);
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = scoped(id, `
$ .va-comparison { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(6px, 2%, 16px); }
$ .va-comparison section { background: var(--va-paper-2); padding: clamp(7px, 2%, 16px); border: 1px solid var(--va-grid); border-radius: 8px; }
$ .va-comparison h3 { border-block-end: 1px solid var(--va-rule); margin: 0; padding-block-end: 6px; font: ${titleFace()}; }
$ .va-plot { margin-block-start: 10px; }
$ .va-plot-label { font: ${titleFace(16)}; }
$ .va-observation-label { font: ${labelFace()}; }
$ .va-observation-label .va-marker { display: none; }
$ .va-axis-label, $ .va-track-axis { font: ${labelFace()}; }
$ .va-track-axis { margin-inline: .5rem; }
$ .va-plot-group + .va-plot-group { padding-block-start: 6px; border-block-start: 1px solid var(--va-grid); }
`);

export const examples = [
  dataExample(id, 'introductory', { caption: 'One scale, two kinds of mark', prompt: 'Keep the scale fixed while changing the mark.', category: 'Box',
    labels: ['Pencils', 'Pens'], unit: 'items', measure: 'Count', series: [['stock', 'Desk supplies', [6, 9]]], fields: { dataset: 'stock' } }),
  dataExample(id, 'advanced', { caption: 'Same elevation change, different marks', prompt: 'Compare signs without changing the domain or order.', category: 'Trail',
    labels: ['Loop', 'Shore', 'Crossing', 'Spur', 'Terrace', 'Lookout'], unit: 'm', measure: 'Net elevation change', series: [['trails', 'Trail survey', [0, -16.5, 23.25, 4, -23.25, 16.5]]], fields: { dataset: 'trails' } }),
];
