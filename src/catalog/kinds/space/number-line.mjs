import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axis, axisName, escape, formatValue, linearScale } from '../../drawing.mjs';
import { arrow, dot, figure, labelMarks, line, meta, padded, paint, stylesFor, ticks } from '../../lib/space/figure.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'number-line';
export const schema = object({ dataset: identifier, intervals: { ...list(identifier, 1, 5), description: 'Claims containing interval notation, e.g. [-2, 3) or (0, ∞).' } }, ['dataset']);
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = stylesFor(id);

function intervalFrom(text, at) {
  const match = /^([[(])\s*(-∞|-?\d+(?:\.\d+)?)\s*,\s*(∞|-?\d+(?:\.\d+)?)\s*([\])])$/u.exec(text.replaceAll('−', '-'));
  const repair = 'Select a checked claim in interval notation, e.g. [-2, 3) or (0, ∞).';
  requireAt(match, at, 'Expected one interval in the checked claim.', { repair });
  const lo = match[2] === '-∞' ? null : Number(match[2]), hi = match[3] === '∞' ? null : Number(match[3]);
  const left = match[1] === '[', right = match[4] === ']';
  requireAt((lo !== null ? Math.abs(lo) <= 1e6 : !left) && (hi !== null ? Math.abs(hi) <= 1e6 : !right) &&
    (lo === null || hi === null || hi > lo), at, 'Intervals need increasing, bounded finite endpoints or open infinities.', { repair });
  return { text, lo, hi, left, right };
}

export function compile({ dataset, intervals = [] }, ctx) {
  const d = ctx.dataset(dataset, '/fields/dataset');
  requireAt(d.kind === 'category', '/fields/dataset', 'Use a categorical dataset of named positions.');
  const bands = intervals.map((claim, i) => {
    const at = `/fields/intervals/${i}`;
    return intervalFrom(ctx.claim(claim, at), at);
  });
  const points = d.rows.map(({ y, object }) => ({ value: y, label: object.label, note: object.description }));
  const alt = [paragraph(d.title), table([d.x.label, axisName(d.y), 'Description'], points.map(p => [p.label, formatValue(p.value, d.y.unit), p.note]))];
  if (bands.length) alt.push(table(['Interval', 'Left endpoint', 'Right endpoint'], bands.map(({ text, lo, hi, left, right }) => [text,
    lo === null ? 'Unbounded below' : `${formatValue(lo, d.y.unit)} · ${left ? 'included' : 'excluded'}`,
    hi === null ? 'Unbounded above' : `${formatValue(hi, d.y.unit)} · ${right ? 'included' : 'excluded'}`,
  ])));
  return { spec: { axis: d.y, title: d.title, points, bands }, alt, diagnostics: [] };
}

export function render({ axis: scaleAxis, title, points, bands }) {
  const bounds = padded([...points.map(p => p.value), ...bands.flatMap(({ lo, hi }) => [lo, hi].filter(x => x !== null))], .20);
  return figure(w => {
    const l = 24, r = w - 24, y = 58 + bands.length * 38, x = linearScale(bounds, [l, r]);
    const onAxis = bands.map(({lo,hi,left,right},i) => {
      const a=lo===null?l:x(lo), b=hi===null?r:x(hi);
      const track=y-3-7*i;
      const end=(value,closed,p,direction) => value===null ? arrow([p+8*direction,track],[p,track],paint(),'none',2,5) :
        dot(p,track,2.4,paint(),closed ? paint() : 'var(--va-paper)');
      return line([a,track],[b,track],paint(),i ? '6 3' : 'none',2.5)+end(lo,left,a,1)+end(hi,right,b,-1);
    }).join('');
    const bodies = bands.map(({ text, lo, hi, left, right }, i) => {
      const yy = 27 + i * 38, a = [lo === null ? l : x(lo), yy], b = [hi === null ? r : x(hi), yy];
      const heads = [[a, lo, left, b], [b, hi, right, a]].map(([p, v, closed, other]) => v === null ?
        arrow([p[0] + Math.sign(other[0] - p[0]) * 12, yy], p, paint(), 'none', 2.5) : dot(...p, 4.5, paint(), closed ? paint() : 'var(--va-paper)'));
      return `<path d="M${a[0]} ${y}V${yy}H${b[0]}V${y}" fill="none" stroke="var(--va-rule)" stroke-dasharray="3 4"/>` + line(a, b, paint(), i ? '6 3' : 'none', 2.5) + heads.join('') + `<text x="${(a[0] + b[0]) / 2}" y="${yy - 10}" text-anchor="middle">${escape(text)}</text>`;
    }).join('');
    const labels = labelMarks(points.map((p, i) => ({ x: x(p.value), y: y + 39 + (i % 2) * 23, label: p.label, position: formatValue(p.value, scaleAxis.unit) })), w, y + 92, {
      obstacles: [{ x: 0, y: 0, width: w, height: y+24 }], gap: 7,
    });
    return { h: y + 92, key: labels.key, body: bodies + onAxis +
      `<g transform="translate(${l} ${y})">${axis(v => x(v) - l, ticks(bounds, w < 400 ? 5 : 8), { length: r - l })}</g>` +
      points.map((p, i) => line([x(p.value), y + 39 + (i % 2) * 23], [x(p.value), y], 'var(--va-rule)', 'none', 1) + dot(x(p.value), y, 4)).join('') + labels.body };
  }, { before: meta(axisName(scaleAxis), title) });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'How cold is cold enough?', prompt: 'For a first unit on weather, distinguish the freezing threshold from temperatures strictly below it.',
    passage: 'A thermometer reads −6 °C at dawn, 0 °C at freezing and 4 °C at noon. The alert covers (−∞, 0) °C.',
    names: [['Dawn', 'An early reading'], ['Freezing', 'The threshold reading'], ['Noon', 'The later reading']], claims: { alert: '(-∞, 0)' },
    components: [['readings', 'Weather readings', [-6, 0, 4]]], unit: '°C', measure: 'Temperature', fields: { dataset: 'readings', intervals: ['alert'] } }),
  spaceExample(id, 'advanced', { caption: 'Pitches accepted by three section tests', prompt: 'For students in a university music acoustics lab, compare the boundary conventions before classifying the recorded tunings.',
    passage: 'Signed offsets in cents: Alto −12, Tenor −5, Reference 0, Bass 5 and Soprano 13. Test intervals are [-12, -3), [-5, 5], and (3, 15].',
    names: [['Alto', 'Measured alto offset'], ['Tenor', 'Measured tenor offset'], ['Reference', 'Unshifted pitch'], ['Bass', 'Measured bass offset'], ['Soprano', 'Measured soprano offset']],
    claims: { a: '[-12, -3)', b: '[-5, 5]', c: '(3, 15]' }, components: [['readings', 'Section recordings', [-12, -5, 0, 5, 13]]],
    unit: 'cents', measure: 'Pitch offset', fields: { dataset: 'readings', intervals: ['a', 'b', 'c'] } }),
];
