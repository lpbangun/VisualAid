// An independently owned catalog entry. Bind only a reviewed two-series model, not new proposal values.
export const costGap = {
  type: 'x-cost-gap', revision: 'gap-v1',
  bind(props, { fact }) {
    if (Object.keys(props ?? {}).join() !== 'model') throw new TypeError('Cost gap requires only a model fact id.');
    const model = fact(props.model, 'curve');
    if (model.series.length !== 2 || model.y.unit !== '$' || model.series.some(s => s.pole !== undefined)) throw new TypeError('Cost gap uses exactly two polynomial dollar-price series.');
    return { cursor: model.cursor, series: model.series };
  },
};
