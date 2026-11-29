import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { atMarker, chartStyles, fits, horizontalAxis, hueGroup, line, note, responsive, seriesKey, size, svg, target, text, title, verticalAxis } from './chart.mjs';

export const xyStyles = chartStyles;
export const straightGuide = 'Straight segments guide the eye between measured points; they are not additional readings.';
export const areaGuide = 'Shading shows height from zero. Straight edges guide the eye between recorded amounts.';

export function xy({ series, x, y }, { hue }, mode) {
  const scatter = mode === 'scatter', area = mode === 'area';
  const hues = seriesHues(hue.id, series.length, { scatter });
  const valuesX = series.flatMap(s => s.rows.map(r => r.x));
  const valuesY = series.flatMap(s => s.rows.map(r => r.value));
  const describe = (series, sample) => `${series.title} · ${sample.name ? `${sample.name} · ` : ''}${formatValue(sample.x, x.unit)} → ${formatValue(sample.value, y.unit)}`;
  return responsive((w, narrow) => {
    const left = narrow ? 51 : 64, top = 34, right = w - (narrow ? 24 : series.length > 1 && !scatter ? 110 : 31), bottom = narrow ? 200 : 282;
    const vx = horizontalAxis(valuesX, left, right, top, bottom, { divisions: narrow ? 3 : 6 });
    const vy = verticalAxis(valuesY, left, right, top, bottom, { zero: area, divisions: narrow ? 4 : 5 });
    const sx = vx.scale, sy = vy.scale;
    const rendered = series.map((s, i) => {
      const pairs = s.rows.map(r => `${size(sx(r.x))},${size(sy(r.value))}`);
      const floor = size(sy(0));
      const fill = area ? `<polygon points="${size(sx(s.rows[0].x))},${floor} ${pairs.join(' ')} ${size(sx(s.rows.at(-1).x))},${floor}" class="q-tint"/>` : '';
      const trace = scatter ? '' : `<polyline points="${pairs.join(' ')}" class="q-trace" stroke-dasharray="${lineStyle(hues[i])}"/>`;
      const points = s.rows.map(r => `<g>${title(describe(s, r))}${atMarker(hues[i], sx(r.x), sy(r.value), scatter ? 14 : series.length > 1 ? 10 : 12)}</g>`).join('');
      return { fill, ink: hueGroup(hues[i], trace + points), label: s.title, y: sy(s.rows.at(-1).value), x: sx(s.rows.at(-1).x) };
    });
    const labels = [];
    if (!narrow && !scatter && series.length > 1) {
      let prev = top - 17;
      const ranked = rendered.slice().sort((a, b) => a.y - b.y);
      ranked.forEach((p, i) => {
        if (!fits(p.label, w - right - 16, 12)) return;
        const labelY = Math.min(bottom - (ranked.length - 1 - i) * 17, Math.max(p.y, prev + 17));
        labels.push(line(p.x, p.y, right + 8, labelY, 'q-base'), text(right + 12, labelY + 4, p.label, 'start', 'q-small q-strong'));
        prev = labelY;
      });
    }
    // Group nearby points into non-overlapping hit regions large enough to
    // operate at notebook widths. Exact samples are always in the alternative.
    const nx = Math.min(16, Math.floor((right - left + 12) / 30));
    const ny = scatter ? Math.floor((bottom - top + 12) / 30) : 1;
    const band = (right - left + 12) / nx, bandH = (bottom - top + 12) / ny;
    const bins = Array.from({ length: nx * ny }, () => []);
    for (const s of series) for (const r of s.rows) {
      const bx = Math.min(nx - 1, Math.floor((sx(r.x) - left + 6) / band));
      const by = Math.min(ny - 1, Math.floor((sy(r.value) - top + 6) / bandH));
      bins[by * nx + bx].push(describe(s, r));
    }
    const limit = narrow ? 2 : 3;
    const focus = bins.map((samples, i) => {
      if (!samples.length) return '';
      const more = samples.length > limit ? ` / +${samples.length - limit} more (see text alternative)` : '';
      return target({ x: left - 6 + (i % nx) * band, y: top - 6 + Math.floor(i / nx) * bandH, w: band, h: bandH },
        samples.slice(0, limit).join(' / ') + more, w, bottom + 47);
    }).join('');
    return svg(w, bottom + (Math.max(...bins.map(b => b.length)) > 1 ? 91 : 72), `${axisName(y)} by ${axisName(x)}`,
      text(left, 19, axisName(y), 'start', 'q-axis-title') +
      text((left+right)/2, bottom+41, axisName(x), 'middle', 'q-axis-title') +
      rendered.map(r => r.fill).join('') + vx.markup + vy.markup + labels.join('') + rendered.map(r => r.ink).join('') + focus);
  }) + (series.length > 1 ? seriesKey(hues, series.map(s => s.title)) : '') + (scatter ? '' : note(area ? areaGuide : straightGuide));
}
