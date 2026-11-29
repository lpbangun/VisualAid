import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindOne, exactFallback as fallback, individualAlt, result, rowLabel } from '../../lib/quantity/data.mjs';
import { barEnd, chartStyles, horizontalAxis, note, rect, responsive, svg, target, text, title, verticalAxis } from '../../lib/quantity/chart.mjs';

export const id = 'histogram';
export const schema = object({ dataset: identifier, bins: { type: 'integer', minimum: 2, maximum: 8, description: 'Number of equal-width bins over the source observations (dataset y values).' } }, ['dataset']);
export { fallback };
const policy = 'Bins include the left edge; only the last bin includes its right edge.';
const range = (b, last) => `[${b.from}, ${b.to}${last ? ']' : ')'}`;
export function compile({ dataset, bins = 5 }, ctx) {
  const d = bindOne(dataset, ctx);
  // v2 measurements have six decimal places. Compute assignments with integer
  // millionths so a decimal value on a boundary is not put in the wrong bin.
  const observations = d.rows.map(r => Math.round(r.y * 1e6));
  const low = Math.min(...observations), high = Math.max(...observations);
  const count = low === high ? 1 : bins;
  const span = Math.max(1, Math.ceil((high - low) / count));
  const buckets = Array.from({ length: count }, (_, i) => ({ from: (low + i * span) / 1e6, to: (low + (i + 1) * span) / 1e6, count: 0 }));
  observations.forEach(v => buckets[Math.min(count - 1, Math.floor((v - low) / span))].count++);
  return result({ name: d.title, measurement: d.y, buckets }, [paragraph(`${d.title} · ${axisName(d.y)}. ${policy}`),
    table(['Interval', 'Count'], buckets.map((b, i) => [range(b, i === count - 1), String(b.count)])),
    ...individualAlt({ ...d, rows: d.rows.map(r => ({ label: rowLabel(d, r), value: r.y, name: r.x !== undefined ? r.object?.label : undefined })) })]);
}
export const styles = chartStyles(id);
export function render({ name, measurement, buckets }) {
  return responsive((w, narrow) => {
    const left = narrow ? 37 : 52, right = w - (narrow ? 46 : 53), top = 38, bottom = narrow ? 156 : 221;
    const y = verticalAxis(buckets.map(b => b.count), left, right, top, bottom, { integer: true, zero: true });
    const x = horizontalAxis([buckets[0].from, buckets.at(-1).to], left, right, top, bottom, { divisions: narrow ? 2 : 5 });
    const marks = buckets.map(b => {
      const l = x.scale(b.from), r = x.scale(b.to), cy = y.scale(b.count);
      return (b.count ? barEnd(bottom,cy,l,r-l,true) : '') + text((l + r) / 2, cy - 5, b.count, 'middle', 'q-value');
    }).join('');
    const inspection = [];
    const label = (b, i) => `${range(b, i === buckets.length - 1)}${measurement.unit === '1' ? '' : ` ${measurement.unit}`} · ${b.count} ${b.count === 1 ? 'observation' : 'observations'}`;
    const minimum = Math.ceil(25 / (x.scale(buckets[0].to) - x.scale(buckets[0].from)));
    for (let i = 0; i < buckets.length; i += minimum) {
      const slice = buckets.slice(i, i + minimum), l = x.scale(slice[0].from), r = x.scale(slice.at(-1).to);
      const readings = slice.map((b, j) => label(b, i + j)).join(' / ');
      inspection.push(r - l >= 24 ? target({ x: l, y: top, w: r - l, h: bottom - top }, readings, w, 0) :
        `<g>${title(readings)}${rect(l, top, r - l, bottom - top, 'q-hit')}</g>`);
    }
    return svg(w, bottom + 48, `${name} · Count by ${axisName(measurement)}`, x.markup + y.markup + marks + text(left,15,'Count','start','q-axis-title') + text((left+right)/2,bottom+42,axisName(measurement),'middle','q-axis-title') + inspection.join(''));
  }) + note(policy);
}
export const examples = [
  dataExample(id, 'introductory', { caption: 'How long were the class jumps?', prompt: 'Group the jump distances into intervals and find the most common interval.', category: 'Trial', x: [1, 2, 3, 4, 5, 6, 7, 8, 9], xUnit: '1',
    unit: 'cm', measure: 'Jump distance', series: [['jumps', 'Standing jumps', [95, 128, 105, 153, 124, 115, 120, 137, 109]]], fields: { dataset: 'jumps', bins: 4 } }),
  dataExample(id, 'advanced', { caption: 'Arrival delays on the airport shuttle', prompt: 'Keep empty intervals visible so the long right tail is not mistaken for a second peak.', category: 'Trip', x: Array.from({ length: 16 }, (_, i) => i + 1), xUnit: '1',
    unit: 'min', measure: 'Arrival delay', series: [['trips', 'Weekday shuttle', [-2, 0.5, 2, 4, 0, 1, 2.5, 3, 2, 7, 4, 3, 3.5, 17, 1, 2]]], fields: { dataset: 'trips', bins: 7 } }),
];
