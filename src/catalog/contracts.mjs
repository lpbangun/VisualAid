// Browser-safe authoring helpers. The registry validates their JSON Schema output.
export const identifier = Object.freeze({ type: 'string', pattern: '^[a-z][a-z0-9-]{0,47}$' });
export const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
export const list = (items, minItems, maxItems, uniqueItems = true) => ({ type: 'array', items, minItems, maxItems, uniqueItems });
export class KindDiagnostic extends Error {
  constructor(issue) { super(issue.message); this.issue = issue; }
}
export function requireAt(test, path, message, { code = 'invalid-field', severity = 'error', repair = 'Use the discovered schema and the current host brief.' } = {}) {
  if (!test) throw new KindDiagnostic({ code, path, message, repair, severity });
}
export const paragraph = text => ({ type: 'paragraph', text });
export const items = (items, ordered = true) => ({ type: 'list', items, ordered });
export const table = (headers, rows) => ({ type: 'table', headers, rows });
