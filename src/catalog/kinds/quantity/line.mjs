import { paragraph } from '../../contracts.mjs';
import { bindOne, exactFallback, individualAlt, oneDataset, requireKind, result, unaligned } from '../../lib/quantity/data.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { xy, xyStyles, straightGuide } from '../../lib/quantity/xy.mjs';

export const id = 'line';
export const schema = oneDataset;
export function compile({ dataset }, ctx) {
  const bound = [bindOne(dataset, ctx)];
  requireKind(bound[0], 'numeric', '/fields/dataset');
  const series = unaligned(bound, { numericX: true });
  return result({ series, x: bound[0].x, y: bound[0].y }, [paragraph(straightGuide), ...series.flatMap(individualAlt)]);
}
export const render = (spec, ctx) => xy(spec, ctx, id);
export const styles = xyStyles(id);
export { exactFallback as fallback };

export const examples = [
  dataExample(id, 'introductory', { caption: 'A melting ice cube warms the water', prompt: 'Trace the measured water temperature and spot where the rate of warming slows.',
    category: 'Elapsed time', x: [0, 2, 4, 6, 8, 10], xUnit: 'min', measure: 'Water temperature', unit: '°C',
    series: [['water', 'Ice-water mixture', [0, 0, 1, 4, 6, 7]]], fields: { dataset: 'water' } }),
  dataExample(id, 'advanced', { caption: 'Recession and recovery at uneven sample dates', prompt: 'Show the change in output and preserve the real gaps between observations.',
    category: 'Year', x: [2006, 2007, 2009, 2010, 2013, 2015, 2016, 2019, 2020, 2022], xUnit: '1', measure: 'Output index', unit: '1',
    series: [['index', 'Regional output', [100, 105, 86, 87, 95, 101, 107, 116, 101, 122]]], fields: { dataset: 'index' } }),
];
