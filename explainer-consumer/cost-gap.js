/* Trusted host extension. It owns its presentation, not the source math or learner state. */
globalThis.CostGapV1 = Object.freeze({
  type: 'x-cost-gap', revision: 'gap-v1',
  mount(root, { cursor, series }, { visual }) {
    const { evaluateCurve } = globalThis.VisualAidKernelV1;
    const [a, b] = series;
    const difference = { coefficients: Array.from({ length: Math.max(a.coefficients.length, b.coefficients.length) }, (_, i) => ({
      op: 'subtract', args: [a.coefficients[i] ?? 0, b.coefficients[i] ?? 0],
    })) };
    const dollars = ({ value, exact }) => exact ? `$${value}` : `≈ $${Number(value.toPrecision(6))}`;
    const p = document.createElement('p');
    p.className = visual ? 'host-cost-gap' : '';
    p.setAttribute('role', 'status');
    root.append(p);
    return { update(parameters) {
      const x = parameters[cursor], gap = evaluateCurve(difference, x, parameters);
      const ties = gap.exact && gap.value === 0;
      p.textContent = ties ? `The plans tie at ${dollars(evaluateCurve(a, x, parameters))}.` :
        `${(gap.value < 0 ? a : b).label} costs ${dollars({ ...gap, value: Math.abs(gap.value) })} less at this run size.`;
    } };
  },
});
