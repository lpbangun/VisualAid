export { mount } from '../../lib/inspect.mjs';
import { identifier, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, bindOne, result } from '../../lib/quantity/data.mjs';
import { comparison, barStyles } from '../../lib/quantity/bars.mjs';

export const id = 'bar';
export const schema = object({ dataset: identifier });
export const compile = ({ dataset }, ctx) => result(align([bindOne(dataset, ctx)], { kind: 'category', at: '/fields/dataset' }));
export const render = (spec, ctx) => comparison(spec, ctx);
export const styles = barStyles(id);
export const fallback = ({ dataset }) => ({ datasets: [dataset] });

export const examples = [
  dataExample(id, 'introductory', { caption: 'Drawing time before lunch', prompt: 'Show who has more drawing time.',
    category: 'Learner', labels: ['Mina', 'Sol'], unit: 'min', measure: 'Time', series: [['minutes', 'Available drawing time', [20, 25]]], fields: { dataset: 'minutes' } }),
  dataExample(id, 'advanced', { caption: 'Nighttime temperature anomalies after a front', prompt: 'Locate the sites that warmed while nearby sites cooled; distinguish a zero anomaly from a missing reading.',
    category: 'Station', labels: ['North ridge', 'Hill crest', 'West slope', 'River bend', 'Central basin', 'South flats', 'Airport', 'Dune field', 'Harbor'], unit: '°C', measure: 'Temperature anomaly',
    series: [['delta', 'Change from 30-year mean', [-2.5, -1.75, -.8, 1.4, 3.25, 1.2, 0, -.5, .75]]], fields: { dataset: 'delta' } }),
];
