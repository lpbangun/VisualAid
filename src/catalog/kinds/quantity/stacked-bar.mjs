export { mount } from '../../lib/inspect.mjs';
import { object, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, altOf, bindSeries, exactFallback as fallback, result, round, seriesIds } from '../../lib/quantity/data.mjs';
import { comparison, barStyles } from '../../lib/quantity/bars.mjs';

export const id = 'stacked-bar';
export const schema = object({ datasets: seriesIds() });
export { fallback };
export function compile({ datasets }, ctx) {
  const bound = bindSeries(datasets, ctx);
  const spec = align(bound, { kind: 'category' });
  bound.forEach((d, i) => requireAt(d.rows.every(r => r.y >= 0), `/fields/datasets/${i}`, 'Stacked parts must be nonnegative.', { code: 'encoding-mismatch' }));
  const [measure, original] = altOf(spec);
  return result(spec, [measure, table([...original.headers, 'Total'], original.rows.map((row, i) => [...row,
    formatValue(round(spec.rows[i].values.reduce((a, v) => a + v, 0)), spec.y.unit)]))]);
}
export const render = (spec, ctx) => comparison(spec, ctx, 'stack');
export const styles = barStyles(id);
export const examples = [
  dataExample(id, 'introductory', { caption: 'What fills each lunch box?', prompt: 'Compare total food portions and see how fruit and sandwiches contribute.',
    category: 'Lunch box', labels: ['Box A', 'Box B', 'Box C'], measure: 'Portions', unit: 'portions',
    series: [['fruit', 'Fruit', [2, 4, 3]], ['sandwiches', 'Sandwiches', [4, 4, 2]]], fields: { datasets: ['fruit', 'sandwiches'] } }),
  dataExample(id, 'advanced', { caption: 'Municipal spending by service', prompt: 'Compare total appropriations while tracing each of four services across cities.',
    category: 'City', labels: ['Ash', 'Bay', 'Cove', 'Dale', 'Easton', 'Ford', 'Glen', 'Haven'], measure: 'Appropriation', unit: 'million $',
    series: [['transit', 'Transit', [32, 46, 29, 21, 38, 18, 25, 31]], ['utilities', 'Utilities', [21, 18, 27, 14, 28, 17, 21, 22]], ['parks', 'Parks', [10, 12, 9, 13, 8, 9, 6, 14]], ['libraries', 'Libraries', [8, 5, 10, 7, 9, 5, 8, 11]]],
    fields: { datasets: ['transit', 'utilities', 'parks', 'libraries'] } }),
];
