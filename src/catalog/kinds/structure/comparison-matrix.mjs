import { identifier, list, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity } from '../../reference/quantity.mjs';
import { exactSource, textTableAlt } from '../../lib/table-evidence.mjs';
import { compareMatrix, comparisonStyles, textMatrix } from '../../lib/structure/comparison.mjs';
export { mount } from '../../lib/process/inspection.mjs';

export const id = 'comparison-matrix';
export const schema = object({ datasets: list(identifier, 1, 4), textTable: identifier }, []);
export const compile = (fields, ctx) => {
  exactSource(fields, ['datasets', 'textTable']);
  const { datasets, textTable } = fields;
  if (textTable) {
    const alt = textTableAlt(ctx, textTable);
    return { spec: { alt }, alt, diagnostics: [] };
  }
  const { spec, alt } = bindQuantity(datasets, ctx);
  return { spec, alt, diagnostics: [] };
};
export const render = spec => spec.rows ? compareMatrix(spec) : textMatrix(spec.alt);
export const styles = comparisonStyles(id);
export const fallback = fields => fields;

export const examples = [
  dataExample(id, 'introductory', { caption: 'Compare two seed packets', prompt: 'Line up the counts for each shop and each plant.', category: 'Plant',
    labels: ['Pea', 'Bean'], unit: 'seeds', measure: 'Seeds per packet', series: [['a', 'Shop A', [15, 20]], ['b', 'Shop B', [20, 15]]], fields: { datasets: ['a', 'b'] } }),
  dataExample(id, 'advanced', { caption: 'Compare three insulating inserts', prompt: 'Keep all three insert types aligned at each elapsed time.', category: 'Time',
    x: [0, 2, 5, 10, 20, 35, 60], xUnit: 'min', unit: '°C', measure: 'Temperature', series: [['felt', 'Felt', [35, 34.8, 34.5, 33.7, 32, 30.2, 27.1]], ['cork', 'Cork', [35, 34, 33, 32, 30.5, 27.9, 25.8]], ['foam', 'Foam', [35, 34.6, 34, 33.1, 31.25, 29, 26.4]]], fields: { datasets: ['felt', 'cork', 'foam'] } }),
];
