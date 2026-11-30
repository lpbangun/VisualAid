import { axisName, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { round } from './data.mjs';
import { barEnd, chartStyles, e, fits, horizontalAxis, hueGroup, line, rect, responsive, seriesKey, svg, target, text, textBox, verticalAxis, title, widthOf } from './chart.mjs';

export const barStyles = id => chartStyles(id, `
& .q-chart .q-value-on-blue { fill: var(--va-paper); stroke: none; }
@media (forced-colors: active) { & .q-chart .q-value-on-blue { fill: currentColor; } }
& .q-chart .q-limit { stroke: var(--va-ink); stroke-width: 1.5; stroke-dasharray: 5 3; vector-effect: non-scaling-stroke; }
& .q-chart .q-zero-bar { stroke: var(--va-hue-mark); stroke-width: 2; vector-effect: non-scaling-stroke; }
& .q-chart .q-stack-part { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
& .q-ghost { fill: none; stroke: var(--va-rule); stroke-dasharray: 4 3; vector-effect: non-scaling-stroke; }
& .q-changed .q-bar { stroke: var(--va-ink); }
& .q-series-order { font-size: .82rem; color: var(--va-ink-3); }
@media (forced-colors: active) { & .q-chart :is(.q-zero-bar,.q-stack-part) { stroke: currentColor; } }
@media (forced-colors: active) { & .q-chart .q-limit { stroke: currentColor; } }
`);

export function bars(spec, { hue }, mode = 'single') {
  const { x, y, series, rows, cutoff, cutoffUnit = '1', bands, domainValues = [], ghost, emphasize = [], headline = false } = spec;
  const hues = seriesHues(hue.id, series.length);
  const displayValues = mode === 'stack' ? rows.map(r => round(r.values.reduce((a, b) => a + b, 0))) : rows.flatMap(r => r.values);
  const values = [...displayValues, ...domainValues, ...(cutoff === undefined ? [] : [cutoff])];
  const label = `${axisName(y)} by ${axisName(x)}`;
  const read = i => {
    const row = rows[i];
    return `${row.label} · ${row.values.map((v, j) => `${series.length > 1 ? `${series[j]}: ` : ''}${formatValue(v, y.unit)}`).join(' · ')}` +
      (mode === 'stack' ? ` · Total: ${formatValue(displayValues[i], y.unit)}` : '') +
      (cutoff === undefined ? '' : ` · ${row.values[0] < cutoff ? 'Below cutoff' : row.values[0] > cutoff ? 'Above cutoff' : 'At cutoff'}`) +
      (bands ? ` · ${bands.find(b => i >= b.start && i < b.end).label}` : '');
  };
  function horizontal(w, narrow) {
    const signed = values.some(v=>v<0) && values.some(v=>v>0);
    const left = narrow ? (signed ? Math.min(88, Math.max(62, ...rows.map(r=>widthOf(r.label)+12))) : 88) : Math.min(190, Math.max(110, ...rows.map(r => widthOf(r.label) + 14))), right = w - (narrow ? 32 : 58);
    const steps = rows.map(r => {
      // foreignObject labels wrap at word boundaries, not at total width / row width.
      const capacity = left - 12;
      let lines = 1, lineWidth = 0;
      for (const word of r.label.split(/\s+/)) {
        const width = widthOf(word, 13);
        if (lineWidth && lineWidth + 5 + width > capacity) { lines++; lineWidth = 0; }
        if (width > capacity) { lines += Math.ceil(width / capacity) - 1; lineWidth = width % capacity || capacity; }
        else { lineWidth += (lineWidth ? 5 : 0) + width; }
      }
      return Math.max(mode === 'group' ? 20 * series.length + 5 : 30, lines * 17 + 5);
    });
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
        const h = mode === 'group' ? 16 : 20, y0 = cy - h / 2 + (mode === 'group' ? (j - (series.length - 1) / 2) * 20 : 0);
        const past = ghost?.[i]?.[j];
        const previous = Number.isFinite(past) && past !== v ? barEnd(p,a.scale(past),y0-3,h+6,false,'q-ghost') : '';
        const b = mode === 'dot' ? `<circle cx="${q}" cy="${y0+h/2}" r="4" fill="var(--va-hue-mark)" stroke="var(--va-hue-ink)"/>` : v === 0 ? (mode === 'stack' ? '' : line(q, y0, q, y0+h, 'q-zero-bar')) :
          mode === 'stack' ? barEnd(Math.min(p+1,(p+q)/2), Math.max(q-1,(p+q)/2), y0,h,false,'q-stack-part',j === series.length-1 ? 4 : 0) : barEnd(p,q,y0,h);
        const exact = formatValue(v), negative = v < 0;
        const space = negative ? q-left : w-q;
        const cutoffX = cutoff === undefined ? null : a.scale(cutoff);
        const clashes = cutoffX !== null && (negative ? cutoffX < q-4 && cutoffX > q-8-widthOf(exact,12) : cutoffX > q+4 && cutoffX < q+8+widthOf(exact,12));
        const unfit = clashes || !fits(exact, space-6, 12);
        const inside = unfit && fits(exact,Math.abs(p-q)-8,12);
        const anchor = negative !== inside ? 'end' : 'start';
        const bridge = unfit && !inside && !clashes && negative && signed;
        const lx = inside ? q + (negative ? 5 : -5) : clashes ? cutoffX+(negative ? -5 : 5) : bridge ? p+6 : unfit && negative ? left+1 : unfit ? w-1 : q + (negative ? -5 : 5);
        const tone = inside && hues[j].id === 'blue' && mode !== 'dot' ? ' q-value-on-blue' : unfit && !bridge ? ' q-value-inside' : '';
        const label = text(lx,y0+h/2+4,exact,bridge ? 'start' : unfit && !inside && !clashes ? (negative ? 'start' : 'end') : anchor,`q-value${tone}`);
        return hueGroup(hues[j], `<g data-q-datum="${i}:${j}" class="${emphasize.includes(i) ? 'q-changed' : ''}">${b}${previous}` + (mode !== 'stack' ? label : fits(exact,q-p-5,12) ? text((q+p)/2,cy+4,exact,'middle','q-value') : '') + '</g>');
      }).join('');
      const name = textBox(0, starts[i], left-10, steps[i], row.label, 'end');
      const value = displayValues[i];
      return name + marks + (mode === 'stack' ? text(Math.min(w-2,a.scale(value)+5),cy+4,formatValue(value),'start','q-value') : '');
    }).join('');
    const limit = cutoff === undefined ? '' : `<g>${line(a.scale(cutoff), top, a.scale(cutoff), bottom, 'q-limit')}${text(a.scale(cutoff), 15, `Cutoff ${formatValue(cutoff, cutoffUnit)}`, a.scale(cutoff) > w / 2 ? 'end' : 'start', 'q-small q-strong')}</g>`;
    const measure = axisName(y);
    const titleW = Math.min(w - 8, Math.max(110, widthOf(measure)+14));
    const titleX = Math.max(4,Math.min(w-titleW-4,(left+right-titleW)/2));
    const titleH = Math.max(18, Math.ceil(widthOf(measure) / titleW) * 18);
    return svg(w, bottom + 32 + titleH, label, a.markup + limit + body + textBox(titleX, bottom+30, titleW, titleH, measure, 'middle') + rows.map((_, i) => target({ x: 1, y: starts[i], w: w - 2, h: steps[i] }, read(i), w, 0)).join(''));
  }
  function vertical(w, narrow) {
    const left = narrow ? 39 : 60, right = w - 12, measureName = axisName(y);
    const titleH = Math.ceil(widthOf(measureName)/(w-14))*17;
    const step = (right-left)/rows.length;
    const barWidth = Math.min(mode === 'group' ? 32 : 38, step * .86 / series.length);
    const longValue = rows.some(r => r.values.some(v => !fits(formatValue(v),barWidth-2,12)));
    if (!bands && (longValue || rows.length > 6 || rows.some(r => !fits(r.label,step-5)))) return horizontal(w, narrow);
    const valueHead = longValue ? Math.max(...rows.map(r => widthOf(formatValue(r.values[0]),12)))+3 : 15;
    const top = titleH + (bands ? 27 : 2) + valueHead, bottom = top + (narrow ? 146 : 240);
    const a = verticalAxis(values, left, right, top, bottom, { zero: true, divisions: 5 });
    const tickStride = bands && rows.some(r => !fits(r.label, step - 2, 12)) ? Math.ceil(Math.max(...rows.map(r => widthOf(r.label,12) + 4)) / step) : 1;
    const longBands = bands?.some(b => !fits(b.label, step * (b.end - b.start) - 5, 12));
    const bandBG = (bands ?? []).map((band, i) => {
      const start = left + step * band.start, width = step * (band.end - band.start), center = start + width / 2;
      return (i % 2 === 0 ? rect(start, top, width, bottom - top, 'q-tint') : '') +
        line(start + 2, top-valueHead-6, start + width - 2, top-valueHead-6, 'q-edge') + (!longBands ? text(center, top-valueHead-14, band.label, 'middle', 'q-small q-strong') : '');
    }).join('');
    const body = rows.map((row, i) => {
      const center = left + (i + .5) * step;
      const marks = row.values.map((v, j) => {
        const cx = center + (j - (series.length - 1) / 2) * barWidth, p = a.scale(0), q = a.scale(v);
        const exact = formatValue(v);
        const ly = q+(v < 0 ? 14 : -5);
        const value = longValue ? `<g transform="translate(${cx} ${q+(v < 0 ? 4 : -4)}) rotate(-90)">${text(0,4,exact,v < 0 ? 'end' : 'start','q-value')}</g>` : text(cx,ly,exact,'middle','q-value');
        return hueGroup(hues[j], `<g data-q-datum="${i}:${j}">` + (v !== 0 ? barEnd(p,q,cx-barWidth/2,barWidth,true) : line(cx-barWidth/3,q,cx+barWidth/3,q,'q-zero-bar')) + value +
          (series.length > 1 && v !== 0 && barWidth >= 10 ? line(cx - barWidth / 2 + 1, q, cx + barWidth / 2 - 1, q, 'q-edge').replace('/>', ` stroke-dasharray="${lineStyle(hues[j])}"/>`) : '') + '</g>');
      }).join('');
      return `<g>${step < 25 ? title(read(i)) : ''}${marks}${i % tickStride === 0 ? text(center, bottom + 22, row.label, 'middle', bands ? 'q-small' : '') : ''}</g>`;
    }).join('');
    const itemsPerTarget = Math.ceil(25 / step);
    const focus = [];
    for (let i = 0; i < rows.length; i += itemsPerTarget) {
      const n = Math.min(itemsPerTarget, rows.length - i);
      if (n * step < 24 && focus.length) break;
      focus.push(target({ x: left + i * step, y: top - 2, w: n * step, h: bottom - top + 27 },
        rows.slice(i, i + n).map((_, j) => read(i + j)).join(' / '), w, 0));
    }
    return svg(w, bottom + 34, label, textBox(7, 0, w-14, titleH, measureName) + bandBG + a.markup + body + focus.join('')) +
      (longBands ? `<p class="q-note">${bands.map(b => `${e(b.label)} · ${e(rows[b.start].label)}–${e(rows[b.end-1].label)}`).join(' / ')}</p>` : '');
  }
  return (headline ? `<p class="q-note">${e(axisName(y))}</p>` : '') + responsive(mode === 'group' || bands ? vertical : horizontal) + (series.length > 1 ?
    `<div class="q-series-order">${mode === 'stack' ? 'Stack' : 'Series'} order</div>` + seriesKey(hues, series) : '');
}
