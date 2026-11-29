export { mount } from '../../lib/inspect.mjs';
import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { align, altOf, bindOne, result, rowIndex, rowLabel, sameAxis } from '../../lib/quantity/data.mjs';
import { comparison, barStyles } from '../../lib/quantity/bars.mjs';

export const id = 'threshold-bars';
export const schema = object({ dataset: identifier, cutoff: object({ dataset: identifier, row: rowIndex }) });
export const fallback = ({ dataset }) => ({ dataset });
export function compile({ dataset, cutoff }, ctx) {
  const d = bindOne(dataset, ctx);
  const spec = align([d], { kind: 'category', at: '/fields/dataset' });
  const thresholds = ctx.dataset(cutoff.dataset, '/fields/cutoff/dataset');
  requireAt(sameAxis(thresholds.y, spec.y), '/fields/cutoff/dataset', 'Choose a cutoff for the same measure and unit.', { code: 'dataset-mismatch' });
  const entry = thresholds.rows[cutoff.row];
  requireAt(entry, '/fields/cutoff/row', 'Select an existing cutoff row.');
  const [measure, raw] = altOf(spec), limit = entry.y;
  const cutoffLabel = rowLabel(thresholds, entry);
  return result({ ...spec, cutoff: limit, cutoffLabel }, [measure,
    paragraph(`Cutoff: ${formatValue(limit, spec.y.unit)} (${thresholds.title} · ${cutoffLabel}).`),
    table([...raw.headers, 'Relative to cutoff'], raw.rows.map((r, i) => [...r, spec.rows[i].values[0] < limit ? 'Below' : spec.rows[i].values[0] > limit ? 'Above' : 'At cutoff']))]);
}
export const render = (spec, ctx) => comparison(spec, ctx);
export const styles = barStyles(id);

function example(level, options, standards) {
  const e = dataExample(id, level, { ...options, fields: { dataset: options.series[0][0], cutoff: { dataset: 'rules', row: 0 } } });
  const { brief } = e;
  brief.claims.push({ ...brief.claims[0], id: 'rules', text: 'Approved cutoffs by policy stage' });
  brief.datasets.push({ id: 'rules', claim: 'rules', kind: 'numeric', x: { label: 'Policy stage', unit: '1' }, y: brief.datasets[0].y,
    rows: standards.map((y, i) => ({ x: i + 1, y })) });
  e.writerPrompt += ` The approved cutoffs for stages 1 and 2 are ${standards.join(' and ')} ${options.unit}. Use stage 1.`;
  return e;
}
export const examples = [
  example('introductory', { caption: 'Which trays met the savings goal?', prompt: 'Show which classes brought at least the target weight to a recycling drive.',
    category: 'Class', labels: ['Oak', 'Pine', 'Elm', 'Ash'], unit: 'kg', measure: 'Paper collected', series: [['paper', 'Weighed totals', [9, 12, 15, 11.5]]] }, [12, 16]),
  example('advanced', { caption: 'Sites above a dissolved-oxygen benchmark', prompt: 'Compare monitoring sites to the teaching dataset’s stage-one benchmark; keep an exact equality distinguishable.',
    category: 'Station', labels: ['Inlet', 'North', 'Bend', 'Outlet', 'Weir', 'Marsh', 'Creek', 'Lock', 'Mill', 'Shoal'], unit: 'mg/L', measure: 'Dissolved oxygen', series: [['sites', 'Morning readings', [7.8, 5.5, 6.2, 4.9, 8.45, 5.2, 5.43, 6.05, 7.81, 6.45]]] }, [5.5, 6.5]),
];
