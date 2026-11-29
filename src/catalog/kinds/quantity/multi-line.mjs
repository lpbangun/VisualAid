export { mount } from '../../lib/inspect.mjs';
import { object, paragraph } from '../../contracts.mjs';
import { bindSeries, exactFallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { annotatedExample, annotationFields, bindAnnotations } from '../../lib/quantity/annotations.mjs';
import { xy, xyStyles, straightGuide } from '../../lib/quantity/xy.mjs';

export const id = 'multi-line';
export const schema = object({ datasets: seriesIds(2), ...annotationFields }, ['datasets']);
export function compile(fields, ctx) {
  const bound = bindSeries(fields.datasets, ctx);
  const series = unaligned(bound, { numericX: true });
  const overlay = bindAnnotations(fields,ctx,series);
  return result({ series, x: bound[0].x, y: bound[0].y, ...overlay.overlay }, [paragraph(straightGuide), ...overlay.alt, ...series.flatMap(individualAlt)]);
}
export const render = (spec, ctx) => xy(spec, ctx, id);
export const styles = xyStyles(id);
export { exactFallback as fallback };

export const examples = [
  dataExample(id, 'introductory', { caption: 'Seedlings in light and shade', prompt: 'Which tray started shorter but caught up? Show the two growth paths on one scale.',
    category: 'Day', x: [0, 3, 6, 9, 12], xUnit: '1', measure: 'Mean height', unit: 'cm',
    series: [['light', 'Light', [1, 2.5, 4.5, 7, 9]], ['shade', 'Shade', [2, 3.5, 4, 5, 5.5]]], fields: { datasets: ['light', 'shade'] } }),
  annotatedExample(dataExample(id, 'advanced', { caption: 'Tracer washout at four flow rates', prompt: 'Compare the early loss and long tail in this simulated tracer trial, including the change after a programmed flow pulse.',
    category: 'Elapsed time', x: [0, 1, 2, 3, 4, 5, 6, 8, 10, 13, 16], xUnit: 'min', measure: 'Tracer level', unit: 'mg/L',
    series: [['slow', 'Low flow', [26,25,24,23,21,20,18,15,13,10,8]], ['medium', 'Medium flow', [23,21,19,17,15,13,12,10,8,7,6]],
      ['fast', 'High flow', [18,16,13,11,9,7,5,3,2,1,.5]], ['pulse', 'Pulsed flow', [30,28,26,20,12,10,9,7,5,4,3]]], fields: { datasets: ['slow', 'medium', 'fast', 'pulse'] } }), [[3,'Pulse response',3],[8,'Long tail',0]], [2,4,'Pulse window']),
];
