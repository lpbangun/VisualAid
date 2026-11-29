import { object, paragraph } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindSeries, exactFallback as fallback, individualAlt, result, seriesIds, unaligned } from '../../lib/quantity/data.mjs';
import { distributionStyles, sampleValue, strips } from '../../lib/quantity/distributions.mjs';
import { size } from '../../lib/quantity/chart.mjs';

export const id = 'dot-strip';
export const schema = object({ datasets: seriesIds(1) });
export { fallback };
const guide = 'One dot per observation. Nearby dots stack without shifting their horizontal positions.';
export function compile({ datasets }, ctx) {
  const series = unaligned(bindSeries(datasets, ctx));
  return result({ series }, [paragraph(guide), ...series.flatMap(individualAlt)]);
}
export const styles = distributionStyles(id, `
& .q-dot-mark { fill: var(--va-hue-mark); stroke: var(--va-paper); stroke-width: 1; }
@media (forced-colors: active) { & .q-dot-mark { fill: none; stroke: currentColor; } }
`);
export const render = ({ series }) => strips(series, (s, x, narrow) => {
  const distance = narrow ? 9 : 11, levels = [];
  const dots = s.rows.slice().sort((a, b) => a.value - b.value).map(r => {
    const px = x(r.value);
    let level = levels.findIndex(prev => px - prev >= distance);
    if (level === -1) level = levels.length;
    levels[level] = px;
    return [px, level];
  });
  return { markup: dots.map(([px, i]) => `<circle class="q-dot-mark" cx="${size(px)}" cy="${size((levels.length / 2 - i - .5) * distance)}" r="${(distance - 1) / 2}"/>`).join(''), height: levels.length * distance + 16 };
}, s => `${s.title} · ${s.rows.slice().sort((a, b) => a.value - b.value).map(r => sampleValue(s, r)).join(', ')}`, { rows: t => Math.max(34, t.height) });
export const examples = [
  dataExample(id, 'introductory', { caption: 'How many siblings?', prompt: 'Show every response, including repeated counts at the same position.', category: 'Pupil', labels: ['Ali', 'Jae', 'Lea', 'Mia', 'Oli', 'Zoe'],
    unit: 'siblings', measure: 'Sibling count', series: [['survey', 'Class survey', [2, 1, 2, 0, 4, 2]]], fields: { datasets: ['survey'] } }),
  dataExample(id, 'advanced', { caption: 'Reload latency with and without caching', prompt: 'Compare clustering and repeated times without hiding the relatively slow cached run.', category: 'Run', x: Array.from({ length: 12 }, (_, i) => i + 1), xUnit: '1',
    unit: 'ms', measure: 'Latency', series: [['cold', 'Cold start', [410, 411, 500, 525, 350, 420, 450, 471, 500, 490, 445, 424]],
      ['warm', 'Cached', [80, 90, 90, 105, 82, 115, 100, 95, 380, 95, 102, 97]]], fields: { datasets: ['cold', 'warm'] } }),
];
