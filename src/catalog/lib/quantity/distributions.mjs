import { axisName, formatValue } from '../../drawing.mjs';
import { axesHead, chartStyles, horizontalAxis, line, responsive, svg, target, textBox, widthOf } from './chart.mjs';

export const distributionStyles = chartStyles;
export function strips(series, mark, describe, { rows = () => 46, extraValues = [] } = {}) {
  const measure = series[0].y;
  const values = [...series.flatMap(s => s.rows.map(r => r.value)), ...extraValues];
  return axesHead(measure) + responsive((w, narrow) => {
    const left = narrow ? 82 : 146, right = w - (narrow ? 26 : 38), top = 5;
    const a = horizontalAxis(values, left, right, top, top + 20, { divisions: narrow ? 2 : 6 });
    const tracks = series.map(s => mark(s, a.scale, narrow));
    const tracksH = tracks.map((t, i) => Math.max(rows(t, narrow, series[i]), 17 * Math.ceil(widthOf(series[i].title) / (left - 9)) + 8));
    const bottom = tracksH.reduce((a, h) => a + h, top);
    const axis = horizontalAxis(values, left, right, top, bottom, { divisions: narrow ? 2 : 6 });
    let y = top;
    const highlights = [];
    const body = series.map((s, i) => {
      const h = tracksH[i], middle = y + h / 2;
      const out = textBox(0, y, left-9, h, s.title, 'end') +
        line(left, middle, right, middle, 'q-grid') + `<g transform="translate(0 ${middle})">${tracks[i].markup}</g>`;
      highlights.push(target({ x: 1, y, w: w - 2, h }, describe(s), w, bottom + 25));
      y += h;
      return out;
    }).join('');
    return svg(w, bottom + (narrow ? 83 : 60), axisName(measure), axis.markup + body + highlights.join(''));
  });
}

export const sampleValue = (s, row) => formatValue(row.value, s.y.unit);
