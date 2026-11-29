import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { round } from './data.mjs';
import { atMarker, axesHead, chartStyles, fits, horizontalAxis, hueGroup, key, line, rect, responsive, seriesKey, svg, target, text, verticalAxis, title } from './chart.mjs';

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
    const left = narrow ? 88 : 170, right = w - (narrow ? 24 : 46), step = mode === 'group' ? 49 : 32;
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
          rect(Math.min(p, q), y0, Math.abs(q - p), h, 'q-bar');
        return hueGroup(hues[j], b + (mode === 'group' && v !== 0 ? atMarker(hues[j], q + (v < 0 ? -6 : 6), y0 + h / 2, 8) : '') +
          (mode === 'stack' && Math.abs(q - p) >= 18 ? text((q + p) / 2, cy + 4, j + 1, 'middle', 'q-on-mark q-small q-strong') : ''));
      }).join('');
      const v = displayValues[i];
      const exact = formatValue(v, y.unit);
      const endpoint = a.scale(v), space = v < 0 ? endpoint - left : w - endpoint;
      return text(left - 9, cy + 4, numbered ? i + 1 : row.label, 'end') + marks +
        (mode !== 'group' && fits(exact, space - 7, 11) ? text(endpoint + (v < 0 ? -6 : 6), cy + 4, exact, v < 0 ? 'end' : 'start', 'q-small q-strong') : '');
    }).join('');
    const limit = cutoff === undefined ? '' : `<g>${line(a.scale(cutoff), top, a.scale(cutoff), bottom, 'q-limit')}${text(a.scale(cutoff), 15, `Cutoff ${formatValue(cutoff, y.unit)}`, a.scale(cutoff) > w / 2 ? 'end' : 'start', 'q-small q-strong')}</g>`;
    return svg(w, bottom + 58, label, a.markup + body + limit + rows.map((_, i) => target({ x: 1, y: top + i * step, w: w - 2, h: step }, read(i), w, bottom + 26)).join('')) + (numbered ? key(rows.map(r => r.label)) : '');
  }
  function vertical(w, narrow) {
    // Dense categorical comparisons stay readable without horizontal page scroll.
    if (mode === 'group' && narrow && rows.length > 7) return horizontal(w, narrow);
    const left = narrow ? 39 : 62, right = w - 12, top = bands ? 33 : 14, bottom = narrow ? 161 : 197;
    const a = verticalAxis(values, left, right, top, bottom, { zero: true, divisions: 5 });
    const step = (right - left) / rows.length;
    const numbered = rows.some(r => !fits(r.label, step - 8));
    const bandBG = (bands ?? []).map((band, i) => {
      const start = left + step * band.start, width = step * (band.end - band.start), center = start + width / 2;
      return (i % 2 === 0 ? rect(start, top, width, bottom - top, 'q-tint') : '') +
        line(start + 2, 23, start + width - 2, 23, 'q-edge') + text(center, 17, fits(band.label, width - 5, 11) ? band.label : `B${i + 1}`, 'middle', 'q-small q-strong');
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
      return `<g>${step < 25 ? title(read(i)) : ''}${marks}${text(center, bottom + 30, numbered ? i + 1 : row.label, 'middle', numbered ? 'q-small' : '')}</g>`;
    }).join('');
    return svg(w, bottom + (step >= 25 ? 82 : 38), label, bandBG + a.markup + body + (step < 25 ? '' : rows.map((_, i) =>
      target({ x: left + i * step, y: top - 2, w: step, h: bottom - top + 36 }, read(i), w, bottom + 39)).join(''))) +
      (numbered ? key(rows.map(r => r.label)) : '');
  }
  return axesHead(y, x) + responsive(mode === 'group' || bands ? vertical : horizontal) +
    (mode === 'stack' ? `<ol class="q-key" aria-label="Stack order">${series.map((s, i) => `<li>${seriesKey([hues[i]], [s])}</li>`).join('')}</ol>` :
      series.length > 1 ? seriesKey(hues, series) : '') + (bands ? `<ol class="q-key" aria-label="Bands">${bands.map((b, i) => `<li>${textSafe(`B${i + 1} · ${b.label}`)}</li>`).join('')}</ol>` : '');
}

import { e as textSafe } from './chart.mjs';
