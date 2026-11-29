import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { round } from './data.mjs';
import { atMarker, axesHead, chartStyles, e, fits, horizontalAxis, hueGroup, key, line, rect, responsive, seriesKey, svg, target, text, verticalAxis, title } from './chart.mjs';

export const barStyles = id => chartStyles(id, `
& .q-chart .q-limit { stroke: var(--va-ink); stroke-width: 1.5; stroke-dasharray: 5 3; }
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
    const left = narrow ? 79 : 129, right = w - (narrow ? 24 : 46), step = mode === 'group' ? 49 : 32;
    const top = cutoff === undefined ? 6 : 24, bottom = top + rows.length * step;
    const numbered = rows.some(r => !fits(r.label, left - 12));
    const a = horizontalAxis(values, left, right, top, bottom, { zero: true, divisions: narrow ? 3 : 6 });
    const body = rows.map((row, i) => {
      const cy = top + (i + .5) * step;
      let sum = 0;
      const marks = row.values.map((v, j) => {
        const begin = sum;
        if (mode === 'stack') sum = round(sum + v);
        const end = mode === 'stack' ? sum : v, p = a.scale(begin), q = a.scale(end);
        const h = mode === 'group' ? 8 : 19, y0 = cy - h / 2 + (mode === 'group' ? (j - (series.length - 1) / 2) * 9 : 0);
        const b = v === 0 ? (mode === 'stack' ? '' : atMarker(hues[j], q, y0 + h / 2, 8)) :
          rect(Math.min(p, q), y0, Math.abs(q - p), h, mode === 'stack' ? 'q-outline' : 'q-bar');
        return hueGroup(hues[j], b + (mode === 'group' && v !== 0 ? atMarker(hues[j], q + (v < 0 ? -6 : 6), y0 + h / 2, 8) : '') +
          (mode === 'stack' && Math.abs(q - p) >= 10 ? text((q + p) / 2, cy + 4, j + 1, 'middle', 'q-on-mark q-small q-strong') : ''));
      }).join('');
      const v = displayValues[i];
      const exact = formatValue(v); // The shared axis heading already supplies the unit.
      const endpoint = a.scale(v), space = v < 0 ? endpoint - left : w - endpoint;
      return text(left - 9, cy + 4, numbered ? i + 1 : row.label, 'end') + marks +
        (mode !== 'group' && fits(exact, space - 7, 11) ? text(endpoint + (v < 0 ? -6 : 6), cy + 4, exact, v < 0 ? 'end' : 'start', 'q-small q-strong') : '');
    }).join('');
    const limit = cutoff === undefined ? '' : `<g>${line(a.scale(cutoff), top, a.scale(cutoff), bottom, 'q-limit')}${text(a.scale(cutoff), 15, `Cutoff ${formatValue(cutoff)}`, a.scale(cutoff) > w / 2 ? 'end' : 'start', 'q-small q-strong')}</g>`;
    return svg(w, bottom + 54, label, a.markup + body + limit + rows.map((_, i) => target({ x: 1, y: top + i * step, w: w - 2, h: step }, read(i), w, bottom + 24)).join('')) + (numbered ? key(rows.map(r => r.label)) : '');
  }
  function vertical(w, narrow) {
    // Dense categorical comparisons stay readable without horizontal page scroll.
    if (mode === 'group' && narrow && rows.length > 7) return horizontal(w, narrow);
    const left = narrow ? 39 : 62, right = w - 12, top = bands ? 33 : 14, bottom = narrow ? 161 : 197;
    const a = verticalAxis(values, left, right, top, bottom, { zero: true, divisions: 5 });
    const step = (right - left) / rows.length;
    const numbered = rows.some(r => !fits(r.label, step - 3, bands ? 11 : 13));
    const numberedBands = bands?.some(b => !fits(b.label, step * (b.end - b.start) - 5, 11));
    const bandBG = (bands ?? []).map((band, i) => {
      const start = left + step * band.start, width = step * (band.end - band.start), center = start + width / 2;
      return (i % 2 === 0 ? rect(start, top, width, bottom - top, 'q-tint') : '') +
        line(start + 2, 23, start + width - 2, 23, 'q-edge') + text(center, 17, numberedBands ? `B${i + 1}` : band.label, 'middle', 'q-small q-strong');
    }).join('');
    const body = rows.map((row, i) => {
      const center = left + (i + .5) * step;
      const barWidth = Math.min(mode === 'group' ? 32 : 38, step * .86 / series.length);
      const marks = row.values.map((v, j) => {
        const cx = center + (j - (series.length - 1) / 2) * barWidth, p = a.scale(0), q = a.scale(v);
        const glyphY = q + (v < 0 ? 6 : -6);
        return hueGroup(hues[j], (v !== 0 ? rect(cx - barWidth / 2, Math.min(p, q), barWidth, Math.abs(p - q), 'q-bar') : '') +
          (barWidth >= 8 || v === 0 ? atMarker(hues[j], cx, v === 0 ? p : glyphY, Math.min(10, barWidth)) : '') +
          (series.length > 1 && barWidth >= 14 ? line(cx - barWidth / 2 + 1, q, cx + barWidth / 2 - 1, q, 'q-edge').replace('/>', ` stroke-dasharray="${lineStyle(hues[j])}"/>`) : ''));
      }).join('');
      return `<g>${step < 25 ? title(read(i)) : ''}${marks}${text(center, bottom + 22, numbered ? i + 1 : row.label, 'middle', numbered || bands ? 'q-small' : '')}</g>`;
    }).join('');
    const itemsPerTarget = Math.ceil(25 / step);
    const focus = [];
    for (let i = 0; i < rows.length; i += itemsPerTarget) {
      const n = Math.min(itemsPerTarget, rows.length - i);
      if (n * step < 24 && focus.length) break;
      focus.push(target({ x: left + i * step, y: top - 2, w: n * step, h: bottom - top + 27 },
        rows.slice(i, i + n).map((_, j) => read(i + j)).join(' / '), w, bottom + 28));
    }
    return svg(w, bottom + 61, label, bandBG + a.markup + body + focus.join('')) + (numbered ? key(rows.map(r => r.label)) : '') +
      (numberedBands ? key(bands.map((b, i) => `B${i + 1} · ${b.label}`)) : '');
  }
  return axesHead(y, x) + responsive(mode === 'group' || bands ? vertical : horizontal) +
    (mode === 'stack' ? `<ol class="q-key" aria-label="Stack order">${series.map(s => `<li><bdi>${e(s)}</bdi></li>`).join('')}</ol>` :
      series.length > 1 ? seriesKey(hues, series) : '');
}
