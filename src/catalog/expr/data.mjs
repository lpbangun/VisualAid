// Small, closed records at the data boundary. Never invoke accessors or coerce values.
export const finite = Number.isFinite;
export const clean = n => n === 0 ? 0 : n;
export const mix = (a, b, t) => a + (b - a) * t; // sampling axes have finite width
export const ok = fields => ({ ok: true, ...fields, diagnostics: [] });

class ExprIssue extends Error {
  constructor(code, path, message, repair, position) {
    super(message);
    this.diagnostic = { code, path, severity: 'error', message, repair, position };
  }
}
export function fail(code, path, message, repair, position = null) {
  throw new ExprIssue(code, path, message, repair, position);
}
export function result(run) {
  try { return run(); }
  catch (error) {
    if (!(error instanceof ExprIssue)) throw error;
    return { ok: false, diagnostics: [error.diagnostic] };
  }
}

function invalid(path, message, repair = 'Send plain JSON data with the documented fields.') {
  fail('invalid-input', path, message, repair);
}
export function record(value, keys, path) {
  if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    invalid(path, 'Expected a data record.');
  }
  const copy = Object.create(null);
  for (const k of Reflect.ownKeys(value)) {
    if (!keys.includes(k)) invalid(path, 'This record contains an unsupported field.');
    const d = Object.getOwnPropertyDescriptor(value, k);
    if (!d?.enumerable || !Object.hasOwn(d, 'value')) invalid(`${path}/${k}`, 'Expected an ordinary data field.');
    copy[k] = d.value;
  }
  return copy;
}
export function list(value, min, max, path) {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    invalid(path, `Expected a list of ${min} to ${max} items.`, 'Provide a list within the stated size limit.');
  }
  const copy = [];
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, i);
    if (!d?.enumerable || !Object.hasOwn(d, 'value')) invalid(`${path}/${i}`, 'Expected an ordinary list item.');
    copy.push(d.value);
  }
  return copy;
}
export function integer(value, min, max, path) {
  if (!Number.isInteger(value) || value < min || value > max) {
    invalid(path, `Expected an integer from ${min} to ${max}.`, 'Choose a whole number within the stated range.');
  }
  return value;
}
export function positive(value, path) {
  if (!finite(value) || value <= 0) invalid(path, 'Expected a positive finite tolerance.', 'Choose a finite number greater than zero.');
  return value;
}
export function range(value, path) {
  const [lo, hi] = list(value, 2, 2, path);
  if (!finite(lo) || !finite(hi) || !(hi > lo) || !finite(hi - lo)) {
    invalid(path, 'Expected two finite increasing endpoints with a finite width.', 'Choose a smaller range with its lower endpoint first.');
  }
  return [clean(lo), clean(hi)];
}
export function axis(domain, count, path) {
  const [lo, hi] = range(domain, path);
  const values = Array.from({ length: count }, (_, i) => i === count - 1 ? hi : clean(mix(lo, hi, i / (count - 1))));
  if (values.some((v, i) => i > 0 && v <= values[i - 1])) {
    invalid(path, 'The range is too narrow for distinct samples at this resolution.', 'Widen the range or reduce the sample count.');
  }
  return values;
}