import { identifier, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, bindOne, result } from '../../lib/quantity/data.mjs';
import { bars, barStyles } from '../../lib/quantity/bars.mjs';

export const id = 'bar';
export const schema = object({ dataset: identifier });
export const compile = ({ dataset }, ctx) => result(align([bindOne(dataset, ctx)], { kind: 'category', at: '/fields/dataset' }));
export const render = (spec, ctx) => bars(spec, ctx);
export const styles = barStyles(id);
export const fallback = ({ dataset }) => ({ datasets: [dataset] });

export const examples = [
  dataExample(id, 'introductory', { caption: 'Drawing time before lunch', prompt: 'Show who has more drawing time.',
    category: 'Learner', labels: ['Mina', 'Sol'], unit: 'min', measure: 'Time', series: [['minutes', 'Available drawing time', [20, 25]]], fields: { dataset: 'minutes' } }),
  dataExample(id, 'advanced', { caption: 'Temperature change from baseline', prompt: 'Make the sign of each change visible.',
    category: 'Site', labels: ['Hill', 'Valley', 'Ridge', 'Basin'], unit: '°C', measure: 'Temperature change',
    series: [['delta', 'Change from baseline', [-2.5, 3.25, 0, -1.75]]], fields: { dataset: 'delta' } }),
];
