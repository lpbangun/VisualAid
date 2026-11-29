export { mount } from '../../lib/inspect.mjs';
import { object, paragraph } from '../../contracts.mjs';
import { bindSeries, exactFallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { xy, xyStyles } from '../../lib/quantity/xy.mjs';

export const id = 'scatter';
export const schema = object({ datasets: seriesIds(1) });
export function compile({ datasets }, ctx) {
  const bound = bindSeries(datasets, ctx);
  const series = unaligned(bound, { numericX: true });
  return result({ series, x: bound[0].x, y: bound[0].y }, [...series.flatMap(individualAlt)]);
}
export const render = (spec, ctx) => xy(spec, ctx, id);
export const styles = xyStyles(id);
export { exactFallback as fallback };

export const examples = [
  dataExample(id, 'introductory', { caption: 'Practice and typing speed', prompt: 'Show whether longer practice tends to go with faster typing without implying a connection between individual learners.',
    category: 'Practice time', x: [5, 10, 14, 19, 25, 32], xUnit: 'min', measure: 'Typing speed', unit: 'words/min',
    series: [['learners', 'Learners', [18, 24, 19, 30, 29, 38]]], fields: { datasets: ['learners'] } }),
  dataExample(id, 'advanced', { caption: 'Runoff across three soil textures', prompt: 'Compare rainfall intensity and runoff with three distinct point shapes; do not connect the observations.',
    category: 'Rainfall intensity', x: [6, 9, 12, 15, 19, 22, 25, 27, 30], xUnit: 'mm/h', measure: 'Runoff rate', unit: 'mm/h',
    series: [['sand', 'Sand', [0.2, 0.1, 0.8, 1.1, 2.5, 3.1, 5.4, 5.0, 7.1]], ['loam', 'Loam', [0.7, 0.9, 2.4, 3.8, 4.3, 6.7, 6.4, 8.2, 13.1]],
      ['clay', 'Clay', [2.1, 4.3, 6.9, 5.3, 5.2, 13.1, 16.4, 12.9, 18.4]]], fields: { datasets: ['sand', 'loam', 'clay'] } }),
];
