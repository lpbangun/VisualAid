/* Trusted host extension. It owns its presentation, not the source math or learner state. */
globalThis.CostGapV1 = Object.freeze({
  type: 'x-cost-gap', revision: 'gap-v1',
  mount(root, { cursor, series }, { visual }) {
    const { evaluateCurve } = globalThis.VisualAidKernelV1;
    const p = document.createElement('p');
    p.className = visual ? 'host-cost-gap' : '';
    p.setAttribute('role', 'status');
    root.append(p);
    return { update(parameters) {
      const [a, b] = series.map(s => evaluateCurve(s, parameters[cursor], parameters).value);
      p.textContent = a === b ? `The plans tie at $${a}.` : `${(a < b ? series[0] : series[1]).label} costs $${Math.abs(a - b)} less at this run size.`;
    } };
  },
});
