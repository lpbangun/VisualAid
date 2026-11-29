export { mount } from '../../lib/inspect.mjs';
import { paragraph } from '../../contracts.mjs';
import { bindOne, exactFallback, individualAlt, oneDataset, requireKind, result, unaligned } from '../../lib/quantity/data.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { xy, xyStyles, areaGuide } from '../../lib/quantity/xy.mjs';

export const id = 'area';
export const schema = oneDataset;
export function compile({ dataset }, ctx) {
  const bound = [bindOne(dataset, ctx)];
  requireKind(bound[0], 'numeric', '/fields/dataset');
  const series = unaligned(bound, { numericX: true });
  return result({ series, x: bound[0].x, y: bound[0].y }, [paragraph(areaGuide), ...series.flatMap(individualAlt)]);
}
export const render = (spec, ctx) => xy(spec, ctx, id);
export const styles = xyStyles(id);
export const fallback = ({ dataset }) => ({ dataset });

export const examples = [
  dataExample(id, 'introductory', { caption: 'Rain collected during a storm', prompt: 'Show how the amount already in the rain gauge builds up over time.',
    category: 'Elapsed time', x: [0, 10, 20, 30, 40], xUnit: 'min', measure: 'Accumulated rainfall', unit: 'mm',
    series: [['rain', 'Rain gauge', [0, 2, 11, 17, 18]]], fields: { dataset: 'rain' } }),
  dataExample(id, 'advanced', { caption: 'Charge delivered to a capacitor', prompt: 'Show the accumulated charge leveling off, with the irregular sampling times on a proportional axis.',
    category: 'Elapsed time', x: [0, 1, 2, 3, 5, 8, 12, 16, 20], xUnit: 'ms', measure: 'Accumulated charge', unit: 'µC',
    series: [['charge', 'Capacitor charge', [0, 9.06, 16.48, 22.56, 31.61, 39.91, 45.46, 47.96, 49.08]]], fields: { dataset: 'charge' } }),
];
