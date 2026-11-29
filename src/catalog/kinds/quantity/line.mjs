export { mount } from '../../lib/inspect.mjs';
import { identifier, object, paragraph } from '../../contracts.mjs';
import { bindOne, exactFallback, individualAlt, requireKind, result, unaligned } from '../../lib/quantity/data.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { annotatedExample, annotationFields, bindAnnotations } from '../../lib/quantity/annotations.mjs';
import { xy, xyStyles, straightGuide } from '../../lib/quantity/xy.mjs';

export const id = 'line';
export const schema = object({ dataset: identifier, ...annotationFields }, ['dataset']);
export function compile(fields, ctx) {
  const bound = [bindOne(fields.dataset, ctx)];
  requireKind(bound[0], 'numeric', '/fields/dataset');
  const series = unaligned(bound, { numericX: true });
  const overlay = bindAnnotations(fields,ctx,series);
  return result({ series, x: bound[0].x, y: bound[0].y, ...overlay.overlay }, [paragraph(straightGuide), ...overlay.alt, ...series.flatMap(individualAlt)]);
}
export const render = (spec, ctx) => xy(spec, ctx, id);
export const styles = xyStyles(id);
export { exactFallback as fallback };

export const examples = [
  dataExample(id, 'introductory', { caption: 'How the ice-water mixture warmed', prompt: 'Trace the measured water temperature and spot where the rate of warming slows.',
    category: 'Elapsed time', x: [0, 2, 4, 6, 8, 10], xUnit: 'min', measure: 'Water temperature', unit: '°C',
    series: [['water', 'Ice-water mixture', [0, 0, 1, 4, 6, 7]]], fields: { dataset: 'water' } }),
  annotatedExample(dataExample(id, 'advanced', { caption: 'Regional output after two downturns', prompt: 'Compare the two contractions in this simulated regional account and preserve the gaps between observations.',
    category: 'Year', x: [2006, 2007, 2008, 2009, 2010, 2011, 2013, 2014, 2015, 2016, 2018, 2019, 2020, 2021, 2022, 2024], xUnit: '1', measure: 'Output index', unit: '1',
    series: [['index', 'Regional output', [100, 105, 96, 86, 87, 90, 95, 99, 101, 107, 113, 116, 101, 110, 122, 128]]], fields: { dataset: 'index' } }), [[3,'First trough'],[12,'Second shock']], [2,4,'Recession window']),
];
