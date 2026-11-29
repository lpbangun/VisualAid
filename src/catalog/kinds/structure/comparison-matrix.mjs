import { identifier, list, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity, renderTable } from '../../reference/quantity.mjs';
import { exactSource, textTableAlt } from '../../lib/table-evidence.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
import { scoped } from '../../lib/structure/presentation.mjs';

export const id = 'comparison-matrix';
export const schema = object({ datasets: list(identifier, 1, 4), textTable: identifier }, []);
export const compile = (fields, ctx) => {
  exactSource(fields, ['datasets', 'textTable']);
  const { datasets, textTable } = fields;
  const alt = textTable ? textTableAlt(ctx, textTable) : bindQuantity(datasets, ctx).alt;
  return { spec: { alt }, alt, diagnostics: [] };
};
export const render = spec => `<div class="st-matrix">${renderTable(spec)}</div>`;
export const styles = scoped(id, `
$ .st-matrix { max-inline-size: 960px; margin-inline: auto; padding: 10px; border: 1px solid var(--va-grid); border-radius: 8px; background: var(--va-paper-2); }
$ .st-matrix > p { margin: 3px 0 10px; font: ${titleFace()}; }
$ .st-matrix .va-table { background: var(--va-paper); }
$ .st-matrix thead { background: var(--va-hue-tint); }
$ .st-matrix th { font: ${labelFace()}; }
$ .st-matrix :is(th, td) { padding: 8px 5px; min-inline-size: 0; }
$ .st-matrix td { font: ${readingFace(14)}; }
$ .st-matrix tr > :first-child { border-inline-end: 1px solid var(--va-grid); }
$ .st-matrix tbody tr:nth-child(even) { background: var(--va-paper-2); }
`);
export const fallback = fields => fields;

export const examples = [
  dataExample(id, 'introductory', { caption: 'Compare two seed packets', prompt: 'Line up the counts for each shop and each plant.', category: 'Plant',
    labels: ['Pea', 'Bean'], unit: 'seeds', measure: 'Seeds per packet', series: [['a', 'Shop A', [15, 20]], ['b', 'Shop B', [20, 15]]], fields: { datasets: ['a', 'b'] } }),
  dataExample(id, 'advanced', { caption: 'Compare three insulating inserts', prompt: 'Keep all three insert types aligned at each elapsed time.', category: 'Time',
    x: [0, 2, 5, 10, 20, 35, 60], xUnit: 'min', unit: '°C', measure: 'Temperature', series: [['felt', 'Felt', [35, 34.8, 34.5, 33.7, 32, 30.2, 27.1]], ['cork', 'Cork', [35, 34, 33, 32, 30.5, 27.9, 25.8]], ['foam', 'Foam', [35, 34.6, 34, 33.1, 31.25, 29, 26.4]]], fields: { datasets: ['felt', 'cork', 'foam'] } }),
];
