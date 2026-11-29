export { mount } from '../../lib/inspect.mjs';
import { identifier, list, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, bindSeries, result } from '../../lib/quantity/data.mjs';
import { comparison, barStyles } from '../../lib/quantity/bars.mjs';

export const id = 'grouped-bar';
export const schema = object({ datasets: list(identifier, 2, 4) });
export const compile = ({ datasets }, ctx) => result(align(bindSeries(datasets, ctx), { kind: 'category' }));
export const render = (spec, ctx) => comparison(spec, ctx, 'group');
export const styles = barStyles(id);
export const fallback = ({ datasets }) => ({ datasets });

export const examples = [
  dataExample(id, 'introductory', { caption: 'Library visits on two days', prompt: 'Compare Monday and Tuesday within each branch.',
    category: 'Branch', labels: ['West', 'East'], unit: 'visits', measure: 'Visits',
    series: [['mon', 'Monday', [24, 12]], ['tue', 'Tuesday', [18, 20]]], fields: { datasets: ['mon', 'tue'] } }),
  dataExample(id, 'advanced', { caption: 'Transit access by district and year', prompt: 'Compare the four years separately within each district.',
    category: 'District', labels: ['Central', 'Harbor', 'Hills', 'West', 'South', 'Airport'], unit: '%', measure: 'Households within walking distance',
    series: [['y1', '2021', [71, 34, 47, 54, 61, 20]], ['y2', '2022', [72, 37, 51.5, 55, 64, 20]], ['y3', '2023', [78, 40, 50, 60, 63, 26]], ['y4', '2024', [81, 46, 57, 68, 64, 33]]],
    fields: { datasets: ['y1', 'y2', 'y3', 'y4'] } }),
];
