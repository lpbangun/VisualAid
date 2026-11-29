import { paragraph, requireAt, table } from '../contracts.mjs';
import { axisName, escape, formatValue, linearScale, marker, seriesHues, zeroDomain } from '../drawing.mjs';
import { renderBlock } from '../frame.mjs';

export function bindQuantity(ids, ctx, categorical = false, at = '/fields/datasets') {
  const datasets = ids.map((id, i) => ctx.dataset(id, ids.length === 1 ? at : `${at}/${i}`));
  const first = datasets[0];
  const rowKey = d => r => d.kind === 'category' ? r.entity : r.x;
  const keys = first.rows.map(rowKey(first));
  requireAt(!categorical || first.kind === 'category', at, 'Choose a categorical dataset for this visual.', { code: 'encoding-mismatch' });
  requireAt(datasets.every(d => d.kind === first.kind && d.y.unit === first.y.unit && d.y.label === first.y.label && d.x.label === first.x.label && d.x.unit === first.x.unit &&
    d.rows.length === keys.length && d.rows.every(r => keys.includes(rowKey(d)(r)))), at, 'Choose datasets with the same axes, measure, units and row keys.', { code: 'dataset-mismatch' });
  requireAt(new Set(datasets.map(d => d.title)).size === datasets.length, at, 'Give each series a distinct source-bound name.', { code: 'dataset-mismatch' });
  const x = first.x, y = first.y;
  const rows = first.rows.map((r, i) => ({ label: first.kind === 'category' ? r.object.label : formatValue(r.x, x.unit),
    values: datasets.map(d => d.rows.find(row => rowKey(d)(row) === keys[i]).y) }));
  const spec = { x, y, series: datasets.map(d => d.title), rows };
  const dataTable = table([axisName(x), ...spec.series], rows.map(r => [r.label, ...r.values.map(v => formatValue(v, y.unit))]));
  const alt = [paragraph(axisName(y)), dataTable];
  return { spec, alt, diagnostics: [] };
}

export function renderTable({ alt }) { return alt.map(renderBlock).join(''); }
export function plot(spec, { hue }, form = 'bars') {
  const [min, max] = zeroDomain(spec.rows.flatMap(r => r.values));
  const scale = linearScale([min, max], [0, 100]);
  const pct = value => `${scale(value)}%`;
  const z = scale(0);
  const hues = seriesHues(hue.id, spec.series.length);
  return `<div class="va-plot" role="group" aria-label="${escape(`${axisName(spec.y)} by ${axisName(spec.x)}`)}">${spec.rows.map(row => `
    <div class="va-plot-group" role="group" aria-label="${escape(row.label)}">
      <div class="va-plot-label"><bdi>${escape(row.label)}</bdi></div>${row.values.map((value, i) => {
        const left = Math.min(z, scale(value)), width = Math.abs(z - scale(value));
        const e = escape(formatValue(value, spec.y.unit));
        const series = escape(spec.series[i]);
        const mark = form === 'dots' ? `<span class="va-dot" style="left:${pct(value)}">${marker(hues[i])}</span>` :
          `<span class="${value === 0 ? 'va-zero-value' : 'va-bar'}" style="left:${left}%;width:${width}%"></span>`;
        return `<div class="va-observation" role="group" tabindex="0" title="${escape(row.label)} · ${series}: ${e}" aria-label="${escape(row.label)} · ${series}: ${e}" data-va-hue="${hues[i].id}">
          <span class="va-observation-label" aria-hidden="true">${marker(hues[i])} <bdi>${series}</bdi> <bdi class="va-exact">${e}</bdi></span>
          <span class="va-track" aria-hidden="true"><span class="va-zero" style="left:${z}%"></span>${mark}</span>
        </div>`;
      }).join('')}
    </div>`).join('')}
    <div class="va-track-axis" aria-hidden="true"><span>${escape(formatValue(min))}</span><span>${escape(formatValue(max))}</span></div>
    <div class="va-axis-label"><bdi>${escape(axisName(spec.y))}</bdi></div>
  </div>`;
}

export function comparison(spec, ctx, toggle = false) {
  return `${toggle ? '<div class="va-toggle-controls" data-va-toggle-controls hidden><button type="button" aria-pressed="false">Dot view</button></div>' : ''}
    <div class="va-comparison"${toggle ? ' data-va-toggle-panels' : ''}>
      <section><h3>Bars</h3>${plot(spec, ctx)}</section><section><h3>Dots</h3>${plot(spec, ctx, 'dots')}</section>
    </div>`;
}
