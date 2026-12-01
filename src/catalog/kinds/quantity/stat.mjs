import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindOne, result, round, rowIndex, rowLabel, signed } from '../../lib/quantity/data.mjs';
import { chartStyles, e } from '../../lib/quantity/chart.mjs';

export const id = 'stat';
export const schema = object({ dataset: identifier, headline: rowIndex, comparison: rowIndex });
const deltaUnit = unit => unit === '%' ? 'pp' : unit;
export function compile({ dataset, headline, comparison }, ctx) {
  const d = bindOne(dataset, ctx);
  requireAt(d.rows[headline], '/fields/headline', 'Choose an existing headline row.');
  requireAt(d.rows[comparison] && comparison !== headline, '/fields/comparison', 'Choose an existing row distinct from the headline.');
  const a = d.rows[headline], b = d.rows[comparison];
  const spec = { title: d.title, measure: axisName(d.y), current: { label: rowLabel(d, a), value: a.y }, baseline: { label: rowLabel(d, b), value: b.y },
    unit: d.y.unit, delta: round(a.y - b.y), ...(d.kind === 'numeric' && { basis: axisName(d.x) }) };
  return result(spec, [paragraph(`${spec.title} · ${spec.measure}`), table(['Role', axisName(d.x), spec.measure],
    [['Headline', spec.current.label, formatValue(a.y, d.y.unit)], ['Comparison', spec.baseline.label, formatValue(b.y, d.y.unit)]]),
    paragraph(`Headline minus comparison: ${signed(spec.delta, deltaUnit(spec.unit))}${spec.unit === '%' ? ' (percentage points)' : ''}.`)]);
}
import { operandEdge, relationNotes, relationPart } from '../../lib/relation-drawing.mjs';
import { inspectPart } from '../../lib/inspect.mjs';
export { mount } from '../../lib/inspect.mjs';

export function render({ title, measure, current, baseline, unit, delta, basis, relationMarks }) {
  const suffix = ` (${unit})`;
  const label = unit && unit !== '1' && measure.endsWith(suffix) ? measure.slice(0, -suffix.length) : measure;
  const proof=relationMarks?.filter(r=>r.type==='derivation') ?? [];
  const relations=proof.map(r=>`<div class="va-rel-proof">${[r.a,r.b].map(p=>`<span ${inspectPart({name:p.name,hue:'blue',rows:[['Value',p.value,unit]],readoutOnly:true})}${operandEdge([r])}>${e(p.name)} <strong>${e(formatValue(p.value,unit))}</strong></span>`).join('')}${relationPart(r)}</div>`).join('')+relationNotes(relationMarks?.filter(r=>r.type!=='derivation'));
  return `<div class="q-stat"${relations?' data-va-inspection data-va-direct':''}><header>${e(title)} · ${e(label)}</header><div class="q-headline"><strong>${e(formatValue(current.value,unit))}</strong><bdi>${e(basis ? `${basis}: ${current.label}` : current.label)}</bdi></div>${proof.length?'':`<div class="q-comparison"><strong>${delta > 0 ? '↑' : delta < 0 ? '↓' : '—'} ${e(signed(delta,deltaUnit(unit)).replace(/^-/,'−'))}</strong> vs <bdi>${e(baseline.label)}</bdi> (${e(formatValue(baseline.value,unit))})</div>`}${relations}</div>`;
}
export const styles = chartStyles(id, `
& .q-stat { max-inline-size: 460px; margin-inline: auto; padding: 8px; }
& .q-stat header { font-size: 15px; font-weight: 650; }
& .q-headline { display: flex; flex-wrap: wrap; column-gap: .75rem; align-items: baseline; }
& .q-headline strong { color: var(--va-hue-ink); font-size: 28px; line-height: 1.13; font-variant-numeric: proportional-nums lining-nums; }
& .q-comparison { margin-block-start: .35rem; font-size: 15px; }
@media (forced-colors: active) { & .q-stat { border-color: currentColor; } }
`);
export const examples = [
  dataExample(id, 'introductory', { caption: 'The school garden grew more beans this year', prompt: 'Lead with the current harvest weight and show the increase from last year.',
    category: 'Harvest', labels: ['Last year', 'This year'], unit: 'kg', measure: 'Bean harvest', series: [['beans', 'School garden', [12, 18]]], fields: { dataset: 'beans', headline: 1, comparison: 0 } }),
  dataExample(id, 'advanced', { caption: 'Vacancy stayed below its pre-renovation benchmark', prompt: 'Use the latest quarter against the pre-renovation baseline. Show the difference in percentage points.',
    category: 'Quarter', labels: ['2022 Q4', '2023 Q4', '2024 Q4', '2025 Q4'], unit: '%', measure: 'Vacancy rate', series: [['leasing', 'Housing cooperative', [7.25, 9.1, 6, 4.625]]],
    fields: { dataset: 'leasing', headline: 3, comparison: 0 } }),
];
