import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { common, observation, scoped, svg, text } from '../../lib/structure/presentation.mjs';

import { labelFace, titleFace } from '../../lib/process/figure-type.mjs';

export const id = 'cell-grid';
export const schema = object({
  matrix: { ...identifier, description: 'Dimensionless checked matrix of 0/1 states, with named rows and columns.' },
  dataset: { ...identifier, description: 'Numeric dataset: x is the one-based row number (unit 1), y is its binary row mask as a nonnegative integer (unit 1). The leftmost column is the most significant bit.' },
  columns: { ...identifier, description: 'Checked claim containing only the number of columns, 1 to 16.' },
  states: { ...list(identifier, 2, 2), description: 'Checked labels for bit 0 and bit 1, in that order.' },
  mode: { type: 'string', enum: ['patch', 'dot'] },
}, ['states', 'mode']);
const describeRow = bits => [...bits].flatMap((bit, i) => bit === '1' ? [i + 1] : []).join(', ') || 'None';
export function compile(fields, ctx) { return compileGrid(fields, ctx); }
export function compileGrid({ matrix, dataset, columns, states, mode }, ctx, at = '/fields') {
  requireAt(matrix ? !dataset && !columns : dataset && columns, at, 'Choose a matrix, or a dataset of row masks and a column count.', { code: 'evidence-source' });
  const labels = states.map((claim, i) => ctx.claim(claim, `${at}/states/${i}`));
  requireAt(labels[0] !== labels[1], `${at}/states/1`, 'Use distinct labels for the two states.', { code: 'grid-states' });
  if (matrix) {
    const { title, unit, rowLabels, columnLabels, values } = ctx.matrix(matrix, `${at}/matrix`);
    requireAt(unit === '1' && values.every(row => row.every(v => v === 0 || v === 1)), `${at}/matrix`,
      'Use a dimensionless matrix of 0/1 states.', { code: 'grid-states' });
    const rows = values.map((row, i) => ({ row: i + 1, label: rowLabels[i], bits: row.join('') }));
    const alt = [paragraph(`${title}: ${rows.length} rows × ${columnLabels.length} columns. Rows run top to bottom; columns run left to right. 0: ${labels[0]}; 1: ${labels[1]}.`),
      table(['Row', ...columnLabels], values.map((row, i) => [rowLabels[i], ...row.map(v => `${v}: ${labels[v]}`)]))];
    return { spec: { title, columns: columnLabels.length, columnLabels, mode, labels, rows }, alt, diagnostics: [] };
  }
  const data = ctx.dataset(dataset, `${at}/dataset`);
  const width = ctx.claim(columns, `${at}/columns`);
  requireAt(/^(?:[1-9]|1[0-6])$/.test(width), `${at}/columns`, 'Bind a column-count claim containing one integer from 1 to 16.', { code: 'grid-width' });
  const n = Number(width);
  requireAt(data.kind === 'numeric' && data.x.unit === '1' && data.y.unit === '1' && data.rows.every((r, i) => r.x === i + 1),
    `${at}/dataset`, 'Use dimensionless row numbers starting at 1 without gaps and dimensionless row masks.', { code: 'grid-rows' });
  requireAt(data.rows.every(({ y }) => Number.isInteger(y) && y >= 0 && y < 2 ** n), `${at}/dataset`,
    'Each row mask must be a nonnegative integer that fits the checked column count.', { code: 'grid-mask' });
  const rows = data.rows.map(({ x, y }) => ({ row: x, mask: y, bits: y.toString(2).padStart(n, '0') }));
  const alt = [paragraph(`${data.title}: ${rows.length} rows × ${n} columns. Rows run top to bottom; columns run left to right. 0: ${labels[0]}; 1: ${labels[1]}.`),
    table([axisName(data.x), 'States left to right', `Columns: ${labels[1]}`, axisName(data.y)],
      rows.map(({ row, bits, mask }) => [String(row), bits, describeRow(bits), String(mask)]))];
  return { spec: { title: data.title, columns: n, mode, labels, rows }, alt, diagnostics: [] };
}

function cell(mode, active, x, y, size) {
  const c = size / 2;
  if (mode === 'dot') return `<circle class="st-cell${active ? ' st-on' : ''}" cx="${x + c}" cy="${y + c}" r="${active ? c * .53 : c * .36}"/>`;
  return `<rect class="st-cell${active ? ' st-on' : ''}" x="${x + 1}" y="${y + 1}" width="${size - 2}" height="${size - 2}" rx="2"/>
    ${active ? `<path class="st-slash" d="M ${x + .27 * size} ${y + .73 * size} L ${x + .73 * size} ${y + .27 * size}"/>` : ''}`;
}
export function render({ title, columns, columnLabels, mode, labels, rows }) {
  const step = columns > 20 ? 6 : 23, top = 28, left = 28;
  const width = left + columns * step + 7, height = top + rows.length * step + 7;
  const intervals = length => Array.from({ length }, (_, i) => i + 1).filter(i => length <= 8 || i === 1 || i % 4 === 0 || (i === length && i % 4 !== 1));
  const tick = (x, y, value) => `<text class="st-coordinate" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
  const field = rows.map(({ bits, row }, i) => `<g><title>${escape(`Row ${row} · ${labels[1]}: ${describeRow(bits)}`)}</title>${[...bits].map((b, j) =>
    cell(mode, b === '1', left + j * step, top + i * step, step)).join('')}</g>`).join('');
  const drawing = svg(width, height, `<rect class="st-bed" x="${left - 4}" y="${top - 4}" width="${columns * step + 8}" height="${rows.length * step + 8}" rx="5"/>
    ${intervals(columns).map(n => tick(left + (n - .5) * step, 13, n)).join('')}${intervals(rows.length).map(n => tick(13, top + (n - .5) * step, n)).join('')}${field}`);
  const key = labels.map((label, i) => `<li>${svg(18, 18, cell(mode, i === 1, 0, 0, 18))}${text(label)}</li>`).join('');
  const details = rows.map(({ bits, row, label, mask }) => observation(label && label !== String(row) ? `Row ${row}: ${label}` : `Row ${row}`,
    `${labels[1]}: ${describeRow(bits)} · States: ${bits}${mask === undefined ? '' : ` · Mask: ${mask}`}`)).join('');
  const columnKey = columnLabels ? `<details><summary>Column labels</summary><ol>${columnLabels.map(label => `<li>${text(label)}</li>`).join('')}</ol></details>` : '';
  return `<div class="st-grid-layout"><div class="st-grid-drawing">${drawing}</div><div class="st-grid-key">
    <div class="st-grid-title">${text(title)}</div><div class="st-grid-size">${rows.length} rows × ${columns} columns</div><ul aria-label="Cell states">${key}</ul>
    ${columnKey}<details><summary>Row readout</summary><div class="st-row-readout" role="group" aria-label="Grid rows">${details}</div></details></div></div>`;
}
export const fallback = ({ matrix, dataset }) => matrix ? { matrix } : { datasets: [dataset] };
export const styles = common(id) + scoped(id, `
$ .st-grid-layout { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 12px 18px; align-items: start; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; padding: 12px; }
$ .st-grid-drawing { max-inline-size: 440px; inline-size: 100%; margin-inline: auto; }
$ .st-coordinate { fill: currentColor; font: ${labelFace(13)}; }
$ .st-bed { fill: var(--va-paper-2); stroke: var(--va-rule); stroke-width: 1; }
$ .st-cell { fill: var(--va-paper); stroke: var(--va-rule); stroke-width: 1.15; }
$ .st-on { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.55; }
$ circle.st-on { fill: var(--va-hue-mark); }
$ .st-slash { fill: none; stroke: var(--va-hue-ink); stroke-width: 1.5; stroke-linecap: round; }
$ .st-grid-key { background: var(--va-paper); border-inline-start: 3px solid var(--va-hue-mark); padding: 10px; }
$ .st-grid-title { font: ${titleFace()}; }
$ .st-grid-size { font: ${labelFace()}; color: var(--va-hue-ink); }
$ .st-grid-key details { font-size: 14px; }
$ .st-grid-key ul { display: flex; flex-wrap: wrap; gap: .35rem .85rem; list-style: none; padding: 0; margin: .5rem 0; }
$ .st-grid-key li { display: inline-flex; align-items: center; gap: .3rem; }
$ .st-grid-key li svg { flex: none; inline-size: 1.1rem; }
$ .st-row-readout { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr)); gap: .2rem; padding: .35rem .2rem; }
@media (forced-colors: active) {
  $ :is(.st-bed, .st-cell, .st-slash) { stroke: currentColor; }
  $ circle.st-on { fill: currentColor; }
}
`);

function gridExample(level, { caption, prompt, title, mode, patterns, states }) {
  const masks = patterns.map(line => parseInt(line, 2));
  const example = specimen(id, level, { caption, prompt, need: 'other',
    passage: `${title} has ${patterns.length} rows and ${patterns[0].length} columns. 0 denotes ${states[0]}; 1 denotes ${states[1]}. The leftmost bit is most significant. From top to bottom, the source rows are ${patterns.map((line, i) => `${line} (mask ${masks[i]})`).join(', ')}.`,
    claims: { 'grid-title': title, 'column-count': String(patterns[0].length), 'state-zero': states[0], 'state-one': states[1] },
    datasets: [{ id: 'row-masks', claim: 'grid-title', kind: 'numeric', x: { label: 'Row', unit: '1' }, y: { label: 'Row mask', unit: '1' }, rows: masks.map((y, i) => ({ x: i + 1, y })) }],
    fields: { dataset: 'row-masks', columns: 'column-count', states: ['state-zero', 'state-one'], mode },
    keep: { claims: ['grid-title', 'column-count', 'state-zero', 'state-one'] },
  });
  if (mode === 'patch') return example;
  const addAxis = (axis, length) => Array.from({ length }, (_, i) => {
    const id = `${axis}-${i + 1}`;
    example.brief.claims.push({ ...example.brief.claims[0], id, text: String(i + 1) });
    return id;
  });
  delete example.brief.datasets;
  example.brief.task.keep.claims = ['grid-title', 'state-zero', 'state-one'];
  example.evidence = { matrices: [{ id: 'bitmap', claim: 'grid-title', unit: '1', rowLabels: addAxis('row', patterns.length),
    columnLabels: addAxis('column', patterns[0].length), values: patterns.map(row => [...row].map(Number)) }] };
  example.proposal.fields = { matrix: 'bitmap', states: ['state-zero', 'state-one'], mode };
  return example;
}
export const examples = [
  gridExample('introductory', { caption: 'Marking patches in a printed motif', prompt: 'Primary art: show which square patches a printmaker inks to make the zigzag. Make the patch edges visible, not just the inked shape.',
    title: 'Block-print motif', mode: 'patch', states: ['Blank', 'Inked'], patterns: ['110000', '011000', '001100', '000110'] }),
  gridExample('advanced', { caption: 'One glyph on a 12 × 12 dot matrix', prompt: 'Computer graphics lab: identify the lit dots that make up the ampersand. Keep all rows and columns, including unlit borders, so a student can check every cell of the bitmap.',
    title: 'Ampersand bitmap', mode: 'dot', states: ['Unlit', 'Lit'], patterns: ['000000000000', '000111000000', '001000100000', '001000100000', '000101000000', '000110000000', '001011000100', '010001101000', '010000110000', '001111011000', '000000000000', '000000000000'] }),
];
