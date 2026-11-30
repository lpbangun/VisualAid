import { object, table } from '../../contracts.mjs';
import { formatValue, seriesHues } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, altOf, bindSeries, exactFallback as fallback, result, round, seriesIds, signed } from '../../lib/quantity/data.mjs';
import { atMarker, axesHead, chartStyles, e, fits, hueGroup, line, responsive, svg, text, title, verticalAxis } from '../../lib/quantity/chart.mjs';

export const id = 'slope';
export const schema = object({ datasets: seriesIds(2, 2) });
export { fallback };
const changeUnit = unit => unit === '%' ? 'pp' : unit;
export function compile({ datasets }, ctx) {
  const spec = align(bindSeries(datasets, ctx), { kind: 'category' });
  const [measure, raw] = altOf(spec);
  const rows = spec.rows.map(r => ({ ...r, change: round(r.values[1] - r.values[0]) }));
  const trend = r => r.change === 0 ? 'No change' : r.change > 0 ? 'Rose' : 'Fell';
  return result({ ...spec, rows }, [measure, table([...raw.headers, 'Change', 'Direction'], raw.rows.map((r, i) => [...r, signed(rows[i].change, changeUnit(spec.y.unit)), trend(rows[i])]))]);
}
export const styles = chartStyles(id, `
& .q-slopes { list-style: none; padding: 0; margin-block: .5rem 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: .3rem .5rem; }
& .q-slopes li { min-height: 24px; font-size: .85rem; }
& .q-slopes li:is(:hover, :focus-visible) { background: var(--va-paper-2); }
& .q-slopes li span { display: none; }
& .q-slopes li:is(:hover, :focus-visible) span, & .q-slopes-shared li span { display: inline; }
`);
export function render({ x, y, rows, series }, { hue }) {
  const hues = seriesHues(hue.id, Math.min(rows.length, 4));
  const hueOf = i => rows.length <= 4 ? hues[i] : hues[0];
  const detail = r => `${formatValue(r.values[0], y.unit)} → ${formatValue(r.values[1], y.unit)} · ${signed(r.change, changeUnit(y.unit))}`;
  const paths = [...new Map(rows.map(r => [r.values.join('/'), r])).values()];
  const shared = rows.length !== paths.length || new Set(rows.map(r => r.values[1])).size < rows.length;
  return axesHead(y, x) + responsive((w, narrow) => {
    const top = 42, bottom = Math.max(narrow ? 178 : 248, top + (rows.length - 1) * 15), left = narrow ? 39 : 59, before = narrow ? 63 : 137, after = narrow ? 151 : 396;
    const shortHeadings = series.every(s => fits(s, narrow ? 92 : 178));
    const a = verticalAxis(rows.flatMap(r => r.values), left, after, top, bottom, { divisions: 4 });
    const names = rows.map(r => !shared && fits(r.label, w - after - 15, 13));
    const labelY = new Map();
    const ranked = rows.map((r, i) => [a.scale(r.values[1]), i]).sort(([a], [b]) => a - b);
    ranked.forEach(([p, i], order) => {
      // A simple vertical sweep and end constraint for nonoverlapping endpoints.
      const step = rows.length > 10 ? 12 : 15;
      const end = Math.min(bottom + 9 - (ranked.length - 1 - order) * step, Math.max(p, order ? labelY.get(ranked[order - 1][1]) + step : top - 3));
      labelY.set(i, end);
    });
    return svg(w, bottom + 19, `${y.label}: ${series[0]} versus ${series[1]}`, a.markup +
      line(before, top - 7, before, bottom, 'q-grid') + line(after, top - 7, after, bottom, 'q-grid') +
      text(before, 23, shortHeadings ? series[0] : '①', 'middle', 'q-strong') +
      text(after, 23, shortHeadings ? series[1] : '②', 'middle', 'q-strong') +
      paths.map((r, i) => {
        const h = shared ? hues[0] : hueOf(i), [a0, a1] = r.values.map(a.scale);
        const dash = rows.length <= 4 ? (h.dash === 'solid' ? 'none' : h.dash) : ['none', '9 5', '2 4', '9 4 2 4'][i % 4];
        return hueGroup(h, title(`${r.label}: ${detail(r)}`) + `<path d="M ${before} ${a0} L ${after} ${a1}" class="q-trace" stroke-dasharray="${dash}"/>` + atMarker(h, before, a0) + atMarker(h, after, a1));
      }).join('') + rows.map((r, i) => (names[i] ? line(after, a.scale(r.values[1]), after + 11, labelY.get(i), 'q-base') +
        text(after + 13, labelY.get(i) + 4, r.label, 'start', 'q-small') : '')).join('')) +
      (shortHeadings ? '' : `<div class="q-head"><bdi>① ${e(series[0])}</bdi><bdi>② ${e(series[1])}</bdi></div>`);
  }) + (shared ? '<p class="q-note">Some paths share an endpoint or overlap exactly. Read the pair of values for each item below.</p>' : '') + `<ol class="q-slopes${shared ? ' q-slopes-shared' : ''}">${rows.map(r => `<li tabindex="0" aria-label="${e(`${r.label}: ${detail(r)}`)}"><bdi>${e(r.label)}</bdi> <strong>${r.change > 0 ? '↑' : r.change < 0 ? '↓' : '—'} ${e(signed(r.change, changeUnit(y.unit)))}</strong><span> · <bdi>${e(formatValue(r.values[0], y.unit))} → ${e(formatValue(r.values[1], y.unit))}</bdi></span></li>`).join('')}</ol>`;
}
export const examples = [
  dataExample(id, 'introductory', { caption: 'Which seedlings reached closer to the light?', prompt: 'Compare heights at two observations for the same three seedlings.',
    category: 'Seedling', labels: ['Bean', 'Pea', 'Corn'], measure: 'Height', unit: 'cm',
    series: [['day-1', 'Day 1', [6, 4, 8]], ['day-7', 'Day 7', [11, 12, 10]]], fields: { datasets: ['day-1', 'day-7'] } }),
  dataExample(id, 'advanced', { caption: 'Turnout shifted across wards', prompt: 'Distinguish increases, decreases and a tie across two local elections; compare changes in percentage points.',
    category: 'Ward', labels: ['Northeast', 'Station', 'Heights', 'Civic', 'West Bank', 'West Gate'], measure: 'Voter turnout', unit: '%',
    series: [['old', '2018', [63, 53, 51, 49, 47, 42]], ['new', '2022', [55, 59, 54, 49, 53, 48]]], fields: { datasets: ['old', 'new'] } }),
];