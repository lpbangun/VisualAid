import { byId, get, own, path, requireAt } from './validate.mjs';

const EPS = 1e-6;
const identity = [1, 0, 0, 1, 0, 0];
const point = ([a,b,c,d,e,f], [x,y]) => [a*x+c*y+e, b*x+d*y+f];
function compose(m, { move = [0,0], turn = 0, scale = 1 } = {}) {
  const r = turn * Math.PI / 180, cos = Math.cos(r)*scale, sin = Math.sin(r)*scale;
  const [a,b,c,d] = m;
  return [a*cos+c*sin, b*cos+d*sin, -a*sin+c*cos, -b*sin+d*cos, ...point(m, move)];
}
const bounds = points => {
  const x = points.map(p => p[0]), y = points.map(p => p[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
const corners = ([l,t,r,b]) => [[l,t], [r,t], [r,b], [l,b]];
const covers = ([l,t,r,b], [L,T,R,B]) => l <= L+EPS && t <= T+EPS && r >= R-EPS && b >= B-EPS;
const distinct = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]) > EPS;
const geo = (test, at, why, repair) => requireAt(test, at, why, { code: 'geometry-conflict', repair });
function extents(shape, at) {
  if (!shape.points) return [0,0,shape.width,shape.height];
  const pts = shape.points, closed = shape.type === 'polygon';
  geo(!closed || pts.length >= 3, at, 'A polygon needs three points.', 'Add a vertex or use a polyline.');
  const edges = closed ? [...pts, pts[0]] : pts;
  geo(edges.slice(1).every((p,i) => distinct(p,edges[i])), at, 'An edge has no length.', 'Remove coincident consecutive points.');
  if (closed) {
    const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
    const inside = (p,a,b) => covers(bounds([a,b]), [...p,...p]);
    const hit = (a,b,c,d) => {
      const [abC, abD, cdA, cdB] = [cross(a,b,c), cross(a,b,d), cross(c,d,a), cross(c,d,b)];
      return (abC*abD < 0 && cdA*cdB < 0) || [[abC,c,a,b],[abD,d,a,b],[cdA,a,c,d],[cdB,b,c,d]].some(([v,p,q,r]) => Math.abs(v) < EPS && inside(p,q,r));
    };
    const area = pts.reduce((sum,[x,y],i) => sum + x*edges[i+1][1] - y*edges[i+1][0], 0);
    geo(Math.abs(area) > EPS && pts.every((a,i) => pts.every((c,j) => j <= i+1 || (i === 0 && j === pts.length-1) || !hit(a,edges[i+1],c,edges[j+1]))), at,
      'Polygon must enclose a nonzero, simple area.', 'Order vertices around the boundary without crossing edges.');
  }
  return bounds(pts);
}
const coordinate = (b, [x,y]) => [b[0] + x*(b[2]-b[0]), b[1] + y*(b[3]-b[1])];

export function compileScene(v, at, bind, diagnostics) {
  const warn = (code, path, message, repair) => diagnostics.push({code,path,severity:'warning',message,repair});
  const [w,h] = v.size, canvas = [0,0,w,h];
  const objects = byId(v.objects, `${at}/objects`), full = new Map(), stack = new Set();
  const location = new Map(v.objects.map((o,i) => [o.id, `${at}/objects/${i}`]));
  const order = new Map(v.objects.map((o,i) => [o.id, i]));
  const symbols = v.symbols ?? {}, symbolBounds = new Map(Object.entries(symbols).map(([id,g]) => [id, extents(g.shape, path(`${at}/symbols`, id) + '/shape')]));
  const entityIds = new Set(), relationIds = new Set();
  function solve(id, depth = 0) {
    const o = objects.get(id), p = location.get(id);
    geo(!stack.has(id) && depth <= 12, `${p}/parent`, 'Group nesting is cyclic or too deep.', 'Use acyclic parent IDs with at most twelve ancestors.');
    if (full.has(id)) return full.get(id);
    stack.add(id);
    if (o.parent) get(objects, o.parent, `${p}/parent`, 'parent object');
    const parent = o.parent ? solve(o.parent, depth+1) : null;
    geo(!o.parent || order.get(o.parent) < order.get(id), `${p}/parent`, 'A parent must be drawn before its children.', 'Place the parent earlier in objects so its fill cannot hide its children.');
    geo(!parent || parent.level < 12, `${p}/parent`, 'Group nesting is too deep.', 'Use at most twelve ancestors.');
    const matrix = compose(parent?.matrix ?? identity, o.transform);
    const g = o.symbol ? (get(symbolBounds, o.symbol, `${p}/symbol`, 'symbol'), symbols[o.symbol]) : o.geometry;
    const entity = o.entity ? bind.entity(o.entity, `${p}/entity`) : null;
    requireAt(!entity || g, `${p}/entity`, 'A semantic object needs geometry, not an empty group.');
    requireAt(!o.labelAt || entity, `${p}/labelAt`, 'A visible label needs a host entity.');
    if (entity) entityIds.add(o.entity);
    if (o.labelAt) geo(covers(canvas, [...o.labelAt,...o.labelAt]), `${p}/labelAt`, 'Label anchor falls outside the viewport.', 'Move the label anchor inside; inspect actual text bounds in pixels.');
    const local = g ? (o.symbol ? symbolBounds.get(o.symbol) : extents(g.shape, `${p}/geometry/shape`)) : null;
    const vertex = local ? (g.shape.points ?? corners(local)).map(x => point(matrix,x)) : [];
    const outer = local ? bounds(vertex) : null;
    if (outer) geo(covers(canvas,outer), `${p}/transform`, 'Object falls outside the scene viewport.', 'Change its placement, scale, group transform or scene size.');
    const item = { id, parent, level: (parent?.level ?? -1)+1, matrix, entity, local, outer, vertex, labelAt: o.labelAt ?? null,
      role: o.role ?? 'neutral', shape: g?.shape ?? null, anchors: g?.anchors ?? {} };
    full.set(id,item); stack.delete(id); return item;
  }
  const placed = v.objects.map(o => solve(o.id));
  const names = new Map(), counts = new Map();
  for (const o of placed) if (o.entity) {
    const {id,label} = o.entity, firstInstance = !counts.has(id);
    counts.set(id,(counts.get(id) ?? 0)+1);
    if (!o.labelAt) warn('scene-unlabelled-object',`${location.get(o.id)}/labelAt`,
      `Object ${o.id} has no authored label position. A parts list does not locate the shape.`,
      'Add labelAt at a clear position for this object, or remove the entity binding if the mark is decorative.');
    // Only compare model-cleared strings here, never the contents of a protected binding.
    if (!firstInstance || typeof label !== 'string') continue;
    const first = names.get(label);
    if (!first) names.set(label,o);
    else {
      warn('scene-duplicate-name',`${location.get(o.id)}/entity`,`Different entities on ${first.id} and ${o.id} have the same admitted name.`,
        'Ask the brief owner for distinct names if the task depends on telling these entities apart; review the object key in reader preview.');
    }
  }
  const endpoint = (end, entity, p) => {
    const obj = get(full, end.object, `${p}/object`, 'endpoint object');
    requireAt(obj.entity?.id === entity, `${p}/object`, 'Endpoint does not depict the entity in the admitted relationship.', { code: 'relationship-mismatch', repair: 'Use an object bound to the exact source or destination entity.' });
    return obj;
  };
  const anchor = (obj,end,p) => {
    requireAt(end.anchor && own(obj.anchors,end.anchor), `${p}/anchor`, 'Connector needs a named anchor on the endpoint.', { code: 'unknown-anchor', repair: 'Define an anchor in the endpoint geometry or select an existing anchor.' });
    return point(obj.matrix, coordinate(obj.local,obj.anchors[end.anchor]));
  };
  const relations = v.relations.map((d,i) => {
    const p = `${at}/relations/${i}`, r = bind.relation(d.relation, `${p}/relation`);
    requireAt(!relationIds.has(r.id), `${p}/relation`, 'Relationship can be drawn only once per view.'); relationIds.add(r.id);
    const from = endpoint(d.from,r.from,`${p}/from`), to = endpoint(d.to,r.to,`${p}/to`);
    let points = null;
    if (['flow','linked'].includes(r.kind)) {
      points = [anchor(from,d.from,`${p}/from`), ...(d.via ?? []), anchor(to,d.to,`${p}/to`)];
      geo(points.every((x,j) => covers(canvas,[...x,...x]) && (!j || distinct(x,points[j-1]))), `${p}/via`, 'Connector leaves the viewport or contains a zero-length segment.', 'Move waypoints inside the viewport and separate consecutive positions.');
    } else {
      requireAt(!d.from.anchor && !d.to.anchor && !d.via && !d.role, p, 'Spatial assertions use object bounds, not route fields.');
      if (r.kind === 'inside') {
        let ancestor = from.parent;
        while (ancestor && ancestor !== to) ancestor = ancestor.parent;
        const [a,b,c,e,tx,ty] = to.matrix, det = a*e-b*c;
        const inverse = [e/det,-b/det,-c/det,a/det,(c*ty-e*tx)/det,(b*tx-a*ty)/det];
        geo(ancestor && to.shape.type === 'rect' && covers(to.local, bounds(from.vertex.map(x => point(inverse,x)))), p,
          'The inner object must be a contained descendant of the rectangular outer object.', 'Parent the inner shape under the outer rectangle and fit its local bounds within it.');
      }
      if (r.kind === 'above') geo(from.outer[3] <= to.outer[1]+EPS, p, 'Upper and lower object bounds overlap vertically.', 'Place the upper object entirely above the lower object.');
      if (r.kind === 'separate') geo(from.outer[2] < to.outer[0]-EPS || to.outer[2] < from.outer[0]-EPS || from.outer[3] < to.outer[1]-EPS || to.outer[3] < from.outer[1]-EPS,
        p, 'The separate object bounds touch or overlap.', 'Separate their axis-aligned bounds. Route crossings do not imply joins.');
    }
    for (const [side,obj] of [['from',from],['to',to]]) if (!obj.labelAt && counts.get(obj.entity.id)>1) {
      warn('scene-unlabelled-endpoint',`${p}/${side}/object`, `Relationship ${r.id} selects unlabelled instance ${obj.id}; its physical location is unresolved.`,
        'Give that exact object a usable labelAt. If the instances represent different concepts, ask the brief owner to distinguish them.');
    }
    return { ...r, ends:{from:from.id,to:to.id}, points, role: d.role ?? from.role };
  });
  requireAt(placed.some(o => o.shape && o.entity), `${at}/objects`, 'A scene needs at least one evidenced object.');
  return { id: v.id, type: v.type, size: v.size, caption: bind.claim(v.caption,`${at}/caption`), entities: [...entityIds], relationships: [...relationIds],
    objects: placed.filter(o => o.shape).map(({id,matrix,entity,role,shape,labelAt,parent}) => {
      // Projection-only context for browser label review, not a validity or archive rule.
      const ancestors = [];
      for (let p = parent; p; p = p.parent) if (p.entity) ancestors.push(p.id);
      return {id,matrix,entity,role,shape,labelAt,...(labelAt && ancestors.length ? {ancestors} : {})};
    }), relations };
}
