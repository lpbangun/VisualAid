// Conservative interval guards for 1D joins, not a symbolic solver. A pair
// bounds a finite, continuous result on the whole closed interval. A string
// means the sampler must subdivide or leave a gap rather than join endpoints.
import { finite } from './data.mjs';
import { phaseIn, phaseLimit } from './expression.mjs';

const bounds = (...ns) => ns.every(finite) ? [Math.min(...ns), Math.max(...ns)] : 'numeric-range';
const zero = ([lo, hi]) => lo <= 0 && hi >= 0;
const isRange = Array.isArray;
const between = (op, [a, b], [c, d]) => {
  switch (op) {
    case '<': return b < c ? true : a >= d ? false : null;
    case '<=': return b <= c ? true : a > d ? false : null;
    case '>': return a > d ? true : b <= c ? false : null;
    case '>=': return a >= d ? true : b < c ? false : null;
    case '==': return b < c || a > d ? false : a === b && a === c && c === d ? true : null;
    case '!=': {
      const same = between('==', [a, b], [c, d]);
      return same === null ? null : !same;
    }
  }
};

function power(a, b) {
  const [lo, hi] = a, [p, q] = b;
  if (p === q && Number.isInteger(p)) {
    if (p === 0) return [1, 1];
    if (p < 0 && zero(a)) return lo === hi ? 'undefined' : 'possible-pole';
    if (p > 0 && p % 2 === 0 && zero(a)) return bounds(0, lo ** p, hi ** p);
    return bounds(lo ** p, hi ** p);
  }
  if (lo < 0) return hi < 0 && p === q ? 'undefined' : 'domain';
  if (lo === 0 && p < 0) return hi === 0 && q < 0 ? 'undefined' : 'possible-pole';
  if (lo === 0 && p === 0) return 'domain'; // 0^0 next to positive exponents
  return bounds(lo ** p, lo ** q, hi ** p, hi ** q);
}

function periodic(op, fn, lo, hi) {
  if (lo === hi) return bounds(fn(lo));
  const cos = op === 'cos', max = cos ? 0 : Math.PI / 2, min = cos ? Math.PI : -Math.PI / 2;
  if (Math.max(Math.abs(lo), Math.abs(hi)) > phaseLimit) return [-1, 1];
  const [low, high] = bounds(fn(lo), fn(hi));
  return [phaseIn(lo, hi, min, 2 * Math.PI) ? -1 : low, phaseIn(lo, hi, max, 2 * Math.PI) ? 1 : high];
}

// For a direct axis/constant comparison, partition at the exact cutoff. A
// piecewise join is safe if both pieces are continuous up to the cutoff and
// their values there agree. For equality one piece is just a singleton.
function partition(node, slots, test, left, right) {
  const [a, b] = test.args;
  const forward = a.op === 'variable' && right[0] === right[1];
  const reverse = b.op === 'variable' && left[0] === left[1];
  if (!forward && !reverse) return null;
  const slot = (forward ? a : b).value;
  const cut = (forward ? right : left)[0];
  const [lo, hi] = slots[slot];
  if (cut < lo || cut > hi || lo === hi) return null;
  const at = (branch, span) => {
    const restricted = slots.slice();
    restricted[slot] = span;
    return guard(branch, restricted);
  };
  const [, yes, no] = node.args;
  const y = at(yes, [cut, cut]), n = at(no, [cut, cut]);
  if (!isRange(y) || !isRange(n) || y[0] !== y[1] || y[0] !== n[0] || n[0] !== n[1]) return 'branch';
  if (test.op === '==') return guard(no, slots);
  if (test.op === '!=') return guard(yes, slots);
  const trueOnLeft = forward === (test.op === '<' || test.op === '<=');
  const l = at(trueOnLeft ? yes : no, [lo, cut]), r = at(trueOnLeft ? no : yes, [cut, hi]);
  return isRange(l) && isRange(r) ? bounds(...l, ...r) : 'branch';
}

function guard(node, slots) {
  const { op, args, value } = node;
  if (op === 'number') return [value, value];
  if (op === 'variable') return slots[value];
  if (op === 'if') {
    const test = args[0], left = guard(test.args[0], slots), right = guard(test.args[1], slots);
    if (left === 'undefined' || right === 'undefined') return 'undefined';
    if (!isRange(left)) return left;
    if (!isRange(right)) return right;
    const pass = between(test.op, left, right);
    if (pass !== null) return guard(args[pass ? 1 : 2], slots);
    return partition(node, slots, test, left, right) ?? 'branch';
  }
  const a = guard(args[0], slots);
  if (!isRange(a)) return a;
  const [lo, hi] = a;
  if (args.length > 1) {
    const b = guard(args[1], slots);
    if (!isRange(b)) return b;
    const [bl, bh] = b;
    switch (op) {
      case '+': return bounds(lo + bl, hi + bh);
      case '-': return bounds(lo - bh, hi - bl);
      case '*': return bounds(lo * bl, lo * bh, hi * bl, hi * bh);
      case '/':
        if (zero(b)) return bl === bh ? 'undefined' : 'possible-pole';
        return bounds(lo / bl, lo / bh, hi / bl, hi / bh);
      case '^': return power(a, b);
      case 'atan2':
        if (lo === 0 && hi === 0 && bl === 0 && bh === 0) return 'undefined';
        if (zero(a) && (zero(b) || (bl < 0 && lo < 0))) return 'domain';
        return bounds(value(lo, bl), value(lo, bh), value(hi, bl), value(hi, bh));
      case 'min': case 'max': {
        let low = value(lo, bl), high = value(hi, bh);
        for (let i = 2; i < args.length; i++) {
          const c = guard(args[i], slots);
          if (!isRange(c)) return c;
          low = value(low, c[0]); high = value(high, c[1]);
        }
        return [low, high];
      }
    }
  }
  switch (op) {
    case 'neg': return [-hi, -lo];
    case 'sin': case 'cos': return periodic(op, value, lo, hi);
    case 'tan':
      if (Math.max(Math.abs(lo), Math.abs(hi)) > phaseLimit) return lo === hi ? bounds(value(lo)) : 'possible-pole';
      if (phaseIn(lo, hi, Math.PI / 2, Math.PI)) return lo === hi ? 'undefined' : 'possible-pole';
      return bounds(value(lo), value(hi));
    case 'ln': case 'log': case 'log2':
      if (hi <= 0) return 'undefined';
      if (lo <= 0) return 'possible-pole';
      break;
    case 'sqrt':
      if (hi < 0) return 'undefined';
      if (lo < 0) return 'domain';
      break;
    case 'acosh':
      if (hi < 1) return 'undefined';
      if (lo < 1) return 'domain';
      break;
    case 'asin': case 'acos':
      if (hi < -1 || lo > 1) return 'undefined';
      if (lo < -1 || hi > 1) return 'domain';
      break;
    case 'atanh':
      if (hi <= -1 || lo >= 1) return 'undefined';
      if (lo <= -1 || hi >= 1) return 'possible-pole';
      break;
    case 'abs': case 'cosh':
      return zero(a) ? bounds(value(0), value(lo), value(hi)) : bounds(value(lo), value(hi));
    case 'floor': case 'ceil': case 'round': case 'sign': {
      const v = value(lo);
      return v === value(hi) ? [v, v] : 'step';
    }
  }
  // The remaining unary functions are monotone on their checked domains.
  return bounds(value(lo), value(hi));
}

export function interval(bound, axes) {
  const slots = bound.slots.map(v => [v, v]);
  for (let i = 0; i < axes.length; i++) if (bound.axes[i] !== -1) slots[bound.axes[i]] = axes[i];
  return guard(bound.tree, slots);
}