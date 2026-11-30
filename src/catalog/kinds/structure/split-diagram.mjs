import { identifier, items, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape, formatValue } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { badge, common, keyLabel, observation, scoped, svg, text } from '../../lib/structure/presentation.mjs';

export const id = 'split-diagram';
export const schema = object({ dataset: { ...identifier, description: 'Categorical dataset: each row is a named portion, with a positive size in the same unit. Row order is the order of slices.' } });
export function compile({ dataset }, ctx) {
  const data = ctx.dataset(dataset, '/fields/dataset');
  requireAt(data.kind === 'category', '/fields/dataset', 'Use a categorical dataset with one row per named portion.', { code: 'split-categories' });
  requireAt(data.rows.every(r => r.y > 0), '/fields/dataset', 'Every portion needs a strictly positive size.', { code: 'split-size' });
  // v2 values have at most six decimal places, so accumulate in exact millionths.
  const micros = data.rows.map(r => Math.round(r.y * 1e6));
  const total = micros.reduce((sum, value) => sum + value, 0);
  let start = 0;
  const portions = data.rows.map(({ object, y }, i) => {
    const next = start + micros[i];
    const portion = { label: object.label, note: object.description, value: y, start: start / total, end: next / total };
    start = next;
    return portion;
  });
  const totalText = formatValue(total / 1e6, data.y.unit);
  const alt = [paragraph(`${data.title}. Total: ${totalText}. Portions are listed in the same order as the block, left to right.`),
    table([data.x.label, axisName(data.y)], portions.map(({ label, value }, i) => [`${i + 1}. ${label}`, formatValue(value, data.y.unit)])),
    items(portions.map(({ label, note }) => `${label}: ${note}`), false)];
  return { spec: { title: data.title, unit: data.y.unit, total: totalText, portions }, alt, diagnostics: [] };
}

export function render({ title, unit, total, portions }) {
  const width = 908, base = 14, top = 42, bottom = 165, lift = 24;
  const fitsName = ({ start, end, label, value }) => (end - start) * width > Math.max(label.length * 19, formatValue(value, unit).length * 23) + 20;
  const segments = portions.map(({ start, end }, i) => {
    const x = base + start * width, u = base + end * width;
    const face = `<path class="st-slice${i % 2 ? ' st-slice-alt' : ''}" d="M ${x} ${top} H ${u} V ${bottom} H ${x} Z M ${x} ${top} l ${lift} -${lift} H ${u + lift} L ${u} ${top} Z"/>`;
    const cut = i ? `<path class="st-cut" d="M ${x + lift} ${top - lift} l -${lift} ${lift} V ${bottom}"/>` : '';
    const mid = (x + u) / 2;
    const label = fitsName(portions[i]) ? `<text class="st-slice-name" x="${mid}" y="${(top + bottom) / 2 - 16}" text-anchor="middle">${escape(portions[i].label)}</text>${keyLabel(mid, (top + bottom) / 2 + 24, formatValue(portions[i].value, unit))}` : keyLabel(mid, (top + bottom) / 2, `#${i + 1}`);
    return `${face}${cut}${u - x >= 43 ? label : ''}`;
  }).join('');
  const narrow = portions.flatMap(({ start, end }, i) => (end - start) * width < 43 ? [{ x: base + (start + end) / 2 * width, number: i + 1 }] : []);
  const detail = narrow.length === 1 ? narrow[0] : null;
  const leader = detail ? `<path class="st-cut" d="M ${detail.x} ${bottom} V 191"/>${keyLabel(Math.min(detail.x, 924), 212, `#${detail.number}`)}` : '';
  const end = base + width, drawing = svg(960, detail ? 238 : 177, `<path class="st-end" d="M ${end} ${top} l ${lift} -${lift} V ${bottom - lift} L ${end} ${bottom} Z"/>${segments}
    <path class="st-outline" d="M ${base} ${top} l ${lift} -${lift} H ${end + lift} V ${bottom - lift} L ${end} ${bottom} H ${base} Z M ${base} ${top} H ${end} l ${lift} -${lift} M ${end} ${top} V ${bottom}"/>${leader}`);
  return `<div class="st-split-sheet"><div class="st-split-title">${text(title)}<span>Total · ${text(total)}</span></div>${drawing}</div>
    ${portions.some(p => !fitsName(p)) ? '<p class="st-slice-note">A # identifies a slice in the key below, not its size.</p>' : ''}
    <ol class="st-split-key" aria-label="Slices left to right">${portions.map(({ label, note, value }, i) =>
    `<li>${observation(`${label} · ${formatValue(value, unit)}`, note, { prefix: badge(i + 1) })}</li>`).join('')}</ol>`;
}
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = common(id) + scoped(id, `
$ .st-split-sheet { padding: 9px; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; }
$ .st-svg-label { font: ${labelFace(38)}; }
$ .st-slice-name { fill: currentColor; font: ${titleFace(38)}; }
$ .st-split-title { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .15rem 1rem; margin-block-end: .35rem; font: ${titleFace()}; }
$ .st-split-title span { font: ${labelFace()}; }
$ .st-split-key .st-observation { border-block-start: 1px solid var(--va-grid); }
$ .st-split-key .st-note { font: ${readingFace(14)}; }
$ .st-slice { fill: var(--va-hue-tint); }
$ .st-slice-alt { fill: var(--va-paper-2); }
$ .st-end { fill: var(--va-paper-3); }
$ :is(.st-outline, .st-cut) { fill: none; stroke: var(--va-hue-mark); stroke-width: 1.5; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
$ .st-cut { stroke: currentColor; stroke-width: 1; }
$ .st-slice-note { font-size: .8rem; color: var(--va-ink-3); }
$ .st-split-key { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); list-style: none; padding: 0; gap: .15rem .6rem; margin: .45rem 0 0; font-size: .88rem; }
@media (forced-colors: active) { $ .st-outline { stroke: currentColor; } }
`);

export const examples = [
  dataExample(id, 'introductory', { caption: 'Three cuts from one ribbon', prompt: 'Primary mathematics: show one continuous ribbon divided by two cuts. Keep the pieces in cutting order.',
    category: 'Piece', labels: ['Bow', 'Hanging loop', 'Tag tie'], unit: 'cm', measure: 'Length', series: [['ribbon', 'Ribbon before cutting', [20, 12, 8]]], fields: { dataset: 'ribbon' } }),
  dataExample(id, 'advanced', { caption: 'The address space of a model device', prompt: 'Computer architecture lab: show this toy memory map as one contiguous block. Keep the tiny status region visible without giving it extra space.',
    category: 'Region', labels: ['Boot ROM', 'Program memory', 'Scratch RAM', 'Display buffer', 'Status registers'], unit: 'KiB', measure: 'Capacity',
    series: [['memory', 'Contiguous address space', [16, 48, 32, 31.5, 0.5]]], fields: { dataset: 'memory' } }),
];
