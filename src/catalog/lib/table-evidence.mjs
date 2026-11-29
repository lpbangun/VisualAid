import { paragraph, requireAt, table } from '../contracts.mjs';
import { formatValue } from '../drawing.mjs';

export function exactSource(fields, keys) {
  requireAt(keys.filter(key => fields[key] !== undefined).length === 1, '/fields',
    `Choose exactly one evidence source: ${keys.join(', ')}.`, { code: 'evidence-source' });
}

export function textTableAlt(ctx, id) {
  const { title, headers, rows } = ctx.textTable(id, '/fields/textTable');
  return [paragraph(title), table(headers, rows)];
}

export function matrixAltBlocks(matrix, transpose = false, rowAxis = 'Row') {
  const { title, rowLabels, columnLabels, values, unit } = matrix;
  const cell = (i, j) => formatValue(values[i][j], unit);
  return [paragraph(unit === '1' ? title : `${title} (${unit})`), transpose ?
    table([rowAxis, ...rowLabels], columnLabels.map((label, j) => [label, ...rowLabels.map((_, i) => cell(i, j))])) :
    table([rowAxis, ...columnLabels], rowLabels.map((label, i) => [label, ...columnLabels.map((_, j) => cell(i, j))]))];
}

// Fixture-only helper; the writer's fields still contain only the table ID.
export function withTextTable(example, title, headers, rows, code = {}) {
  const add = (id, text) => {
    example.brief.claims.push({ ...example.brief.claims[0], id, text });
    return id;
  };
  example.evidence = { ...example.evidence, ...(Object.keys(code).length && { code }),
    textTables: [{ id: 'exact-rows', claim: add('table-title', title), headers: headers.map((h, j) => add(`table-header-${j}`, h)),
      rows: rows.map((row, i) => row.map((value, j) => typeof value === 'string' ? add(`table-row-${i}-${j}`, value) : value.claim)) }] };
  example.proposal.fields.textTable = 'exact-rows';
  return example;
}
