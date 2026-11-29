import { axisName, marker } from '../../drawing.mjs';
import { detailKeys, dot, figure, labelMarks, meta, padded, plane, tickObstacle } from './figure.mjs';
import { textOf, tuple } from './data.mjs';

export function plotPoints(spec, { title = '', grid = true, equal = false, back = () => '', groupLabels = () => [], pointHues, keys = [] } = {}) {
  const { x, y, points } = spec;
  return figure(w => {
    const p = plane(w, padded(points.map(o => o.x), .18), padded(points.map(o => o.y), .19), { equal, grid });
    const positions = points.map(o => p.pos(o.x, o.y));
    const names = points.map((o, i) => ({ x: positions[i][0], y: positions[i][1], label: textOf(o, i), position: tuple(o.x, o.y) }));
    const labels = labelMarks([...groupLabels(p, positions), ...names], w, p.h, { obstacles: tickObstacle(p), gap: 7 });
    const cloud = positions.map(([x, y], i) => pointHues?.[i] ? marker(pointHues[i], { size: 12, x: x - 6, y: y - 6 }) : pointHues ? dot(x, y, 4, 'var(--va-ink-3)', 'var(--va-paper)') : dot(x, y)).join('');
    return { h: p.h, key: labels.key, body: p.frame + back(p, positions) + cloud + labels.body };
  }, { before: meta(title || axisName(y), title ? `${axisName(x)} · ${axisName(y)}` : `Horizontal: ${axisName(x)}`), after: detailKeys(keys) });
}