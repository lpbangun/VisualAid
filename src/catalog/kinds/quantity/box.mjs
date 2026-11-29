import { object, paragraph, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, round, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { line, rect } from '../../lib/quantity/chart.mjs';
import { distributionStyles, strips } from '../../lib/quantity/distributions.mjs';

export const id = 'box';
export const schema = object({ datasets: seriesIds(1) });
export { fallback };
const headers = ['Minimum', 'Q1', 'Median', 'Q3', 'Maximum'];
const method = 'Whiskers reach the minimum and maximum. Quartiles are medians of the two halves, excluding the middle observation when the sample size is odd.';
const median = sorted => round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2, 7);
export function compile({ datasets }, ctx) {
  const series = unaligned(bindSeries(datasets, ctx)).map(s => {
    const ordered = s.rows.map(r => r.value).sort((a, b) => a - b);
    const half = Math.floor(ordered.length / 2);
    return { ...s, five: [ordered[0], median(ordered.slice(0, half)), median(ordered), median(ordered.slice(-half)), ordered.at(-1)] };
  });
  return result({ series }, [paragraph(method), table(['Group', ...headers], series.map(s => [s.title, ...s.five.map(v => formatValue(v, s.y.unit))])), ...series.flatMap(individualAlt)]);
}
export const styles = distributionStyles(id);
export const render = ({ series }) => strips(series, (s, x) => {
  const [lo, q1, middle, q3, hi] = s.five.map(x);
  return { markup: line(lo, 0, hi, 0, 'q-edge') + line(lo, -7, lo, 7, 'q-edge') + line(hi, -7, hi, 7, 'q-edge') +
    rect(q1, -12, q3 - q1, 24, 'q-outline') + line(middle, -12, middle, 12, 'q-trace') };
}, s => `${s.title} · ${s.five.map((v, i) => `${headers[i]} ${formatValue(v, s.y.unit)}`).join(' · ')}`) + `<p class="q-note">${method}</p>`;
export const examples = [
  dataExample(id, 'introductory', { caption: 'How spread out are the quiz scores?', prompt: 'Show the middle half and the full span of scores.', category: 'Student', labels: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    unit: 'points', measure: 'Quiz score', series: [['quiz', 'Quiz scores', [9, 11, 12, 12, 15, 16, 20]]], fields: { datasets: ['quiz'] } }),
  dataExample(id, 'advanced', { caption: 'Recovery time across three habitat treatments', prompt: 'Compare central recovery time and dispersion. Identify the treatment with the longest upper whisker.',
    category: 'Plot', x: Array.from({ length: 11 }, (_, i) => i + 1), xUnit: '1', unit: 'days', measure: 'Recovery time',
    series: [['seed', 'Reseeded', [18, 20, 20, 21, 23, 24, 25, 26, 28, 31, 38]], ['mulch', 'Mulched', [15, 16, 18, 21, 21, 22, 23, 23, 25, 27, 28]],
      ['control', 'Untreated', [19, 22, 22, 25, 26, 28, 33, 35, 37, 42, 62]]], fields: { datasets: ['seed', 'mulch', 'control'] } }),
];
