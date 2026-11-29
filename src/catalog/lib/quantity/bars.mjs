import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { round } from './data.mjs';
import { chartStyles, e, fits, horizontalAxis, hueGroup, line, rect, responsive, seriesKey, svg, target, text, verticalAxis, title, widthOf } from './chart.mjs';

export const barStyles = id => chartStyles(id, `
& .q-chart .q-limit { stroke: var(--va-ink); stroke-width: 1.5; stroke-dasharray: 5 3; vector-effect: non-scaling-stroke; }
& .q-chart .q-zero-bar { stroke: var(--va-hue-mark); stroke-width: 2; vector-effect: non-scaling-stroke; }
& .q-chart .q-stack-part { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
& .q-chart .q-bar-name { font: 13px/1.15 var(--va-sans); color: var(--va-ink-2); text-align: end; overflow-wrap: anywhere; }
& .q-chart .q-bar-name > bdi { display: flex; justify-content: end; align-items: center; height: 100%; }
& .q-series-order { font-size: .82rem; color: var(--va-ink-3); }
@media (forced-colors: active) { & .q-chart :is(.q-zero-bar,.q-stack-part) { stroke: currentColor; } }
@media (forced-colors: active) { & .q-chart .q-limit { stroke: currentColor; } }
`);

export function bars(spec, { hue }, mode = 'single') {
  const { x, y, series, rows, cutoff, bands } = spec;
  const hues = seriesHues(hue.id, series.length);
  const displayValues = mode === 'stack' ? rows.map(r => round(r.values.reduce((a, b) => a + b, 0))) : rows.flatMap(r => r.values);
  const values = cutoff === undefined ? displayValues : [...displayValues, cutoff];
  const label = `${axisName(y)} by ${axisName(x)}`;
  const read = i => {
    const row = rows[i];
    return `${row.label} · ${row.values.map((v, j) => `${series.length > 1 ? `${series[j]}: ` : ''}${formatValue(v, y.unit)}`).join(' · ')}` +
      (mode === 'stack' ? ` · Total: ${formatValue(displayValues[i], y.unit)}` : '') +
      (cutoff === undefined ? '' : ` · ${row.values[0] < cutoff ? 'Below cutoff' : row.values[0] > cutoff ? 'Above cutoff' : 'At cutoff'}`) +
      (bands ? ` · ${bands.find(b => i >= b.start && i < b.end).label}` : '');
  };
  function horizontal(w, narrow) {
    const left = narrow ? 88 : Math.min(190, Math.max(110, ...rows.map(r => widthOf(r.label) + 14))), right = w - (narrow ? 32 : 58);
    const steps = rows.map(r => Math.max(mode === 'group' ? 50 : 29, Math.ceil(widthOf(r.label) / (left - 18)) * 17));
    const top = cutoff === undefined ? 8 : 30, bottom = top + steps.reduce((a,b) => a+b, 0);
    const starts = steps.map((_,i) => top + steps.slice(0,i).reduce((a,b) => a+b, 0));
    const a = horizontalAxis(values, left, right, top, bottom, { zero: true, divisions: narrow ? 3 : 6 });
    const body = rows.map((row, i) => {
      const cy = starts[i] + steps[i] / 2;
      let sum = 0;
      const marks = row.values.map((v, j) => {
        const begin = sum;
        if (mode === 'stack') sum = round(sum + v);
        const end = mode === 'stack' ? sum : v, p = a.scale(begin), q = a.scale(end);
        const h = mode === 'group' ? 9 : 20, y0 = cy - h / 2 + (mode === 'group' ? (j - (series.length - 1) / 2) * 11 : 0);
        const b = v === 0 ? (mode === 'stack' ? '' : line(q, y0, q, y0+h, 'q-zero-bar')) :
          mode === 'stack' && Math.abs(q-p) > 2 ? rect(p+1, y0, q-p-2, h, 'q-stack-part') : rect(Math.min(p, q), y0, Math.abs(q - p), h, 'q-bar');
        return hueGroup(hues[j], b + (mode === 'stack' && fits(series[j], q-p-8, 12) ? text((q+p)/2, cy+4, series[j], 'middle', 'q-small') : ''));
      }).join('');
      const v = displayValues[i];
      const exact = formatValue(v); // The shared axis heading already supplies the unit.
      const endpoint = a.scale(v), space = v < 0 ? endpoint - left : w - endpoint;
      const name = `<foreignObject x="0" y="${starts[i]}" width="${left-10}" height="${steps[i]}"><div class="q-bar-name" style="height:100%" xmlns="http://www.w3.org/1999/xhtml"><bdi>${e(row.label)}</bdi></div></foreignObject>`;
      return name + marks + (mode !== 'group' && fits(exact, space - 7, 12) ? text(endpoint + (v < 0 ? -6 : 6), cy + 4, exact, v < 0 ? 'end' : 'start', 'q-value') : '');
    }).join('');
    const limit = cutoff === undefined ? '' : `<g>${line(a.scale(cutoff), top, a.scale(cutoff), bottom, 'q-limit')}${text(a.scale(cutoff), 15, `Cutoff ${formatValue(cutoff)}`, a.scale(cutoff) > w / 2 ? 'end' : 'start', 'q-small q-strong')}</g>`;
    return svg(w, bottom + 69, label, a.markup + body + limit + text((left+right)/2, bottom+42, axisName(y), 'middle', 'q-axis-title') + rows.map((_, i) => target({ x: 1, y: starts[i], w: w - 2, h: steps[i] }, read(i), w, bottom + 46)).join(''));
  }
  function vertical(w, narrow) {
    const left = narrow ? 39 : 60, right = w - 12, top = bands ? 37 : 30, bottom = narrow ? 178 : 270;
    if (!bands && (rows.length > 6 || rows.some(r => !fits(r.label, (right-left)/rows.length-5)))) return horizontal(w, narrow);
    const a = verticalAxis(values, left, right, top, bottom, { zero: true, divisions: 5 });
    const step = (right - left) / rows.length;
    const tickStride = bands && rows.some(r => !fits(r.label, step - 2, 12)) ? Math.ceil(Math.max(...rows.map(r => widthOf(r.label,12) + 4)) / step) : 1;
    const longBands = bands?.some(b => !fits(b.label, step * (b.end - b.start) - 5, 12));
    const bandBG = (bands ?? []).map((band, i) => {
      const start = left + step * band.start, width = step * (band.end - band.start), center = start + width / 2;
      return (i % 2 === 0 ? rect(start, top, width, bottom - top, 'q-tint') : '') +
        line(start + 2, 27, start + width - 2, 27, 'q-edge') + (!longBands ? text(center, 19, band.label, 'middle', 'q-small q-strong') : '');
    }).join('');
    const body = rows.map((row, i) => {
      const center = left + (i + .5) * step;
      const barWidth = Math.min(mode === 'group' ? 32 : 38, step * .86 / series.length);
      const marks = row.values.map((v, j) => {
        const cx = center + (j - (series.length - 1) / 2) * barWidth, p = a.scale(0), q = a.scale(v);
        const exact = formatValue(v);
        return hueGroup(hues[j], (v !== 0 ? rect(cx - barWidth / 2, Math.min(p, q), barWidth, Math.abs(p - q), 'q-bar') : line(cx-barWidth/3,q,cx+barWidth/3,q,'q-zero-bar')) +
          (!bands && fits(exact, barWidth - 3, 12) ? text(cx, q + (v < 0 ? 14 : -6), exact, 'middle', 'q-value') : '') +
          (series.length > 1 && v !== 0 && barWidth >= 10 ? line(cx - barWidth / 2 + 1, q, cx + barWidth / 2 - 1, q, 'q-edge').replace('/>', ` stroke-dasharray="${lineStyle(hues[j])}"/>`) : ''));
      }).join('');
      return `<g>${step < 25 ? title(read(i)) : ''}${marks}${i % tickStride === 0 ? text(center, bottom + 22, row.label, 'middle', bands ? 'q-small' : '') : ''}</g>`;
    }).join('');
    const itemsPerTarget = Math.ceil(25 / step);
    const focus = [];
    for (let i = 0; i < rows.length; i += itemsPerTarget) {
      const n = Math.min(itemsPerTarget, rows.length - i);
      if (n * step < 24 && focus.length) break;
      focus.push(target({ x: left + i * step, y: top - 2, w: n * step, h: bottom - top + 27 },
        rows.slice(i, i + n).map((_, j) => read(i + j)).join(' / '), w, bottom + 28));
    }
    return svg(w, bottom + 62, label, text(left, 14, axisName(y), 'start', 'q-axis-title') + bandBG + a.markup + body + focus.join('')) +
      (longBands ? `<p class="q-note">${bands.map(b => `${e(b.label)} · ${e(rows[b.start].label)}–${e(rows[b.end-1].label)}`).join(' / ')}</p>` : '');
  }
  return responsive(mode === 'group' || bands ? vertical : horizontal) + (series.length > 1 ?
    `<div class="q-series-order">${mode === 'stack' ? 'Stack' : 'Series'} order</div>` + seriesKey(hues, series) : '');
}
