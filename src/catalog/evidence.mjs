import { array, byId, fields, freeze, get, readJSON, text } from '../explainer/v2/validate.mjs';
import { requireAt } from './contracts.mjs';

// The catalog can carry more than 16 rows without altering the v2 wire.
// References are checked here and source status is checked again when bound.
export function readEvidence(raw, { claims }) {
  const input = readJSON(raw ?? {}, '/evidence');
  fields(input, [], ['textTables', 'matrices', 'code'], '/evidence');
  function entries(key, check) {
    const rows = input[key] ?? [];
    const at = `/evidence/${key}`;
    array(rows, at, 16);
    const map = byId(rows, at);
    rows.forEach((row, index) => check(row, `${at}/${index}`));
    return map;
  }
  const claim = (id, at) => get(claims, id, at, 'claim');
  const claimList = (ids, at, max) => {
    array(ids, at, max, 1);
    ids.forEach((id, i) => claim(id, `${at}/${i}`));
  };
  const textTables = entries('textTables', (row, at) => {
    fields(row, ['id', 'claim', 'headers', 'rows'], [], at);
    claim(row.claim, `${at}/claim`);
    claimList(row.headers, `${at}/headers`, 8);
    array(row.rows, `${at}/rows`, 32, 1);
    row.rows.forEach((cells, i) => {
      const p = `${at}/rows/${i}`;
      claimList(cells, p, 8);
      requireAt(cells.length === row.headers.length, p, 'Each row needs one claim per header.');
    });
  });
  const matrices = entries('matrices', (row, at) => {
    fields(row, ['id', 'claim', 'rowLabels', 'columnLabels', 'unit', 'values'], [], at);
    claim(row.claim, `${at}/claim`);
    for (const key of ['rowLabels', 'columnLabels']) {
      claimList(row[key], `${at}/${key}`, 64);
      requireAt(new Set(row[key].map(id => claims.get(id).text)).size === row[key].length, `${at}/${key}`, 'Use distinct labels.');
    }
    text(row.unit, `${at}/unit`, 16);
    requireAt(row.rowLabels.length * row.columnLabels.length <= 1024, at, 'Use at most 1024 matrix cells.');
    array(row.values, `${at}/values`, row.rowLabels.length, row.rowLabels.length);
    row.values.forEach((cells, i) => {
      const p = `${at}/values/${i}`;
      array(cells, p, row.columnLabels.length, row.columnLabels.length);
      cells.forEach((n, j) => requireAt(Number.isFinite(n) && Math.abs(n) <= 1e6 && Math.round(n * 1e6) / 1e6 === n,
        `${p}/${j}`, 'Use a finite value up to one million, precise to six decimals.'));
    });
  });
  const code = new Map();
  if (Object.hasOwn(input, 'code')) {
    const { code: literals } = input;
    fields(literals, [], Object.keys(literals ?? {}), '/evidence/code');
    requireAt(Object.keys(literals).length <= 64, '/evidence/code', 'Use up to 64 literal code lines.');
    for (const [id, literal] of Object.entries(literals)) {
      const at = `/evidence/code/${id}`;
      claim(id, at);
      requireAt(typeof literal === 'string' && literal.trim() && literal.length <= 600 && !/[\u0000-\u0008\u000a-\u001f\u007f-\u009f\u2028\u2029]/u.test(literal), at,
        'Supply one nonblank literal line up to 600 characters (tabs and indentation are allowed).');
      code.set(id, literal);
    }
  }
  freeze(input);
  return { textTables, matrices, code };
}
