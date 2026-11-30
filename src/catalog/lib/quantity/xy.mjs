import { axisName, directLabels, formatValue, lineStyle, seriesHues } from '../../drawing.mjs';
import { atMarker, chartStyles, e as textValue, fits, horizontalAxis, hueGroup, line, note, rect, responsive, seriesKey, size, svg, target, text, title, verticalAxis } from './chart.mjs';

export const xyStyles = id => chartStyles(id, `
& .q-chart .q-event { fill: var(--va-paper); stroke: var(--va-ink); stroke-width: 1.4; vector-effect: non-scaling-stroke; }
& .q-chart .q-event-text { paint-order: stroke; stroke: var(--va-paper); stroke-width: 3px; stroke-linejoin: round; }
& .q-chart .q-event-leader { stroke: var(--va-rule); stroke-width: 1; fill: none; }
& .q-chart .q-period { fill: var(--va-hue-tint); stroke: var(--va-rule); stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
`);
export const straightGuide = 'Straight segments guide the eye between measured points; they are not additional readings.';
export const areaGuide = 'Shading shows height from zero. Straight edges guide the eye between recorded amounts.';

export function xy({ series, x, y, events = [], band: period, domainX = [], domainY = [] }, { hue }, mode) {
  const scatter = mode === 'scatter', area = mode === 'area';
  const hues = seriesHues(hue.id, series.length, { scatter });
  const valuesX = [...domainX, ...series.flatMap(s => s.rows.map(r => r.x))];
  const valuesY = [...domainY, ...series.flatMap(s => s.rows.map(r => r.value))];
  const describe = (series, sample) => `${series.title} · ${sample.name ? `${sample.name} · ` : ''}${formatValue(sample.x, x.unit)} → ${formatValue(sample.value, y.unit)}`;
  return responsive((w, narrow) => {
    const left = narrow ? 48 : 64, top = period ? 54 : 34, right = w - (scatter ? 24 : narrow ? 71 : 119), bottom = (narrow ? 170 : 248) + top;
    const vx = horizontalAxis(valuesX, left, right, top, bottom, { divisions: narrow ? 3 : 6 });
    const vy = verticalAxis(valuesY, left, right, top, bottom, { zero: area, divisions: narrow ? 4 : 5 });
    const sx = vx.scale, sy = vy.scale;
    // Keep exact positions. When a marker would overprint another, use a
    // stem to a nearby glyph instead of silently jittering the data itself.
    const locations = scatter ? series.flatMap((s, i) => s.rows.map(r => ({ r, i, x: sx(r.x), y: sy(r.value) }))) : [];
    const gap = 15, drawn = new Map();
    for (const [j, p] of locations.entries()) {
      if (!locations.some((q,k) => j !== k && Math.hypot(p.x-q.x,p.y-q.y) < gap)) continue;
      for (const radius of [12, 20, 32, 44]) {
        const found = Array.from({ length: 8 }, (_, k) => {
          const angle = Math.PI * ((k + 2 * p.i + 4) % 8) / 4;
          return [p.x + radius * Math.cos(angle), p.y + radius * Math.sin(angle)];
        }).find(([x, y]) => x >= left + 7 && x <= right - 7 && y >= top + 7 && y <= bottom - 7 &&
          locations.every(q => Math.hypot(q.x-x,q.y-y) >= 10) && [...drawn.values()].every(q => Math.hypot(q[0]-x,q[1]-y) >= gap));
        if (found) { drawn.set(p.r, found); break; }
      }
    }
    const stems = [...drawn].map(([r, [x,y]]) => line(sx(r.x),sy(r.value),x,y,'q-event-leader')).join('') +
      [...new Set([...drawn.keys()].map(r => `${size(sx(r.x))},${size(sy(r.value))}`))].map(pt => {
        const [x,y] = pt.split(',');
        return `<circle class="q-event" cx="${x}" cy="${y}" r="2.5"/>`;
      }).join('');
    const rendered = series.map((s, i) => {
      const pairs = s.rows.map(r => `${size(sx(r.x))},${size(sy(r.value))}`);
      const floor = size(sy(0));
      const fill = area ? `<polygon points="${size(sx(s.rows[0].x))},${floor} ${pairs.join(' ')} ${size(sx(s.rows.at(-1).x))},${floor}" class="q-tint"/>` : '';
      const trace = scatter ? '' : `<polyline points="${pairs.join(' ')}" class="q-trace" stroke-dasharray="${lineStyle(hues[i])}"/>`;
      const points = s.rows.map(r => `<g>${title(describe(s, r))}${!scatter && series.length === 1 ? `<circle cx="${size(sx(r.x))}" cy="${size(sy(r.value))}" r="2.6" fill="var(--va-hue-mark)" stroke="var(--va-paper)"/>` : atMarker(hues[i], ...(drawn.get(r) ?? [sx(r.x), sy(r.value)]), scatter ? 13 : s.rows.length > 10 ? 7 : 9)}</g>`).join('');
      return { fill, ink: hueGroup(hues[i], trace + points), label: s.title, y: sy(s.rows.at(-1).value), x: sx(s.rows.at(-1).x) };
    });
    const labels = [];
    if (!scatter) {
      let prev = top - 17;
      const ranked = rendered.slice().sort((a, b) => a.y - b.y);
      ranked.forEach((p, i) => {
        // Do not shorten both “Supply …” series to the same name. Use
        // the exact name where it fits, otherwise its keyed series glyph.
        const color = hues[rendered.indexOf(p)], direct = fits(p.label, w-right-12, 13);
        if (!direct && rendered.length === 1) return;
        const labelY = Math.min(bottom - (ranked.length - 1 - i) * 17, Math.max(p.y, prev + 17));
        labels.push(line(p.x, p.y, right + 5, labelY, 'q-event-leader'), direct ? text(right + 8, labelY + 4, p.label, 'start', 'q-small') : hueGroup(color, atMarker(color, right + 15, labelY, 13)));
        prev = labelY;
      });
    }
    const bandLeft = period ? sx(period.start) : left;
    const bandWidth = period ? sx(period.end)-bandLeft : 0;
    const shade = period ? rect(bandLeft,top,bandWidth,bottom-top,'q-period') + text(Math.max(left+47,Math.min(right-45,bandLeft+bandWidth/2)),top-9,period.name,'middle','q-small q-event-text') : '';
    const candidates = events.map(o => ({ x:sx(o.x), y:sy(o.value), width:o.name.length*6.7, height:15, label:o.name }));
    const {placed} = directLabels(narrow ? [] : candidates, { width:right+10, height:bottom+4, gap:7, diagonal:true, obstacles:[{x:0,y:0,width:left,height:bottom},{x:left,y:0,width:right-left,height:top}] });
    const annotated = candidates.map(({x,y}) => `<circle class="q-event" cx="${size(x)}" cy="${size(y)}" r="4"/>`).join('') + placed.map(o => line(...o.anchor,Math.max(o.x,Math.min(o.anchor[0],o.x+o.width)),o.y+o.height/2,'q-event-leader') + text(o.x,o.y+12,o.label,'start','q-small q-event-text')).join('');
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
        samples.slice(0, limit).join(' / ') + more, w, 0);
    }).join('');
    const stemKey = drawn.size ? '<p class="q-note">Short leaders point to the exact positions of nearby marks.</p>' : '';
    return svg(w, bottom + 48, `${axisName(y)} by ${axisName(x)}`,
      text(left, 19, axisName(y), 'start', 'q-axis-title') +
      text((left+right)/2, bottom+41, axisName(x), 'middle', 'q-axis-title') +
      shade + rendered.map(r => r.fill).join('') + vx.markup + vy.markup + labels.join('') + stems + rendered.map(r => r.ink).join('') + annotated + focus) + stemKey;
  }) + (events.length ? `<p class="q-note">${events.map(o => `${textValue(o.name)} · ${textValue(formatValue(o.x,x.unit))}`).join(' / ')}</p>` : '') + (series.length > 1 ? seriesKey(hues, series.map(s => s.title)) : '') + (scatter ? '' : note(area ? areaGuide : straightGuide));
}
