import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { bindEdge, componentPair, edgeField, numeric, pairedPlane, pointIndex, pointsAlt, tuple } from '../../lib/space/data.mjs';
import { arrow, n, paint, stylesFor, tint } from '../../lib/space/figure.mjs';
import { plotPoints } from '../../lib/space/points.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'embedding-plot';
const cluster = object({ group: identifier, members: list(identifier, 2, 16) });
const analogy = object({ pairs: list(edgeField, 2, 2), claim: identifier });
export const schema = object({ datasets: componentPair, clusters: list(cluster, 2, 4), analogy,
  planes: { ...list(identifier, 1, 4), description: 'Alternatively, one named numeric X/Y dataset per group, with an entity at every point.' },
}, []);
export const fallback = ({ datasets, planes }) => ({ datasets: datasets ?? planes });
export const styles = stylesFor(id);

function compilePlanes(planes, ctx) {
  const seen = new Set(), labels = new Set(), points = [], groups = [];
  let x, y;
  for (const [i, id] of planes.entries()) {
    const at = `/fields/planes/${i}`, d = numeric(id, ctx, at);
    x ??= d.x; y ??= d.y;
    requireAt(d.x.label === x.label && d.x.unit === x.unit && d.y.label === y.label && d.y.unit === y.unit,
      at, 'Use identical axes for all projected datasets.');
    requireAt(!labels.has(d.title), at, 'Each group needs a distinct title.');
    labels.add(d.title);
    const indexes = d.rows.map(({ x, y, object }) => {
      requireAt(object && !seen.has(object.id), at, 'Bind a distinct named entity at each point.');
      seen.add(object.id);
      return points.push({ ...object, x, y }) - 1;
    });
    groups.push({ label: d.title, note: '', indexes });
  }
  const data = { x, y, points };
  return { spec: { ...data, groups, compare: null }, alt: [pointsAlt(data), table(['Group', 'Members'],
    groups.map(g => [g.label, g.indexes.map(i => points[i].label).join(', ')]))], diagnostics: [] };
}

export function compile({ datasets, clusters = [], analogy, planes }, ctx) {
  requireAt(!!datasets !== !!planes && (!planes || (!clusters.length && !analogy)), '/fields',
    'Choose component datasets with optional clusters/analogy, or numeric group datasets.');
  if (planes) return compilePlanes(planes, ctx);
  const data = pairedPlane(datasets, ctx), { points } = data;
  const assigned = new Set(), identities = new Set();
  const groups = clusters.map(({ group, members }, i) => {
    const at = `/fields/clusters/${i}`, entity = ctx.entity(group, `${at}/group`);
    requireAt(!identities.has(entity.label), `${at}/group`, 'Give clusters distinct names.');
    identities.add(entity.label);
    const indexes = members.map((member, j) => {
      const path = `${at}/members/${j}`, index = pointIndex(points, member, path);
      requireAt(!assigned.has(index), path, 'Each point can belong to only one shown cluster.');
      assigned.add(index);
      return index;
    });
    return { label: entity.label, note: entity.description, indexes };
  });
  const compare = analogy ? { note: ctx.claim(analogy.claim, '/fields/analogy/claim'), pairs: analogy.pairs.map((pair, i) => bindEdge(pair, points, ctx, `/fields/analogy/pairs/${i}`)) } : null;
  if (compare) requireAt(new Set(compare.pairs.flatMap(e => [e.from, e.to])).size === 4, '/fields/analogy/pairs', 'An analogy compares two distinct ordered pairs.');
  const alt = [pointsAlt(data)];
  if (groups.length) alt.push(table(['Cluster', 'Members', 'Description'], groups.map(g => [g.label, g.indexes.map(i => points[i].label).join(', '), g.note])));
  if (compare) alt.push(paragraph(compare.note), table(['Analogy direction', 'Change', 'Note'], compare.pairs.map(e => {
    const a = points[e.from], b = points[e.to];
    return [`${a.label} → ${b.label}`, tuple(b.x - a.x, b.y - a.y), e.note || '—'];
  })));
  return { spec: { ...data, groups, compare }, alt, diagnostics: [] };
}

function envelope(ps, p) {
  const xs = ps.map(q => q[0]), ys = ps.map(q => q[1]);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const rx = Math.max(15, ...xs.map(v => Math.abs(v - x) * 1.47 + 10));
  const ry = Math.max(15, ...ys.map(v => Math.abs(v - y) * 1.47 + 10));
  return { x, y, rx, ry, anchorY: Math.max(p.t + 6, y - ry + 2) };
}

export function render(spec, { hue }) {
  const { points, groups, compare } = spec;
  const ungrouped = points.some((_, i) => !groups.some(g => g.indexes.includes(i)));
  const separate = groups.length > 0 && ungrouped && groups.length < 4;
  // The four-hue checked set includes teal, so even a two-cluster plot
  // starts with its family hue without using an unchecked pair.
  const colors = seriesHues(hue.id, 4, { scatter: true }).slice(0, Math.max(1, groups.length + Number(separate)));
  return plotPoints(spec, {
    title: 'Projected coordinates', grid: false, equal: spec.x.unit === spec.y.unit,
    pointHues: points.map((_, i) => colors[groups.findIndex(g => g.indexes.includes(i))] ?? (separate ? colors[groups.length] : groups.length ? null : colors[0])),
    back: (p, ps) => p.clip(groups.map((g, i) => {
      const { x, y, rx, ry } = envelope(g.indexes.map(i => ps[i]), p), h = colors[i];
      return `<ellipse class="space-mark" cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${tint(h)}" stroke="${paint(h)}" stroke-dasharray="${lineStyle(h)}" stroke-width="1.5"/>`;
    }).join('')) + (compare ? compare.pairs.map(({ from, to }, i) => {
      const a = ps[from], b = ps[to], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = fraction => a.map((x, j) => n(x + (b[j] - x) * fraction));
      const trim = d > 24 ? 8 / d : 0;
      return arrow(at(trim), at(1 - trim), 'var(--va-ink)', i ? '4 4' : 'none', 1.9);
    }).join('') : ''),
    groupLabels: (p, ps) => groups.map(g => {
      const box = envelope(g.indexes.map(i => ps[i]), p);
      return { x: box.x, y: box.anchorY, label: g.label };
    }),
    keys: [...groups.map((g, i) => ({ label: g.label, icon: marker(colors[i], { size: 13 }), detail: `${g.indexes.map(i => points[i].label).join(', ')}. ${g.note}` })),
      ...(compare ? [{ label: 'Analogy', detail: `${compare.pairs.map(e => `${points[e.from].label} → ${points[e.to].label}${e.note ? ` (${e.note})` : ''}`).join(' and ')}. ${compare.note}` }] : [])],
  });
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'Word pairs move in a similar direction', prompt: 'For a first NLP lesson, use these toy coordinates to show which words are close and compare the two ordered offsets. Do not imply these are measured model outputs.',
    passage: 'A toy two-axis embedding places boy (−3,−1), girl (−3,1), man (2,−1), woman (2,1). The first pair clusters together, as does the second. Compare boy → girl with man → woman.',
    names: [['boy', 'Toy point for boy'], ['girl', 'Toy point for girl'], ['man', 'Toy point for man'], ['woman', 'Toy point for woman']],
    extra: [['Children', 'The two child words'], ['Adults', 'The two adult words']], claims: { analogy: 'The two ordered pairs have the same projected offset in this toy embedding.' },
    components: [['x', 'Axis 1', [-3, -3, 2, 2]], ['y', 'Axis 2', [-1, 1, -1, 1]]], fields: { datasets: ['x', 'y'],
      clusters: [{ group: 'group-1', members: ['point-1', 'point-2'] }, { group: 'group-2', members: ['point-3', 'point-4'] }],
      analogy: { claim: 'analogy', pairs: [{ from: 'point-1', to: 'point-2' }, { from: 'point-3', to: 'point-4' }] } } }),
  spaceExample(id, 'advanced', { caption: 'Parallel progressions in a timbre projection', prompt: 'In a university music information retrieval class, compare two dynamics progressions in a mock timbre projection; keep the bowed samples as a third reference group.',
    passage: 'Toy projection: muted horn (−5,−3), open horn (−4,0), hard horn (−3,3); soft flute (0,−3), open flute (1,0), hard flute (2,3); viola (5,−1), cello (5,2). Compare muted → hard horn with soft → hard flute.',
    names: [['Horn 1', 'Muted brass sample'], ['Horn 2', 'Unmuted brass sample'], ['Horn 3', 'Hard attack brass sample'], ['Flute 1', 'Soft attack woodwind sample'], ['Flute 2', 'Open woodwind sample'], ['Flute 3', 'Hard attack woodwind sample'], ['Viola', 'First bowed sample'], ['Cello', 'Second bowed sample']],
    extra: [['Brass', 'Three horn samples'], ['Woodwind', 'Three flute samples'], ['Bowed', 'Two strings']], claims: { analogy: 'Muted to hard horn and soft to hard flute have the same offset in the mock projection.' },
    components: [['x', 'Axis 1', [-5, -4, -3, 0, 1, 2, 5, 5]], ['y', 'Axis 2', [-3, 0, 3, -3, 0, 3, -1, 2]]], fields: { datasets: ['x', 'y'],
      clusters: [{ group: 'group-1', members: ['point-1', 'point-2', 'point-3'] }, { group: 'group-2', members: ['point-4', 'point-5', 'point-6'] }, { group: 'group-3', members: ['point-7', 'point-8'] }],
      analogy: { claim: 'analogy', pairs: [{ from: 'point-1', to: 'point-3' }, { from: 'point-4', to: 'point-6' }] } } }),
];
