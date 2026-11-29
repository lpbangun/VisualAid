import { identifier, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { axisName, formatValue, lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { datasetFallback, tuple } from '../../lib/space/data.mjs';
import { arrow, detailKeys, dot, figure, labelMarks, meta, padded, paint, plane, short, stylesFor, tickObstacle } from '../../lib/space/figure.mjs';
import { bindVectors, vectorAlt, vectorDataField } from '../../lib/space/vectors.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'vector-diagram';
const operation = object({ kind: { enum: ['sum', 'scale', 'rotate'] }, inputs: list(identifier, 1, 2), result: identifier }, ['kind', 'inputs', 'result']);
export const schema = object({ datasets: vectorDataField, operations: list(operation, 1, 4) }, ['datasets']);
export const fallback = datasetFallback;
export const styles = stylesFor(id);

function opFrom({ kind, inputs, result }, vectors, at) {
  const find = (id, path) => {
    const a = vectors.find(v => v.entity === id);
    requireAt(a, path, 'Use a vector in the selected component data.', { code: 'unknown-reference' });
    return a;
  };
  const a = find(inputs[0], `${at}/inputs/0`), c = find(result, `${at}/result`);
  requireAt(!inputs.includes(result) && inputs.length === (kind === 'sum' ? 2 : 1), at, 'Choose distinct operands and result: two inputs for sum, one otherwise.');
  const close = (a, b) => Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(a), Math.abs(b));
  if (kind === 'sum') {
    const b = find(inputs[1], `${at}/inputs/1`);
    requireAt(close(a.u + b.u, c.u) && close(a.v + b.v, c.v), at, 'Result components must equal the component-wise sum.');
    return `${c.label} = ${a.label} + ${b.label}.`;
  }
  requireAt(a.magnitude > 0, at, 'Scale and rotation comparisons need a nonzero input.');
  if (kind === 'scale') {
    const scale = Math.abs(a.u) >= Math.abs(a.v) ? c.u / a.u : c.v / a.v;
    requireAt(close(scale * a.u, c.u) && close(scale * a.v, c.v), at, 'Result components must have a common scale factor.');
    return `${c.label} = ${scale} × ${a.label}.`;
  }
  requireAt(c.magnitude > 0 && close(a.magnitude, c.magnitude), at, 'Rotation preserves a nonzero magnitude.');
  const degrees = Math.atan2(a.u * c.v - a.v * c.u, a.u * c.u + a.v * c.v) * 180 / Math.PI;
  return `${a.label} → ${c.label}: ${Math.abs(degrees)}°${degrees > 0 ? ' counterclockwise' : degrees < 0 ? ' clockwise' : ''}.`;
}

export function compile({ datasets, operations = [] }, ctx) {
  const vectors = bindVectors(datasets, ctx);
  const notes = operations.map((op, i) => opFrom(op, vectors.vectors, `/fields/operations/${i}`));
  const x = vectors.axes[0], y = vectors.axes[1];
  return { spec: { ...vectors, notes }, alt: [paragraph(`${axisName(x)} · ${axisName(y)}`), ...notes.map(paragraph), vectorAlt(vectors)], diagnostics: [] };
}

export function render({ vectors, axes, unit, notes }, { hue }) {
  const hues = vectors.length <= 4 ? seriesHues(hue.id, vectors.length) : [];
  const legend = detailKeys(vectors.length <= 4 ? vectors.map((v, i) => ({ label: v.label, icon: marker(hues[i], { size: 13 }),
    detail: `Tail ${tuple(v.x, v.y)}; components ${formatValue(tuple(v.u, v.v), unit)}; magnitude ${formatValue(v.magnitude, unit)}. ${v.note}`,
  })) : []);
  return figure(w => {
    const p = plane(w, padded(vectors.flatMap(v => [v.x, v.tipX]), .16), padded(vectors.flatMap(v => [v.y, v.tipY]), .2), { equal: true });
    const ends = vectors.map(v => p.pos(v.tipX, v.tipY));
    const marks = vectors.map((v, i) => {
      const start = p.pos(v.x, v.y), h = hues[i];
      const t = ends[i];
      return !v.magnitude ? dot(...start, 4, paint(h), 'var(--va-paper)') : dot(...start, 2, paint(h)) +
        arrow(start, t, paint(h), i === 0 || !h ? 'none' : lineStyle(h), 2.2, 9);
    }).join('');
    const labels = labelMarks(vectors.map((v, i) => ({ x: ends[i][0], y: ends[i][1], label: v.label, position: tuple(v.tipX, v.tipY) })), w, p.h, { obstacles: tickObstacle(p), gap: 8 });
    return { h: p.h, key: labels.key, body: p.frame + marks + labels.body };
  }, { before: meta(axisName(axes[1]), `Horizontal: ${axisName(axes[0])}`), after: notes.map(text => meta(text)).join('') + legend });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'A walk in two moves', prompt: 'For introductory physics, show the two displacements head to tail, then compare the direct route.',
    passage: 'In metres, Walk 1 moves (4,0) from (0,0); Walk 2 moves (0,3) from (4,0); Direct moves (4,3) from (0,0). Direct is Walk 1 plus Walk 2.',
    names: [['Walk 1', 'First displacement'], ['Walk 2', 'Second displacement'], ['Direct', 'Resultant displacement']], unit: 'm', category: 'Vector',
    components: [['dx', 'East', [4, 0, 4]], ['dy', 'North', [0, 3, 3]], ['x', 'Tail east', [0, 4, 0]], ['y', 'Tail north', [0, 0, 0]]],
    fields: { datasets: ['dx', 'dy', 'x', 'y'], operations: [{ kind: 'sum', inputs: ['point-1', 'point-2'], result: 'point-3' }] } }),
  spaceExample(id, 'advanced', { caption: 'Rotate a basis direction, then rescale it', prompt: 'In a robotics lab, separate what rotation changes from what reversing and doubling the vector changes.',
    passage: 'From a shared origin, Heading is (3,1), Turned is (−1,3), and Reversed is (2,−6). Turned rotates Heading counterclockwise; Reversed scales Turned.',
    names: [['Heading', 'Initial reference direction'], ['Turned', 'Quarter turn counterclockwise'], ['Reversed', 'Doubled in the opposite direction']], category: 'Vector',
    components: [['dx', 'Horizontal', [3, -1, 2]], ['dy', 'Vertical', [1, 3, -6]]], fields: { datasets: ['dx', 'dy'], operations: [
      { kind: 'rotate', inputs: ['point-1'], result: 'point-2' }, { kind: 'scale', inputs: ['point-2'], result: 'point-3' },
    ] } }),
];
