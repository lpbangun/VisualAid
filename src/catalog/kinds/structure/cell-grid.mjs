import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { common, scoped, svg, text } from '../../lib/structure/presentation.mjs';
import { diagram, part, stylesFor, svgPlot } from '../../lib/process/inspection.mjs';
export { mount } from '../../lib/process/inspection.mjs';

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
import { namedRelation, relationChip, relationLeader, relationPath, selectedOperands } from '../../lib/relation-drawing.mjs';

export function render({ title, columns, columnLabels, mode, labels, rows, relationMarks }) {
  const marked=relationMarks?.length, step=24, left=marked?61:25;
  const width=left+columns*step+4, drawingWidth=marked?Math.max(width,285):width;
  let top=22;
  const layouts=(relationMarks??[]).map(r=>{
    const label=namedRelation(r);
    const y=top-19, box=relationChip(r,label,0,y,drawingWidth-4);
    top+=box.height+7;
    return {r,label,y,box};
  });
  const height=top+rows.length*step+4;
  const intervals = length => Array.from({ length }, (_, i) => i + 1).filter(i => length <= 12 || i % Math.ceil(length/12) === 1);
  const tick = (x, y, value) => `<text class="st-coordinate" data-va-axis-label x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
  const field = rows.map(({ bits, row, label }, i) => [...bits].map((b, j) => {
    const x = left + j * step, y = top + i * step;
    const name = `Row ${label ?? row}, column ${columnLabels?.[j] ?? j + 1}`;
    return part(cell(mode, b === '1', x, y, step), `cell-${i}-${j}`, name,
      [['State', labels[Number(b)]]], { x:x+step/2, y:y+step/2, hit:[x,y,x+step,y+step], order:i*columns+j, series:i, cell:[j,i], readoutOnly:true });
  }).join('')).join('');
  const brackets=layouts.map(({r,label,y,box})=>{
    const positions=selectedOperands(r).map(p=>p.row-1);
    const first=Math.min(...positions), last=Math.max(...positions);
    const a=top+(first+.5)*step, b=top+(last+.5)*step, edge=left-13;
    const cap=i=>left+(mode==='dot'?step/2*(1-(rows[i].bits[0]==='1'?.53:.36)):1);
    const ps=a===b?[[edge,a],[cap(first),a]]:[[cap(first),a],[edge,a],[edge,b],[cap(last),b]];
    const lead=relationLeader([edge,(a+b)/2],[28,y+box.height]);
    return relationPath(r,ps)+relationChip(r,label,box.width/2+2,y,drawingWidth-4,lead).html;
  }).join('');
  const drawing = svg(drawingWidth,height, `<rect class="st-bed" x="${left - 2}" y="${top - 2}" width="${columns * step + 4}" height="${rows.length * step + 4}" rx="4"/>
    ${intervals(columns).map(n => tick(left + (n - .5) * step, top-11, n)).join('')}${intervals(rows.length).map(n => tick(11, top + (n - .5) * step, n)).join('')}${field}${brackets}`).replace('<svg ', `<svg ${svgPlot} data-va-proximity `);
  const key = labels.map((label, i) => `<li>${svg(18, 18, cell(mode, i === 1, 0, 0, 18))}${text(label)}</li>`).join('');
  const axisKey = (labels, name) => labels?.some((label,i) => label != null && label !== String(i+1)) ? `<p data-va-axis-label><strong>${name}:</strong> ${labels.map((label,i) => `${i+1} ${text(label ?? i+1)}`).join(' · ')}</p>` : '';
  return diagram(`<div class="st-grid-key"><ul aria-label="Cell states" data-va-axis-label>${key}</ul>${axisKey(rows.map(r=>r.label),'Rows')}${axisKey(columnLabels,'Columns')}</div>
    <div class="st-grid-drawing" style="max-inline-size:${marked?drawingWidth*1.12:Math.max(256, Math.min(width * 1.85,560))}px">${drawing}</div>`, title, 'st-grid-layout');
}
export const fallback = ({ matrix, dataset }) => matrix ? { matrix } : { datasets: [dataset] };
export const styles = stylesFor(id) + common(id) + scoped(id, `
$ .st-grid-layout { max-inline-size: 40rem; }
$ .st-grid-drawing { inline-size: 100%; margin-inline: auto; }
$ .st-coordinate { fill: var(--va-ink-3); font: 550 15px var(--va-sans); }
$ .st-bed { fill: var(--va-paper-3); }
$ .st-cell { fill: var(--va-paper); stroke: var(--va-rule); stroke-width: 1.2; }
$ .st-on { fill: var(--va-blue-mark); stroke: var(--va-blue-ink); stroke-width: 1.2; }
$ circle.st-on { fill: var(--va-blue-mark); }
$ .st-slash { fill: none; stroke: var(--va-paper); stroke-width: 1.5; stroke-linecap: round; pointer-events:none; }
$ .st-grid-key ul { display: flex; flex-wrap: wrap; justify-content:center; gap: 8px 18px; list-style: none; padding: 0; margin: 2px 0 10px; }
$ .st-grid-key li { display: inline-flex; align-items: center; gap: 6px; }
$ .st-grid-key li svg { flex: none; inline-size: 19px; }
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
