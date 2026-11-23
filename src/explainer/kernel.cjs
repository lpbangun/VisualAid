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
  function calculate(expr, values) {
    if (typeof expr === 'number') return expr;
    if ('param' in expr) return values[expr.param];
    const [a, b] = expr.args.map(arg => calculate(arg, values));
    return expr.op === 'add' ? a + b : expr.op === 'subtract' ? a - b : a * b;
  }
  // For declared grid values, use exact decimal sign only at a singularity. Floating
  // cancellation at the pole must not turn a removable hole into a vertical asymptote.
  const fixed = n => [BigInt(ticks(n)), 6];
  function fixedOp(op, [a, i], [b, j]) {
    if (op === 'multiply') return [a * b, i + j];
    const k = Math.max(i, j), lhs = a * 10n ** BigInt(k - i), rhs = b * 10n ** BigInt(k - j);
    return [op === 'add' ? lhs + rhs : lhs - rhs, k];
  }
  function fixedExpr(expr, values) {
    if (typeof expr === 'number') return fixed(expr);
    if ('param' in expr) return fixed(values[expr.param]);
    return fixedOp(expr.op, ...expr.args.map(e => fixedExpr(e, values)));
  }
  function evaluateCurve(series, x, values) {
    const c = series.coefficients.map(expr => calculate(expr, values));
    const numerator = c.reduceRight((sum, n) => sum * x + n, 0);
    if (series.pole === undefined) return { kind: 'finite', value: numerator === 0 ? 0 : numerator };
    const pole = calculate(series.pole, values);
    if (x === pole) {
      const [n] = series.coefficients.reduceRight((sum, expr) => fixedOp('add', fixedOp('multiply', sum, fixed(pole)), fixedExpr(expr, values)), [0n, 0]);
      if (n !== 0n) return { kind: 'pole', left: n > 0n ? '-∞' : '+∞', right: n > 0n ? '+∞' : '-∞' };
      return { kind: 'hole', limit: (c[1] ?? 0) + 2 * (c[2] ?? 0) * pole };
    }
    const value = numerator / (x - pole);
    return { kind: 'finite', value: value === 0 ? 0 : value };
  }
  const defaults = spec => Object.fromEntries(spec.parameters.map(p => [p.id, p.initial]));
  const initialState = spec => ({ version: 1, key: spec.key, parameters: defaults(spec), hintUsed: false,
    prediction: null, changed: false, explanation: '', modelNoteRead: false });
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
      ((!spec.exercise || !raw.changed) && (raw.explanation || raw.modelNoteRead))) return blank;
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
        return { ...s, parameters: { ...s.parameters, [p.id]: action.value }, changed: true };
      }
      case 'reset': return spec.interactive && ready(spec, s) && spec.parameters.some(p => p.initial !== s.parameters[p.id]) ? { ...s, parameters: defaults(spec) } : s;
      case 'explain': return spec.exercise && s.changed && isDraft(action.text) && s.explanation !== action.text ? { ...s, explanation: action.text } : s;
      case 'model-note': return spec.exercise && s.changed && !s.modelNoteRead ? { ...s, modelNoteRead: true } : s;
      default: return s;
    }
  }
  function practice(spec, state) {
    const p = state.prediction;
    return { version: 1, aid: spec.id, condition: !p ? 'not-recorded' : p.kind === 'skip' ? 'skipped' : p.supportBefore ? 'assisted' : 'unassisted',
      hintOpened: state.hintUsed, explanationSupport: state.hintUsed || state.modelNoteRead, mastery: 'not-assessed' };
  }
  const kernel = Object.freeze({ calculate, evaluateCurve, initialState, restoreState, transition, ready, practice });
  if (typeof module !== 'undefined' && module.exports) module.exports = kernel;
  else globalThis.VisualAidKernelV1 = kernel;
})();
