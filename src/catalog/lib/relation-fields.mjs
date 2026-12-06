import { identifier, list, object } from '../contracts.mjs';

const index = { type: 'integer', minimum: 1, maximum: 64 };
const number = { type: 'number', minimum: -1e12, maximum: 1e12 };
const choice = (...values) => ({ type: 'string', enum: values });
const pair = { from: index, to: index, series: index, otherSeries: index };
const rows = { series: index };
const note = { label: { ...identifier, description: 'Optional checked claim ID naming this mark, not literal prose.' } };
const rule = (required, optional, meaning) => ({ required, optional: { ...optional, ...note }, meaning });
export const relationRules = {
  difference: rule({ from: index, to: index, value: number }, pair, 'Bracket a signed change: value is to minus from.'),
  comparison: rule({ from: index, to: index, operator: choice('equal', 'unequal', 'less', 'greater') }, pair, 'Link two amounts with their checked equality or inequality.'),
  ratio: rule({ from: index, to: index, value: number }, pair, 'Link amounts with an explicit factor: value is to divided by from.'),
  increment: rule({ from: index, to: index, value: number }, rows, 'Mark equal consecutive changes (to minus from at each step) over an inclusive row range.'),
  slope: rule({ from: index, to: index, value: number }, pair, 'A secant and rise/run triangle between checked numeric x positions, not a tangent or a limit claim.'),
  landmark: rule({ from: index, label: identifier }, rows, 'Name a specific checked point, row, stage or inclusive span; optional to marks its other endpoint.'),
  reference: rule({ claim: identifier, value: number }, { ...rows, high: number }, 'Draw a reference at a checked numeric literal claim (e.g. 12) or a band at a checked JSON pair [low, high]. Use label for its checked name.'),
  exclude: rule({ from: index, to: index, operator: choice('lt', 'lte', 'gt', 'gte'), claim: identifier, value: number }, rows, 'Mark the inclusive ruled-out rows. They must be exactly the rows satisfying comparison with the checked numeric threshold claim.'),
  group: rule({ from: index, to: index, value: number }, { ...rows, size: index }, 'Group consecutive parts and check their sum. Optional size divides each selected part into equal units of that size.'),
  cause: rule({ from: index, to: index, relation: identifier }, {}, 'Direct a transition with its checked flow relationship. The endpoints must match.'),
  derivation: rule({ from: index, to: index, operator: choice('sum', 'difference', 'product', 'quotient'), value: number }, {}, 'Show how the headline arises from two displayed source rows. The operation and headline must agree.'),
  'paired-scale': rule({ otherSeries: index, operator: choice('log2', 'ln', 'log10') }, rows, 'Compare paired original and logarithmic scales. All x positions and transformed values must match.'),
};
relationRules.landmark.optional.to = index;
const compare = ['difference','comparison','ratio','landmark'];
const traces = [...compare,'increment','slope','reference','exclude'];
export const relationKinds = {
  bar: [...compare,'reference','group'], 'grouped-bar': [...compare,'reference'], 'stacked-bar': [...compare,'group'],
  'threshold-bars': [...compare,'exclude','reference'], slope: [...compare], line: traces, 'multi-line': [...traces,'paired-scale'], area: traces,
  scatter: traces, 'dot-strip': [...compare,'reference','exclude'], 'number-line': [...compare,'reference','exclude'],
  'function-plot': traces.filter(type => type !== 'exclude'), 'coordinate-plane': [...compare,'slope','reference'],
  'value-table': [...compare,'increment','reference','exclude','group','paired-scale'], lookup: [...compare],
  'sequence-strip': [...compare,'increment','exclude'], 'ordered-list': ['cause','landmark'], 'staged-scene': ['cause','landmark'],
  flow: ['cause','landmark'], cycle: ['cause','landmark'], 'split-diagram': [...compare,'group'], 'cell-grid': [...compare,'group'],
  'part-whole': [...compare,'group'], stat: ['derivation', ...compare],
};
const all = Object.assign({}, ...Object.values(relationRules).map(r => ({...r.required,...r.optional})));
// operator is the only shared field with differing type-specific enum values.
all.operator = choice(...Object.keys(Object.fromEntries(Object.values(relationRules).flatMap(r => (r.required.operator?.enum ?? []).map(v => [v, true])))));
export function schemaWithRelations(kind, schema) {
  if (!relationKinds[kind]) return schema;
  const item = object({ type: choice(...relationKinds[kind]), ...all }, ['type']);
  const relations = kind === 'staged-scene' ? list({ oneOf: [identifier, item] }, 0, 25) : list(item, 1, 5);
  return { ...schema, properties: { ...schema.properties, relations } };
}
export const relationGuide = Object.fromEntries(Object.entries(relationRules).map(([type,r]) => [type, {
  meaning: r.meaning, required: Object.keys(r.required), optional: Object.keys(r.optional), ...(r.required.operator && {operators:r.required.operator.enum}),
  ...(type === 'group' && { evidenceRequirements: ['Every selected row must have a nonnegative amount. The value is the sum of those rows. If size is supplied, the sum must be positive and size must divide each amount exactly with at most 64 total units.'] }),
}]));
