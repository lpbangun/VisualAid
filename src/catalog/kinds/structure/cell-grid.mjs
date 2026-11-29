import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { badge, common, observation, scoped, svg, text } from '../../lib/structure/presentation.mjs';

export const id = 'cell-grid';
export const schema = object({
  dataset: { ...identifier, description: 'Numeric dataset: x is the one-based row number (unit 1), y is its binary row mask as a nonnegative integer (unit 1). The leftmost column is the most significant bit.' },
  columns: { ...identifier, description: 'Checked claim containing only the number of columns, 1 to 16.' },
  states: { ...list(identifier, 2, 2), description: 'Checked labels for bit 0 and bit 1, in that order.' },
  mode: { type: 'string', enum: ['patch', 'dot'] },
});
const describeRow = bits => [...bits].flatMap((bit, i) => bit === '1' ? [i + 1] : []).join(', ') || 'None';
export function compile({ dataset, columns, states, mode }, ctx) {
  return compileGrid({ dataset, columns, states, mode }, ctx);
}
export function compileGrid({ dataset, columns, states, mode }, ctx, at = '/fields') {
  const data = ctx.dataset(dataset, `${at}/dataset`);
  const width = ctx.claim(columns, `${at}/columns`);
  const labels = states.map((claim, i) => ctx.claim(claim, `${at}/states/${i}`));
  requireAt(/^(?:[1-9]|1[0-6])$/.test(width), `${at}/columns`, 'Bind a column-count claim containing one integer from 1 to 16.', { code: 'grid-width' });
  requireAt(labels[0] !== labels[1], `${at}/states/1`, 'Use distinct labels for the two states.', { code: 'grid-states' });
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
export function render({ title, columns, mode, labels, rows }) {
  const step = columns > 10 ? 17 : 26, top = 28, left = 28;
  const width = left + columns * step + 7, height = top + rows.length * step + 7;
  const intervals = length => Array.from({ length }, (_, i) => i + 1).filter(i => length <= 8 || i === 1 || i % 4 === 0 || (i === length && i % 4 !== 1));
  const tick = (x, y, value) => `<text class="st-coordinate" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
  const field = rows.map(({ bits, row }, i) => `<g><title>${escape(`Row ${row} · ${labels[1]}: ${describeRow(bits)}`)}</title>${[...bits].map((b, j) =>
    cell(mode, b === '1', left + j * step, top + i * step, step)).join('')}</g>`).join('');
  const drawing = svg(width, height, `<rect class="st-bed" x="${left - 4}" y="${top - 4}" width="${columns * step + 8}" height="${rows.length * step + 8}" rx="5"/>
    ${intervals(columns).map(n => tick(left + (n - .5) * step, 13, n)).join('')}${intervals(rows.length).map(n => tick(13, top + (n - .5) * step, n)).join('')}${field}`);
  const key = labels.map((label, i) => `<li>${svg(18, 18, cell(mode, i === 1, 0, 0, 18))}${text(label)}</li>`).join('');
  const details = rows.map(({ bits, row, mask }) => observation(`Row ${row}`, `${labels[1]}: ${describeRow(bits)} · States: ${bits} · Mask: ${mask}`)).join('');
  return `<div class="st-grid-layout"><div class="st-grid-drawing">${drawing}</div><div class="st-grid-key">
    <div class="st-grid-title">${text(title)}</div><div class="st-grid-size">${rows.length} rows × ${columns} columns</div><ul aria-label="Cell states">${key}</ul>
    <details><summary>Row readout</summary><div class="st-row-readout" role="group" aria-label="Grid rows">${details}</div></details></div></div>`;
}
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = common(id) + scoped(id, `
$ .st-grid-layout { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: .7rem 1rem; align-items: center; }
$ .st-grid-drawing { max-inline-size: 19rem; inline-size: 100%; margin-inline: auto; }
$ .st-coordinate { fill: currentColor; font: 650 12px system-ui, sans-serif; }
$ .st-bed { fill: var(--va-paper-2); stroke: var(--va-rule); stroke-width: 1; }
$ .st-cell { fill: var(--va-paper); stroke: var(--va-rule); stroke-width: 1.15; }
$ .st-on { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.55; }
$ circle.st-on { fill: var(--va-hue-mark); }
$ .st-slash { fill: none; stroke: var(--va-hue-ink); stroke-width: 1.5; stroke-linecap: round; }
$ .st-grid-title { font-weight: 700; }
$ .st-grid-size, $ .st-grid-key details { font-size: .88rem; }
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
  return specimen(id, level, { caption, prompt, need: 'other',
    passage: `${title} has ${patterns.length} rows and ${patterns[0].length} columns. 0 denotes ${states[0]}; 1 denotes ${states[1]}. The leftmost bit is most significant. From top to bottom, the source rows are ${patterns.map((line, i) => `${line} (mask ${masks[i]})`).join(', ')}.`,
    claims: { 'grid-title': title, 'column-count': String(patterns[0].length), 'state-zero': states[0], 'state-one': states[1] },
    datasets: [{ id: 'row-masks', claim: 'grid-title', kind: 'numeric', x: { label: 'Row', unit: '1' }, y: { label: 'Row mask', unit: '1' }, rows: masks.map((y, i) => ({ x: i + 1, y })) }],
    fields: { dataset: 'row-masks', columns: 'column-count', states: ['state-zero', 'state-one'], mode },
    keep: { claims: ['grid-title', 'column-count', 'state-zero', 'state-one'] },
  });
}
export const examples = [
  gridExample('introductory', { caption: 'Marking patches in a printed motif', prompt: 'Primary art: show which square patches a printmaker inks to make the zigzag. Make the patch edges visible, not just the inked shape.',
    title: 'Block-print motif', mode: 'patch', states: ['Blank', 'Inked'], patterns: ['110000', '011000', '001100', '000110'] }),
  gridExample('advanced', { caption: 'One glyph on a 12 × 12 dot matrix', prompt: 'Computer graphics lab: identify the lit dots that make up the ampersand. Keep all rows and columns, including unlit borders, so a student can check the packed row masks.',
    title: 'Ampersand bitmap', mode: 'dot', states: ['Unlit', 'Lit'], patterns: ['000000000000', '000111000000', '001000100000', '001000100000', '000101000000', '000110000000', '001011000100', '010001101000', '010000110000', '001111011000', '000000000000', '000000000000'] }),
];
