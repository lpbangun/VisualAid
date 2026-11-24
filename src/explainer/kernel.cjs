/* Shared, DOM-free v1 numerical and interaction kernel. Also shipped as a classic browser script. */
(() => {
  'use strict';
  const own = (o, k) => Object.hasOwn(o, k);
  const shape = (o, keys) => !!o && (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null) && Object.keys(o).length === keys.length && keys.every(k => own(o, k));
  const scale = 1e6;
  const ticks = n => Math.round(n * scale);
  const gridNumber = n => Number.isFinite(n) && Math.abs(n) <= 1e6 && ticks(n) / scale === n;
  function accepts(p, v) {
    return p.kind === 'select' ? p.options.some(o => o.value === v) :
      gridNumber(v) && v >= p.min && v <= p.max && (ticks(v) - ticks(p.min)) % ticks(p.step) === 0;
  }
  // Exact arithmetic for the bounded model. Reduce after every operation so
  // denominators do not grow with the evaluation tree unnecessarily.
  const abs = n => n < 0n ? -n : n;
  const zero = [0n, 1n];
  function rational(n, d) {
    if (n === 0n) return zero;
    if (d < 0n) { n = -n; d = -d; }
    if (d === 1n) return [n, d];
    let a = abs(n), b = d;
    while (b) [a, b] = [b, a % b];
    return [n / a, d / a];
  }
  const add = ([a, b], [c, d]) => rational(a * d + c * b, b * d);
  const subtract = (a, [c, d]) => add(a, [-c, d]);
  const multiply = ([a, b], [c, d]) => rational(a * c, b * d);
  function decimal(n) {
    if (!gridNumber(n)) throw new RangeError('Expected a finite model value on the six-decimal grid.');
    return rational(BigInt(ticks(n)), 1000000n);
  }
  const bits = new DataView(new ArrayBuffer(8));
  function abscissa(x) {
    if (gridNumber(x)) return decimal(x);
    if (!Number.isFinite(x)) throw new RangeError('Expected a finite curve coordinate.');
    // Other numeric x inputs denote the binary64 value, not its shortest decimal spelling.
    bits.setFloat64(0, x);
    const raw = bits.getBigUint64(0), exponent = Number(raw >> 52n & 2047n);
    const significand = (raw & ((1n << 52n) - 1n)) + (exponent ? 1n << 52n : 0n);
    const n = x < 0 ? -significand : significand, shift = Math.max(1, exponent) - 1075;
    return shift < 0 ? rational(n, 1n << BigInt(-shift)) : [n << BigInt(shift), 1n];
  }
  function exactExpr(expr, values) {
    if (typeof expr === 'number') return decimal(expr);
    if ('param' in expr) return decimal(values[expr.param]);
    const [a, b] = expr.args.map(e => exactExpr(e, values));
    switch (expr.op) {
      case 'add': return add(a, b);
      case 'subtract': return subtract(a, b);
      case 'multiply': return multiply(a, b);
      default: throw new TypeError('Unsupported arithmetic operator.');
    }
  }
  function toNumber([signed, d]) {
    if (d === 1n) return Number(signed);
    const n = abs(signed);
    // Locate the binary exponent and round the integer significand, ties to
    // even. This also covers subnormals without a decimal intermediate or double rounding.
    let e = n.toString(2).length - d.toString(2).length;
    if (e < 0 ? n << BigInt(-e) < d : n < d << BigInt(e)) e--;
    if (e > 1023) throw new RangeError('Model result is outside the finite Number range.');
    const shift = Math.max(e - 52, -1074);
    const a = shift < 0 ? n << BigInt(-shift) : n, b = shift > 0 ? d << BigInt(shift) : d;
    const q = a / b, twice = 2n * (a % b);
    const rounded = q + (twice > b || (twice === b && q % 2n) ? 1n : 0n);
    return Number(signed < 0n ? -rounded : rounded) * 2 ** shift;
  }
  function settle(q) {
    const value = toNumber(q);
    if (!Number.isFinite(value)) throw new RangeError('Model result is outside the finite Number range.');
    const [m, exponent = '0'] = String(value).split('e');
    const [i, f = ''] = m.split('.');
    const n = BigInt(i + f), e = BigInt(exponent) - BigInt(f.length);
    // This is a statement about String(value), not the bits of value itself.
    const exact = e < 0 ? n * q[1] === q[0] * 10n ** -e : n * 10n ** e * q[1] === q[0];
    return { value, exact };
  }
  const readout = (expr, values) => settle(exactExpr(expr, values));
  const calculate = (expr, values) => readout(expr, values).value;
  function prepareCurve(series, values) {
    const c = series.coefficients.map(expr => exactExpr(expr, values));
    const pole = series.pole === undefined ? null : exactExpr(series.pole, values);
    return x => {
      const X = abscissa(x), numerator = c.reduceRight((sum, n) => add(multiply(sum, X), n), zero);
      if (!pole) return { kind: 'finite', ...settle(numerator) };
      const [gap, d] = subtract(X, pole), [n, b] = numerator;
      if (gap) return { kind: 'finite', ...settle(rational(n * d, b * gap)) };
      if (n) return { kind: 'pole', left: n > 0n ? '-∞' : '+∞', right: n > 0n ? '+∞' : '-∞' };
      // At a root, the removable limit is the derivative of the numerator.
      const { value: limit, exact } = settle(add(c[1] ?? zero, multiply([2n, 1n], multiply(c[2] ?? zero, pole))));
      return { kind: 'hole', limit, exact };
    };
  }
  const evaluateCurve = (series, x, values) => prepareCurve(series, values)(x);
  const defaults = spec => Object.fromEntries(spec.parameters.map(p => [p.id, p.initial]));
  const initialState = spec => ({ version: 1, key: spec.key, parameters: defaults(spec), hintUsed: false,
    prediction: null, changed: false, explanation: '', modelNoteRead: false, ...(spec.exercise?.change ? { taskChanged: false } : {}) });
  const canExplain = (spec, state) => !!spec.exercise && (spec.exercise.change ? state.taskChanged : state.changed);
  const ready = (spec, s) => !spec.exercise || s.prediction !== null;
  const isDraft = v => typeof v === 'string' && v.length <= 800;
  function restoreState(spec, raw) {
    const blank = initialState(spec);
    if (!shape(raw, Object.keys(blank)) || raw.version !== 1 || raw.key !== spec.key ||
      !shape(raw.parameters, spec.parameters.map(p => p.id)) || !spec.parameters.every(p => accepts(p, raw.parameters[p.id])) ||
      !['hintUsed', 'changed', 'modelNoteRead'].every(k => typeof raw[k] === 'boolean') || !isDraft(raw.explanation) ||
      (!spec.hint && raw.hintUsed)) return blank;
    const p = raw.prediction;
    if (p !== null && (!spec.exercise || !shape(p, ['kind', 'text', 'supportBefore']) || typeof p.supportBefore !== 'boolean' ||
      (p.supportBefore && !raw.hintUsed) || (p.kind === 'prediction' ? !isDraft(p.text) || !p.text.trim() : p.kind !== 'skip' || p.text !== ''))) return blank;
    if (((!spec.interactive || !ready(spec, raw)) && raw.changed) || (!raw.changed && spec.parameters.some(p => raw.parameters[p.id] !== p.initial)) ||
      (spec.exercise?.change && (typeof raw.taskChanged !== 'boolean' || (raw.taskChanged && !raw.changed))) ||
      (!canExplain(spec, raw) && (raw.explanation || raw.modelNoteRead))) return blank;
    return structuredClone(raw);
  }
  function transition(spec, state, action) {
    const s = state;
    if (!action || typeof action !== 'object') return s;
    switch (action.type) {
      case 'hint': return spec.hint && !s.hintUsed ? { ...s, hintUsed: true } : s;
      case 'predict':
      case 'skip': {
        if (!spec.exercise || s.prediction || (action.type === 'predict' && (!isDraft(action.text) || !action.text.trim()))) return s;
        return { ...s, prediction: { kind: action.type === 'skip' ? 'skip' : 'prediction',
          text: action.type === 'skip' ? '' : action.text.trim(), supportBefore: s.hintUsed } };
      }
      case 'set': {
        const p = spec.parameters.find(p => p.id === action.id);
        if (!spec.interactive || !ready(spec, s) || !p || !accepts(p, action.value) || action.value === s.parameters[p.id]) return s;
        const gate = spec.exercise?.change;
        const qualified = gate && p.id === gate.parameter && action.value !== p.initial &&
          gate.holdAtInitial.every(id => s.parameters[id] === spec.parameters.find(q => q.id === id).initial);
        return { ...s, parameters: { ...s.parameters, [p.id]: action.value }, changed: true,
          ...(gate ? { taskChanged: s.taskChanged || !!qualified } : {}) };
      }
      case 'reset': return spec.interactive && ready(spec, s) && spec.parameters.some(p => p.initial !== s.parameters[p.id]) ? { ...s, parameters: defaults(spec) } : s;
      case 'explain': return canExplain(spec, s) && isDraft(action.text) && s.explanation !== action.text ? { ...s, explanation: action.text } : s;
      case 'model-note': return canExplain(spec, s) && !s.modelNoteRead ? { ...s, modelNoteRead: true } : s;
      default: return s;
    }
  }
  function practice(spec, state) {
    const p = state.prediction;
    return { version: 1, aid: spec.id, condition: !p ? 'not-recorded' : p.kind === 'skip' ? 'skipped' : p.supportBefore ? 'assisted' : 'unassisted',
      hintOpened: state.hintUsed, explanationSupport: state.hintUsed || state.modelNoteRead, mastery: 'not-assessed' };
  }
  const kernel = Object.freeze({ calculate, readout, evaluateCurve, prepareCurve, initialState, restoreState, transition, ready, canExplain, practice });
  if (typeof module !== 'undefined' && module.exports) module.exports = kernel;
  else globalThis.VisualAidKernelV1 = kernel;
})();
