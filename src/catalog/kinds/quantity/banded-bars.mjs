export { mount } from '../../lib/inspect.mjs';
import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, bindOne, result, sameAxes, seriesIds } from '../../lib/quantity/data.mjs';
import { comparison, barStyles } from '../../lib/quantity/bars.mjs';

export const id = 'banded-bars';
export const schema = object({ dataset: identifier, bands: seriesIds(2, 4) });
export const fallback = ({ dataset }) => ({ dataset });
export function compile({ dataset, bands }, ctx) {
  const d = bindOne(dataset, ctx);
  const spec = align([d], { kind: 'category', at: '/fields/dataset' });
  let next = 0;
  const names = new Set();
  spec.bands = bands.map((id, i) => {
    const path = `/fields/bands/${i}`, b = ctx.dataset(id, path), start = next;
    requireAt(!names.has(b.title) && sameAxes(d, b) && b.rows.every((r, j) => {
      const source = d.rows[start + j];
      return source?.entity === r.entity && source.y === r.y;
    }), path, 'Each named band must match the next contiguous slice of the main dataset, in order.', { code: 'dataset-mismatch' });
    names.add(b.title); next += b.rows.length;
    return { start, end: next, label: b.title };
  });
  requireAt(next === spec.rows.length, '/fields/bands', 'The bands must include every row of the main dataset.', { code: 'dataset-mismatch' });
  return result(spec, [paragraph(`${spec.series[0]} · ${axisName(spec.y)}`), table(['Band', spec.x.label, axisName(spec.y)],
    spec.bands.flatMap(b => spec.rows.slice(b.start, b.end).map(r => [b.label, r.label, formatValue(r.values[0], spec.y.unit)])))]);
}
export const render = (spec, ctx) => comparison(spec, ctx);
export const styles = barStyles(id);
function example(level, options, slices) {
  const e = dataExample(id, level, { ...options, fields: { dataset: options.series[0][0], bands: slices.map((_, i) => `band-${i}`) } });
  const d = e.brief.datasets[0];
  let start = 0;
  slices.forEach(([label, count], i) => {
    const id = `band-${i}`, rows = d.rows.slice(start, start + count);
    e.brief.claims.push({ ...e.brief.claims[0], id, text: label });
    e.brief.datasets.push({ ...d, id, claim: id, rows });
    e.writerPrompt += ` ${label} includes ${options.labels.slice(start, start + count).join(', ')}.`;
    start += count;
  });
  return e;
}
export const examples = [
  example('introductory', { caption: 'Which colour bands did the filter transmit?', prompt: 'Keep individual wavelengths visible while showing the two bands marked in the lab sheet.',
    category: 'Wavelength (nm)', labels: ['430', '450', '470', '610', '630', '650'], unit: '%', measure: 'Transmission', series: [['filter', 'Filter scan', [48, 59, 31, 76, 91, 80]]] }, [['Blue', 3], ['Red', 3]]),
  example('advanced', { caption: 'Expressed counts grouped by transcript class', prompt: 'Show each transcript separately without losing its class. Compare variation inside and between classes.',
    category: 'Transcript', labels: ['R1', 'R2', 'R3', 'R4', 'T1', 'T2', 'T3', 'T4', 'C1', 'C2', 'C3', 'C4'], unit: 'TPM', measure: 'Abundance',
    series: [['expression', 'Expression profile', [14, 28, 22, 8, 18, 34, 47, 26, 11, 9, 15, 5]]] }, [['Regulatory', 4], ['Transport', 4], ['Catalytic', 4]]),
];
