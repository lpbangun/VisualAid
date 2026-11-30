import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName } from '../../drawing.mjs';
import { bindEdge, componentPair, edgeField, numeric, pairedPlane, pointIndex, pointsAlt, tuple } from '../../lib/space/data.mjs';
import { padded } from '../../lib/space/figure.mjs';
import { chart, coord, d, info, keyList, labelledPoints, mark, mid, obstaclesOn, partsFigure, partsStyles, tint, vector } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'embedding-plot';
const cluster = object({ group: identifier, members: list(identifier, 2, 16) });
const analogy = object({ pairs: list(edgeField, 2, 2), claim: identifier });
export const schema = object({ datasets: componentPair, clusters: list(cluster, 2, 4), analogy,
  planes: { ...list(identifier, 1, 4), description: 'Alternatively, one named numeric X/Y dataset per group, with an entity at every point.' },
}, []);
export const fallback = ({ datasets, planes }) => ({ datasets: datasets ?? planes });
export const styles = partsStyles(id);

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

export function render({points,groups,compare,x,y}) {
  const colors=['blue','green','magenta','teal'], dashes=['none','9 5','5 3','1 5'];
  return partsFigure(w=>{
    const p=chart(w,padded(points.map(o=>o.x),.20),padded(points.map(o=>o.y),.24),{xTitle:axisName(x),yTitle:axisName(y),grid:false,h:w<400?365:470});
    const xy=points.map(o=>p.pos(o.x,o.y)), keys=[], obstacles=[], groupOf=points.map((_,i)=>groups.findIndex(g=>g.indexes.includes(i)));
    const hulls=groups.map((g,i)=>{
      const ps=g.indexes.map(k=>xy[k]), hue=colors[i], key=100+i;
      const lo=[Math.min(...ps.map(a=>a[0]))-15,Math.min(...ps.map(a=>a[1]))-16], hi=[Math.max(...ps.map(a=>a[0]))+15,Math.max(...ps.map(a=>a[1]))+16];
      const box=`<rect class="pa-mark" x="${lo[0]}" y="${lo[1]}" width="${hi[0]-lo[0]}" height="${hi[1]-lo[1]}" rx="14" fill="${tint(hue)}" stroke="${mark(hue)}" stroke-width="1.5" stroke-dasharray="${dashes[i]}"/>`;
      const corners=[lo,[hi[0],lo[1]],hi,[lo[0],hi[1]]];
      corners.forEach((a,j)=>obstacles.push(...obstaclesOn(a,corners[(j+1)%4],4)));
      keys.push({key,name:g.label,icon:`<svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><rect x="1" y="1" width="24" height="12" rx="4" fill="${tint(hue)}" stroke="${mark(hue)}" stroke-dasharray="${dashes[i]}"/></svg>`});
      return d(box,key,mid(lo,hi,.5).map((a,j)=>j?a+9:a),g.label,[['Members',g.indexes.map(k=>points[k].label).join(', ')],...info(g.note)],{hue,geometry:'fill',series:i});
    }).join('');
    const arrows=(compare?.pairs??[]).map(({from,to,note},i)=>{
      const a=xy[from],b=xy[to],length=Math.hypot(b[0]-a[0],b[1]-a[1]), trim=Math.min(.22,10/length);
      const key=200+i,hue=colors[groupOf[from]]??'blue',name=`${points[from].label} → ${points[to].label}`;
      obstacles.push(...obstaclesOn(a,b,6));
      keys.push({key,name,icon:`<svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">${vector([1,7],[24,7],hue,dashes[i],7)}</svg>`});
      return d(vector(mid(a,b,trim),mid(a,b,1-trim),hue,dashes[i]),key,mid(a,b,.36),name,[['Offset',coord(points[to].x-points[from].x,points[to].y-points[from].y)],...info(note||compare.note)],{hue,geometry:'stroke'});
    }).join('');
    const offsets=points.map((o,i)=>{
      const pad=24+o.label.length*3.8;
      const side=xy[i][0]<w/2 ? 1 : -1;
      return [[side*pad,5],[-side*pad,5],[0,-27],[0,35],[side*pad,-19],[-side*pad,-19],[side*pad,29],[-side*pad,29],[16,-35],[-16,-35],[16,40],[-16,40]];
    });
    const labels=labelledPoints(p,points,{obstacles,offsets,leaders:true,values:false,pointNotes:false,hues:groupOf.map(i=>colors[i]),groups:groupOf.map(i=>i<0?null:{i,name:groups[i].label})});
    return {h:p.h,body:p.frame+hulls+arrows+labels.body,top:keyList(keys),keys:keyList(labels.keys)};
  },{title:'Projected coordinates'});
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
