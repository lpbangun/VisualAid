import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axisName, formatValue } from '../../drawing.mjs';
import { compileExpression, evaluateExpression, marchingSquares, sampleGrid } from '../../expr/index.mjs';
import { bind } from '../../expr/expression.mjs';
import { interval } from '../../expr/interval.mjs';
import { closeTo, domainField, inside, numeric, orderedDomain } from '../../lib/space/data.mjs';
import { chunks, formula, take } from '../../lib/space/curves.mjs';
import { chart, d, keyList, mark, ink, num, partsFigure, partsStyles, mid, placeLabels } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { mathExpression } from '../../lib/space/math.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'contour';
export const schema = object({
  formula: identifier, xDomain: domainField, yDomain: domainField, yAxis: identifier,
  datasets: { ...list(identifier, 2, 4), description: 'Aligned numeric transects, each titled with its numeric y position (e.g. 0 or -1.5).' },
  levels: { ...list({ type: 'number', minimum: -1e12, maximum: 1e12 }, 1, 8), description: 'Increasing display levels (not asserted measurements).' },
});
export const styles = partsStyles(id)+`
[data-va-kind="contour"] .pa-contour-level {font-weight:650;paint-order:stroke;stroke:var(--va-paper-2);stroke-width:7px;stroke-linejoin:round;}
[data-va-kind="contour"] .pa-host .pa-contour-level[data-va-key-focused] {outline:none;}
[data-va-kind="contour"] .pa-formulas, [data-va-kind="contour"] .pa-layout > .pa-key {justify-content:center;}
`;
export const fallback = ({ datasets, yAxis }) => ({ datasets, rowAxis: yAxis });

export function compile({ datasets, formula: claim, xDomain, yDomain, yAxis, levels }, ctx) {
  orderedDomain(xDomain, '/fields/xDomain');
  orderedDomain(yDomain, '/fields/yDomain');
  requireAt(levels.every((level, i) => i === 0 || level > levels[i - 1]), '/fields/levels', 'Order the isoline values from smallest to largest.');
  const f = formula(ctx, claim, '/fields/formula', ['x', 'y']);
  const d = datasets.map((id, i) => numeric(id, ctx, `/fields/datasets/${i}`)), [first] = d;
  const x = first.x, y = { label: ctx.claim(yAxis, '/fields/yAxis'), unit: x.unit }, z = first.y;
  const transects = d.map((dataset, i) => {
    const at = `/fields/datasets/${i}`, loc = Number(dataset.title);
    requireAt(/^-?\d+(?:\.\d+)?$/.test(dataset.title) && inside(loc, yDomain), at, 'Name the transect by its numeric y coordinate inside the window.');
    requireAt(dataset.x.label === x.label && dataset.x.unit === x.unit && dataset.y.label === z.label && dataset.y.unit === z.unit &&
      dataset.rows.length === first.rows.length && dataset.rows.every((r, j) => r.x === first.rows[j].x), at, 'Use matching x coordinates and axis metadata.');
    for (const r of dataset.rows) {
      const checked = evaluateExpression(f.program, { variables: { x: r.x, y: loc } });
      requireAt(inside(r.x, xDomain) && checked.ok && closeTo(checked.value, r.y), at, 'Transect values must match the expression inside the window.');
    }
    return loc;
  });
  requireAt(transects.every((v, i) => !i || transects[i - 1] < v), '/fields/datasets', 'Order the named transects numerically by y.');
  const { grid } = take(sampleGrid(f.program, { xDomain, yDomain, xCount: 15, yCount: 15 }), '/fields/xDomain');
  const { contours } = take(marchingSquares(grid, levels), '/fields/levels');
  // Grid plus flattened edge coordinates stay within the registry budget.
  // Bound pathological contour density rather than silently discarding edges.
  requireAt(contours.reduce((sum, c) => sum + c.segments.length, 0) <= 420, '/fields/levels', 'These levels make too many contour edges for one figure.', { code: 'contour-density', repair: 'Choose fewer levels or a narrower domain.' });
  const lines = contours.map(({ level, segments }) => ({ level, parts: chunks(segments.flat(2), 96) }));
  const title = `${axisName(z)} = ${f.text}`;
  const holeCount = grid.values.flat().filter(v => v === null).length;
  const alt = [paragraph(`${title}. Horizontal: ${axisName(x)}. Vertical: ${axisName(y)}. Contours are approximate level lines from grid samples; cells with undefined corners are skipped.`),
    table(['Requested level', 'Isoline present'], lines.map(c => [formatValue(c.level, z.unit), c.parts.length ? 'Yes' : 'No'])),
    paragraph('Grid samples:'),
    ...chunks(grid.values.flatMap((row, j) => row.map((v, i) => [String(grid.xs[i]), String(grid.ys[j]), v === null ? 'Undefined' : String(v)])))
      .map(rows => table([axisName(x), axisName(y), axisName(z)], rows)),
    paragraph('Source transects:'),
    ...chunks(d.flatMap((d, i) => d.rows.map(r => [String(r.x), String(transects[i]), formatValue(r.y, z.unit)])))
      .map(rows => table([axisName(x), axisName(y), axisName(z)], rows)),
  ];
  return { spec: { x, y, z, xDomain, yDomain, lines, title, formula: f.text, holeCount }, alt, diagnostics: [] };
}

// Dash patterns must continue through marching-square boundaries. A new
// SVG subpath at every cell restarts the dash and can make the curve solid.
function joinIsoline(segments) {
  const key=p=>p.join(' '), adjacency=new Map();
  for (const [i,pair] of segments.entries()) for (const p of pair) {
    const k=key(p);
    if (!adjacency.has(k)) adjacency.set(k,[]);
    adjacency.get(k).push(i);
  }
  const used=new Set(), paths=[];
  const follow=start=>{
    let at=start, path=`M${at}`;
    while (true) {
      const i=adjacency.get(at).find(i=>!used.has(i));
      if (i===undefined) break;
      used.add(i);
      const [a,b]=segments[i].map(key);
      at=at===a?b:a;
      path+=`L${at}`;
      if (adjacency.get(at).length!==2 || at===start) break;
    }
    if (path.includes('L')) paths.push(path);
  };
  for (const [at,list] of adjacency) if (list.length!==2) for (const i of list) if (!used.has(i)) follow(at);
  for (const [i,[start]] of segments.entries()) if (!used.has(i)) follow(key(start));
  return paths.join('');
}

export function render({ x, y, z, xDomain, yDomain, title, formula, lines, holeCount }) {
  // A dense display grid removes faceting without replacing the source
  // transects or pretending that the contours are measurements. Retain the
  // audited coarse path if the evaluator cannot certify the whole window.
  const program = formula && compileExpression(formula, { variables: ['x','y'] }).program;
  const continuous = program && Array.isArray(interval(bind(program, {}, {}, ['x','y']), [xDomain,yDomain]));
  const levels = lines.filter(line => line.parts.length).map(line => line.level);
  const dense = continuous && levels.length ? sampleGrid(program, { xDomain, yDomain, xCount: 81, yCount: 81 }) : null;
  const contours = dense?.ok && marchingSquares(dense.grid, levels);
  const byLevel = new Map((contours?.contours ?? []).filter(o => o.segments.length).map(o => [o.level,o.segments]));
  const signed=levels.some(level=>level<0)&&levels.some(level=>level>0);
  return partsFigure(w=>{
    const p=chart(w,xDomain,yDomain,{equal:true,grid:false,xTitle:axisName(x),yTitle:axisName(y),h:w<400?302:438});
    const key=[], labels=[];
    const art=lines.map(({level,parts},i)=>{
      const flat=parts.flat();
      const segments=byLevel.get(level)??Array.from({length:flat.length/4},(_,j)=>[flat.slice(j*4,j*4+2),flat.slice(j*4+2,j*4+4)]);
      if (!segments.length) { key.push({key:`missing-${i}`,name:`${formatValue(level,z.unit)} not traced`});return ''; }
      const ps=segments.map(pair=>pair.map(a=>p.pos(...a)));
      const hue=signed&&level<0?'magenta':'blue';
      const magnitude=(signed?Math.abs(level)/Math.max(...levels.map(Math.abs)):i/Math.max(1,levels.length-1));
      const shade=level===0&&signed?'var(--va-ink-2)':magnitude>.60?ink(hue):mark(hue);
      const width=2+0.8*magnitude, dash=level===0&&signed?'none':(signed?magnitude>.6?'9 4':'3 4':['none','8 4','2 5','12 4 2 4'][i%4]);
      const name=formatValue(num(level),z.unit);
      key.push({key:i,name,icon:`<svg aria-hidden="true" width="28" height="12" viewBox="0 0 28 12"><path stroke="${shade}" stroke-width="${width}" stroke-dasharray="${dash}" d="M1 6H27"/></svg>`});
      const anchor=Math.round((.27+.46*(i%2))*(ps.length-1)), xy=mid(...ps[anchor]);
      labels.push({key:i,xy,name,traceAnchor:true,cls:'pa-contour-level',offsets:[[0,5]]});
      const trace={axes:[[x.label,x.unit],[y.label,y.unit],[z.label,z.unit]], segments:segments.map((pair,j)=>pair.map(([x,y],k)=>[...ps[j][k],x,y,level]))};
      return d(`<path class="pa-mark" data-level="${level}" d="${joinIsoline(ps)}" stroke="${shade}" stroke-width="${width}" stroke-dasharray="${dash}" fill="none"/>`,i,xy,'Contour',[[z.label,num(level),z.unit]],{hue,geometry:'stroke',trace});
    }).join('');
    const direct=placeLabels(w,p.h,labels,{limits:[p.l+5,p.t+5,p.r-5,p.b-5]});
    return {h:p.h,body:p.frame+art+direct.body,top:keyList(key),keys:holeCount?`<p class="pa-key">${holeCount} undefined samples</p>`:''};
  },{title,before:program?`<div class="pa-formulas">${mathExpression(program,'z')}</div>`:''});
}

const axis = (label, unit = '1') => ({ label, unit });
export const examples = [
  spaceExample(id, 'introductory', { caption: 'Walk around a small circular hill', prompt: 'For an introductory map-reading class, draw lines of equal elevation for this simple hill and show where the terrain rises fastest.',
    passage: 'On a toy map in metres east and north, height is 12−x²−y². The map spans [−3, 3] on either axis. Draw height levels 4, 8 and 11 metres. Two source transects are y=0 and y=2.',
    claims: { f: '12-x^2-y^2', y: 'North' }, numeric: [
      ['south', '0', axis('East', 'm'), axis('Elevation', 'm'), [[-2, 8], [0, 12], [2, 8]]],
      ['north', '2', axis('East', 'm'), axis('Elevation', 'm'), [[-2, 4], [0, 8], [2, 4]]],
    ], fields: { formula: 'f', xDomain: [-3, 3], yDomain: [-3, 3], yAxis: 'y', datasets: ['south', 'north'], levels: [4, 8, 11] } }),
  spaceExample(id, 'advanced', { caption: 'A saddle in a two-response energy model', prompt: 'For a university optimization class, distinguish opposite signs and trace the intersecting zero-level branches through the saddle.',
    passage: 'A dimensionless toy energy model is x²−y² for inputs from −3 to 3. Plot levels −4, −2, 0, 2 and 4. Checked transects run at y=−2, −1, 0 and 2.',
    claims: { f: 'x^2-y^2', y: 'Input y' }, numeric: [
      ['row-a', '-2', axis('Input x'), axis('Energy score'), [[-2, 0], [-1, -3], [0, -4], [1, -3], [2, 0]]],
      ['row-b', '-1', axis('Input x'), axis('Energy score'), [[-2, 3], [-1, 0], [0, -1], [1, 0], [2, 3]]],
      ['row-c', '0', axis('Input x'), axis('Energy score'), [[-2, 4], [-1, 1], [0, 0], [1, 1], [2, 4]]],
      ['row-d', '2', axis('Input x'), axis('Energy score'), [[-2, 0], [-1, -3], [0, -4], [1, -3], [2, 0]]],
    ], fields: { formula: 'f', xDomain: [-3, 3], yDomain: [-3, 3], yAxis: 'y', datasets: ['row-a', 'row-b', 'row-c', 'row-d'], levels: [-4, -2, 0, 2, 4] } }),
];
