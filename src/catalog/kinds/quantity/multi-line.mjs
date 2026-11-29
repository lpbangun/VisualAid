import { object, paragraph } from '../../contracts.mjs';
import { bindSeries, exactFallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { xy, xyStyles, straightGuide } from '../../lib/quantity/xy.mjs';

export const id = 'multi-line';
export const schema = object({ datasets: seriesIds(2) });
export function compile({ datasets }, ctx) {
  const bound = bindSeries(datasets, ctx);
  const series = unaligned(bound, { numericX: true });
  return result({ series, x: bound[0].x, y: bound[0].y }, [paragraph(straightGuide), ...series.flatMap(individualAlt)]);
}
export const render = (spec, ctx) => xy(spec, ctx, id);
export const styles = xyStyles(id);
export { exactFallback as fallback };

export const examples = [
  dataExample(id, 'introductory', { caption: 'Seedlings in light and shade', prompt: 'Which tray started shorter but caught up? Show the two growth paths on one scale.',
    category: 'Day', x: [0, 3, 6, 9, 12], xUnit: '1', measure: 'Mean height', unit: 'cm',
    series: [['light', 'Light', [1, 2.5, 4.5, 7, 9]], ['shade', 'Shade', [2, 3.5, 4, 5, 5.5]]], fields: { datasets: ['light', 'shade'] } }),
  dataExample(id, 'advanced', { caption: 'Tracer washout at four flow rates', prompt: 'Compare the rate of decay, not just the final concentration. Keep all four traces distinguishable.',
    category: 'Elapsed time', x: [0, 1, 2, 3, 5, 8, 12], xUnit: 'min', measure: 'Tracer concentration', unit: 'mg/L',
    series: [['slow', 'Low flow', [25, 23, 21, 19, 15, 12, 8]], ['medium', 'Medium flow', [25, 21, 17, 14, 11, 8, 4]],
      ['fast', 'High flow', [25, 17, 12, 10, 6, 3, 1]], ['pulse', 'Pulsed flow', [25, 22, 13, 12, 7, 5, 2]]], fields: { datasets: ['slow', 'medium', 'fast', 'pulse'] } }),
];
