import { identifier, list, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity, renderTable } from '../../reference/quantity.mjs';
import { exactSource, textTableAlt } from '../../lib/table-evidence.mjs';

export const id = 'comparison-matrix';
export const schema = object({ datasets: list(identifier, 1, 4), textTable: identifier }, []);
export const compile = (fields, ctx) => {
  exactSource(fields, ['datasets', 'textTable']);
  const { datasets, textTable } = fields;
  const alt = textTable ? textTableAlt(ctx, textTable) : bindQuantity(datasets, ctx).alt;
  return { spec: { alt }, alt, diagnostics: [] };
};
export const render = renderTable;
export const fallback = fields => fields;

export const examples = [
  dataExample(id, 'introductory', { caption: 'Compare two seed packets', prompt: 'Line up the counts for each shop and each plant.', category: 'Plant',
    labels: ['Pea', 'Bean'], unit: 'seeds', measure: 'Seeds per packet', series: [['a', 'Shop A', [15, 20]], ['b', 'Shop B', [20, 15]]], fields: { datasets: ['a', 'b'] } }),
  dataExample(id, 'advanced', { caption: 'Compare three insulating inserts', prompt: 'Keep all three insert types aligned at each elapsed time.', category: 'Time',
    x: [0, 5, 20], xUnit: 'min', unit: '°C', measure: 'Temperature', series: [['felt', 'Felt', [35, 34.5, 32]], ['cork', 'Cork', [35, 33, 30.5]], ['foam', 'Foam', [35, 34, 31.25]]], fields: { datasets: ['felt', 'cork', 'foam'] } }),
];
