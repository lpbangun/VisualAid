import { canonical, path, record } from './json.mjs';
import { requireAt } from './contracts.mjs';

// This closed subset is intentionally smaller than a general JSON Schema engine.
const types = {
  object: ['properties', 'required', 'additionalProperties'],
  array: ['items', 'minItems', 'maxItems', 'uniqueItems'],
  string: ['pattern', 'minLength', 'maxLength'],
  number: ['minimum', 'maximum'], integer: ['minimum', 'maximum'], boolean: [], null: [],
};
const typeOf = (value, type) => type === 'object' ? record(value) : type === 'array' ? Array.isArray(value) :
  type === 'integer' ? Number.isInteger(value) : type === 'null' ? value === null : typeof value === type;
const scalar = x => x === null || ['number', 'string', 'boolean'].includes(typeof x);
const has = Object.hasOwn;

export function assertSchema(schema, at = '$', root = true) {
  const check = (ok, message) => { if (!ok) throw new TypeError(`Invalid catalog schema at ${at}: ${message}`); };
  check(record(schema), 'expected a schema object');
  // A type-disjoint union for the staged-scene transition from legacy edge
  // IDs to relation records. Disjointness makes selection deterministic.
  if (!root && has(schema, 'oneOf')) {
    check(Object.keys(schema).length === 1 && Array.isArray(schema.oneOf) && schema.oneOf.length === 2 &&
      schema.oneOf[0]?.type === 'string' && schema.oneOf[1]?.type === 'object', 'expected disjoint string and object branches');
    schema.oneOf.forEach((sub, i) => assertSchema(sub, `${at}/oneOf/${i}`, false));
    return;
  }
  const { type, properties, required, additionalProperties, items, pattern } = schema;
  check(!root || type === 'object', 'root must be a closed object');
  check(has(types, type) || (!has(schema, 'type') && (has(schema, 'enum') || has(schema, 'const'))), 'provide a supported type, enum or const');
  check(Object.keys(schema).every(k => ['type', 'enum', 'const', 'title', 'description'].includes(k) || (types[type] ?? []).includes(k)), 'unsupported keyword');
  for (const k of ['title', 'description']) if (has(schema, k)) check(typeof schema[k] === 'string', `${k} must be a string`);
  for (const k of ['enum', 'const']) if (has(schema, k)) {
    const values = k === 'enum' ? schema.enum : [schema.const];
    check(Array.isArray(values) && values.length && new Set(values).size === values.length && values.every(x => scalar(x) && (!type || typeOf(x, type))), `${k} must contain distinct, compatible scalar values`);
  }
  if (type === 'object') {
    check(record(properties) && additionalProperties === false, 'objects must declare properties and additionalProperties: false');
    check(required === undefined || (Array.isArray(required) && required.every(k => typeof k === 'string' && has(properties, k)) && new Set(required).size === required.length), 'required must list distinct declared properties');
    for (const [key, sub] of Object.entries(properties)) assertSchema(sub, path(at, key), false);
  }
  if (type === 'array') {
    assertSchema(items, path(at, 'items'), false);
    if (has(schema, 'uniqueItems')) check(typeof schema.uniqueItems === 'boolean', 'uniqueItems must be boolean');
  }
  if (has(schema, 'pattern')) {
    check(typeof pattern === 'string', 'pattern must be a string');
    try { new RegExp(pattern, 'u'); } catch { check(false, 'invalid pattern'); }
  }
  for (const [min, max, valid] of [
    ['minItems', 'maxItems', x => Number.isInteger(x) && x >= 0],
    ['minLength', 'maxLength', x => Number.isInteger(x) && x >= 0],
    ['minimum', 'maximum', Number.isFinite],
  ]) {
    for (const k of [min, max]) if (has(schema, k)) check(valid(schema[k]), `invalid ${k}`);
    check((schema[min] ?? -Infinity) <= (schema[max] ?? Infinity), `${min} exceeds ${max}`);
  }
}

export function validateFields(value, schema, at) {
  const check = (ok, message, p = at) => requireAt(ok, p, message, { code: 'invalid-proposal' });
  if (schema.oneOf) return validateFields(value, schema.oneOf[typeof value === 'string' ? 0 : 1], at);
  const { type } = schema;
  if (type) check(typeOf(value, type), `Expected ${type}.`);
  if (schema.enum) check(schema.enum.includes(value), 'Use one of the declared values.');
  if (has(schema, 'const')) check(value === schema.const, 'Use the declared constant.');
  const span = (n, min, max) => check(n >= (min ?? -Infinity) && n <= (max ?? Infinity), 'Value is outside the declared bounds.');
  if (type === 'string') {
    span([...value].length, schema.minLength, schema.maxLength);
    if (schema.pattern !== undefined) check(new RegExp(schema.pattern, 'u').test(value), 'Value does not match the declared format.');
  }
  if (type === 'number' || type === 'integer') span(value, schema.minimum, schema.maximum);
  if (type === 'array') {
    span(value.length, schema.minItems, schema.maxItems);
    if (schema.uniqueItems) check(new Set(value.map(canonical)).size === value.length, 'List items must be distinct.');
    value.forEach((v, i) => validateFields(v, schema.items, path(at, i)));
  }
  if (type === 'object') {
    for (const k of schema.required ?? []) check(has(value, k), 'Required field is missing.', path(at, k));
    for (const [k, v] of Object.entries(value)) {
      check(has(schema.properties, k), 'Unsupported field.', path(at, k));
      validateFields(v, schema.properties[k], path(at, k));
    }
  }
}

export function rejectMarkup(value, at = '') {
  if (typeof value === 'string') requireAt(!/<\s*(?:\/?\s*[a-z][\w:-]*(?=[\s/>])|[!?])/iu.test(value), at, 'Use data only, never markup.', { code: 'invalid-proposal' });
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) rejectMarkup(v, path(at, k));
}
