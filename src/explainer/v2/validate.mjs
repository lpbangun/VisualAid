import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { copyJSON, JSONCollectionLimit } from '../../library/schema.mjs';

export const freeze = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
export const schema = freeze(createRequire(import.meta.url)('./proposal.schema.json'));
export const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const own = Object.hasOwn;
export const canonical = x => JSON.stringify(x, (_, v) => record(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
export const hash = x => createHash('sha256').update(canonical(x)).digest('hex');
export const path = (p, k) => `${p}/${String(k).replaceAll('~', '~0').replaceAll('/', '~1')}`;
export class Diagnostic extends Error {
  constructor(code, at, message, repair, severity = 'error') {
    super(message);
    this.issue = { code, path: at, severity, message, repair };
  }
}
export function requireAt(test, at, message, { code = 'invalid-field', repair = 'Use the declared schema and the current host brief.', severity } = {}) {
  if (!test) throw new Diagnostic(code, at, message, repair, severity);
}
export function readJSON(value, at = '', draft = false) {
  try { return copyJSON(value); }
  catch (error) {
    if (draft && error instanceof JSONCollectionLimit && error.array && /^\/views\/\d+\/objects$/.test(error.path)) {
      throw new Diagnostic('resource-limit',error.path,'A scene can contain at most 100 objects.','Split the drawing across views or use separate aids for different steps.');
    }
    throw new Diagnostic('invalid-json', at, 'Expected bounded, inert JSON data.', 'Send plain JSON without executable properties, non-finite numbers or oversized collections.');
  }
}
// Implements only the keywords used by our shipped schema, not a general JSON Schema engine.
function verify(x, s, at) {
  if (s.$ref) return verify(x, schema.$defs[s.$ref.split('/').at(-1)], at);
  const matches = (v, sub) => { try { verify(v, sub, at); return true; } catch (e) { if (!(e instanceof Diagnostic)) throw e; return false; } };
  const fail = (test, why, p = at) => requireAt(test, p, why);
  if (s.oneOf) {
    const selected = s.oneOf.find(a => (a.properties?.type?.const !== undefined && a.properties.type.const === x?.type) || a.properties?.type?.enum?.includes(x?.type) ||
      (typeof x?.type === 'string' && a.properties?.type?.pattern && new RegExp(a.properties.type.pattern).test(x.type)));
    if (selected) return verify(x, selected, at);
    return fail(s.oneOf.filter(a => matches(x, a)).length === 1, 'Unsupported or ambiguous type.', path(at, 'type'));
  }
  if (s.allOf) s.allOf.forEach(a => verify(x, a, at));
  if (s.if) verify(x, matches(x, s.if) ? s.then : s.else, at);
  if (s.anyOf) fail(s.anyOf.some(a => matches(x, a)), 'Expected one supported field combination.');
  if (s.not) fail(!matches(x, s.not), 'These fields cannot be combined here.');
  if (own(s, 'const')) fail(x === s.const, `Expected ${s.const}.`);
  if (s.enum) fail(s.enum.includes(x), `Expected one of: ${s.enum.join(', ')}.`);
  if (s.type) fail(s.type === 'array' ? Array.isArray(x) : s.type === 'object' ? record(x) : s.type === 'integer' ? Number.isInteger(x) : typeof x === s.type, `Expected ${s.type}.`);
  if (s.pattern) fail(typeof x !== 'string' || new RegExp(s.pattern, 'u').test(x), 'Value has an unsupported format.');
  if (typeof x === 'string') fail(x.length >= (s.minLength ?? 0) && x.length <= (s.maxLength ?? Infinity), 'Text length is outside the allowed range.');
  if (typeof x === 'number') fail(x >= (s.minimum ?? -Infinity) && x <= (s.maximum ?? Infinity), 'Number is outside the allowed range.');
  if (Array.isArray(x)) {
    fail(x.length >= (s.minItems ?? 0) && x.length <= (s.maxItems ?? Infinity), 'List length is outside the allowed range.');
    if (s.uniqueItems) fail(new Set(x.map(canonical)).size === x.length, 'List must not contain duplicates.');
    if (s.items) x.forEach((v, i) => verify(v, s.items, path(at, i)));
  }
  if (record(x)) {
    fail(Object.keys(x).length <= (s.maxProperties ?? Infinity), 'Record exceeds the field limit.');
    for (const k of s.required ?? []) fail(own(x, k), `Missing field ${k}.`, path(at, k));
    for (const [k, v] of Object.entries(x)) {
      if (s.propertyNames) verify(k, s.propertyNames, path(at, k));
      if (s.properties && own(s.properties, k)) verify(v, s.properties[k], path(at, k));
      else if (s.additionalProperties === false) fail(false, `Unsupported field ${k}.`, path(at, k));
      else if (record(s.additionalProperties)) verify(v, s.additionalProperties, path(at, k));
    }
  }
}
export const def = (x, name, at) => verify(x, schema.$defs[name], at);
export function readDraft(input) {
  const draft = readJSON(input,'',true);
  requireAt(draft?.version === 2, '/version', 'Unsupported or missing author draft version.', { code: 'unsupported-version', repair: 'Discover the v2 schema; do not relabel an older draft.' });
  verify(draft, schema, '');
  for (const [key, v] of Object.entries(draft)) if (v === '') throw new Diagnostic('invalid-field', `/${key}`, 'Empty string is not supported.', 'Provide a non-empty value.');
  requireAt(draft.rationale.trim(), '/rationale', 'Supply a rationale that describes the task-to-form choice.');
  return draft;
}
export const fields = (v, required, optional, at) => {
  requireAt(record(v), at, 'Expected a plain record.');
  for (const k of required) requireAt(own(v, k), path(at, k), `Missing ${k}.`);
  for (const k of Object.keys(v)) requireAt(required.includes(k) || optional.includes(k), path(at, k), `Unsupported field ${k}.`);
};
export const one = (v, choices, at) => requireAt(choices.includes(v), at, `Expected one of: ${choices.join(', ')}.`);
export const bool = (v, at) => requireAt(typeof v === 'boolean', at, 'Use a literal boolean.');
export const text = (v, at, max = 600) => {
  def(v, 'text', at); requireAt(v === v.trim() && v.length <= max, at, `Supply trimmed text up to ${max} characters.`);
};
export function byId(list, at) {
  const map = new Map();
  list.forEach((x, i) => {
    const p = path(path(at, i), 'id'); def(x?.id, 'id', p);
    requireAt(!map.has(x.id), p, `Duplicate identifier ${x.id}.`, { code: 'duplicate-id' });
    map.set(x.id, x);
  });
  return map;
}
export function get(map, id, at, kind) {
  requireAt(map.has(id), at, `Unknown ${kind} identifier.`, { code: 'unknown-reference', repair: `Choose a ${kind} ID from the current brief or composition.` });
  return map.get(id);
}
export function array(x, at, max = 64, min = 0) { requireAt(Array.isArray(x) && x.length >= min && x.length <= max, at, `Expected ${min}–${max} items.`); }
