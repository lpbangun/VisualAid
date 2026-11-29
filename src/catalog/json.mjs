// Browser-safe JSON helpers. The proposal envelope still uses the smaller v2
// bounds; trusted compiled output can include matrices and sampled alternatives.
export const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const canonical = x => JSON.stringify(x, (_, v) => record(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
export const path = (base, key) => `${base}/${String(key).replaceAll('~', '~0').replaceAll('/', '~1')}`;
export function compiledData(input) {
  let budget = 100000;
  function copy(value, depth) {
    if (--budget < 0 || depth > 24) throw new TypeError('Catalog output exceeds the compiled data budget.');
    if (value === null || typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value.length <= 4096)) return value;
    if (!value || typeof value !== 'object') throw new TypeError('Catalog output must be plain, bounded JSON.');
    const arr = Array.isArray(value);
    const prototype = Object.getPrototypeOf(value);
    if (arr ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) throw new TypeError('Invalid catalog record.');
    const keys = Reflect.ownKeys(value).filter(key => !arr || key !== 'length');
    if (keys.length > 2048 || (arr && keys.length !== value.length)) throw new TypeError('Invalid catalog collection.');
    const entries = keys.map((key, i) => {
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (typeof key !== 'string' || key.length > 80 || !d.enumerable || !Object.hasOwn(d, 'value') || (arr && key !== String(i))) throw new TypeError('Invalid catalog JSON field.');
      return [key, copy(d.value, depth + 1)];
    });
    return arr ? entries.map(([, item]) => item) : Object.fromEntries(entries);
  }
  return copy(input, 0);
}
