// World space is right-handed, Z up. Model positions are diagram coordinates,
// not physical measurements. The plots normalize each measured axis separately.
import { requireAt } from '../../contracts.mjs';

export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
export const normal = ([a, b, c]) => {
  const n = cross(sub(b, a), sub(c, a));
  return n.map(v => v / (Math.hypot(...n) || 1));
};
export const light = [-0.36, -0.48, 0.8];
export const daylight = vertices => Math.max(0, dot(normal(vertices), light));

// Simple concave outlines are allowed; self intersections, zero-length edges,
// and collinear consecutive vertices are not. Ear clipping gives solid caps.
export function triangulate(outline, path) {
  const turn = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  const eps = 1e-10;
  const on = (v, p, q) => v.every((n,i) => n >= Math.min(p[i],q[i]) - eps && n <= Math.max(p[i],q[i]) + eps);
  const intersects = (a,b,c,d) => {
    const turns = [turn(a,b,c), turn(a,b,d), turn(c,d,a), turn(c,d,b)];
    const [i,j,k,l] = turns.map(n => Math.abs(n) <= eps ? 0 : Math.sign(n));
    return i*j < 0 && k*l < 0 || (!i && on(c,a,b)) || (!j && on(d,a,b)) || (!k && on(a,c,d)) || (!l && on(b,c,d));
  };
  const n = outline.length, next = i => (i + 1) % n;
  const area = outline.reduce((sum, [x,y], i) => sum + x*outline[next(i)][1] - y*outline[next(i)][0], 0);
  requireAt(Math.abs(area) > eps && outline.every((a,i) => Math.abs(turn(outline[(i+n-1)%n],a,outline[next(i)])) > eps &&
    outline.every((c,j) => j <= i+1 || i === 0 && j === n-1 || !intersects(a,outline[next(i)],c,outline[next(j)]))),
  path, 'Use a simple outline with distinct, non-collinear corners.', { code: 'geometry-conflict', repair: 'Remove crossings, duplicate points and redundant straight-edge vertices.' });
  const ring = outline.map((_,i) => i);
  if (area < 0) ring.reverse();
  const left = [...ring], caps = [];
  while (left.length > 3) {
    const ear = left.findIndex((b,i) => {
      const a = left.at(i-1), c = left[(i+1)%left.length];
      const [p,q,r] = [a,b,c].map(j => outline[j]);
      return turn(p,q,r) > eps && !left.some(j => j !== a && j !== b && j !== c &&
        turn(p,q,outline[j]) >= -eps && turn(q,r,outline[j]) >= -eps && turn(r,p,outline[j]) >= -eps);
    });
    requireAt(ear >= 0, path, 'Cannot triangulate this outline at drawing precision.', { code: 'geometry-conflict' });
    caps.push([left.at(ear-1), left[ear], left[(ear+1)%left.length]]);
    left.splice(ear, 1);
  }
  return { ring, caps: [...caps,left] };
}

// A vertical extrusion shared by boxes, cylinders and polygonal outlines.
export function solid(part) {
  const { at: [x,y,z], turn = 0 } = part, angle = turn * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  let ring, caps, height;
  if (part.shape === 'box') {
    const [w,d,h] = part.size;
    ring = [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]; height = h;
  } else if (part.shape === 'cylinder') {
    ring = Array.from({ length: 20 }, (_, i) => {
      const a = i * Math.PI / 10;
      return [Math.cos(a)*part.radius,Math.sin(a)*part.radius];
    });
    height = part.height;
  } else {
    ring = part.ring.map(i => part.outline[i]);
    caps = part.caps.map(t => t.map(i => part.ring.indexOf(i)));
    height = part.height;
  }
  caps ??= ring.slice(2).map((_,i) => [0,i+1,i+2]);
  const layer = h => ring.map(([u,v]) => [x + c*u-s*v,y + s*u+c*v,z+h]);
  const bottom = layer(-height/2), top = layer(height/2);
  const sides = bottom.map((p,i) => {
    const j = (i+1)%bottom.length;
    const vertices = [p,bottom[j],top[j],top[i]];
    return { vertices, triangles: [[vertices[0],vertices[1],vertices[2]], [vertices[0],vertices[2],vertices[3]]], seam: part.shape !== 'cylinder' };
  });
  const faces = [
    ...sides,
    { vertices: top, triangles: caps.map(t => t.map(i => top[i])), seam: true },
    { vertices: [...bottom].reverse(), triangles: caps.map(t => [...t].reverse().map(i => bottom[i])), seam: true },
  ];
  return { faces, anchor: part.labelAt ?? [x,y,z+height/2], anchorCenter: part.labelAt ?? part.at };
}

export function fit(vertices) {
  const center = [0,1,2].map(i => {
    const axis = vertices.map(v => v[i]);
    return (Math.min(...axis) + Math.max(...axis))/2;
  });
  return { center, radius: Math.max(0.001, ...vertices.map(v => Math.hypot(...sub(v,center)))) };
}

export function makeScene(yaw = -.97, pitch = .61) {
  return { yaw, pitch, faces: [], lines: [], points: [], labels: [] };
}

export function addAxes(scene, axes, box, { floorOffset = 0, boxFrame = false } = {}) {
  const [w,d,h] = box, floor = -h/2 - floorOffset;
  const origin = [-w/2,-d/2,floor], endX = [w/2,-d/2,floor], endY = [w/2,d/2,floor], endZ = [-w/2,-d/2,h/2];
  const line = (a,b,type='axis') => scene.lines.push({ vertices: [a,b], type });
  [ [origin,endX], [endX,endY], [origin,endZ] ].forEach(([a,b]) => line(a,b));
  line(endY,[-w/2,d/2,floor],'grid'); line([-w/2,d/2,floor],origin,'grid');
  if (boxFrame) {
    const corners = [origin,endX,endY,[-w/2,d/2,floor]];
    const top = corners.map(([x,y]) => [x,y,h/2]);
    top.forEach((p,i) => {
      line(p, top[(i+1)%4], 'grid');
      if (i !== 0) line(corners[i], p, 'grid');
    });
  }
  const names = ['x','y','z'];
  const anchor = (i,t) => i === 0 ? mix(origin,endX,t) : i === 1 ? mix(endX,endY,t) : mix([-w/2,-d/2,-h/2],endZ,t);
  const offset = [[0,-.085,0],[.085,0,0],[-.085,0,0]];
  axes.forEach(({ domain: [min,max], ticks },i) => {
    const name = anchor(i,1);
    const along = i === 0 ? [0,-.24,0] : i === 1 ? [.24,0,0] : [-.25,0,.1];
    scene.labels.push({ p: name.map((v,j) => v + along[j]), text: names[i], kind: 'axis' });
    ticks.forEach((v,j) => {
      const p = anchor(i,(v-min)/(max-min)), q = p.map((value,k) => value+offset[i][k]);
      line(p,q);
      if (i < 2 && j > 0 && j < ticks.length-1) line(p, i === 0 ? [p[0],d/2,floor] : [-w/2,p[1],floor], 'grid');
      scene.labels.push({ p: q, text: displayNumber(v), kind: 'tick', axis: i, from: p });
    });
  });
  return floor;
}

// 1–2–5 ticks, with a padded domain for coincident measurements.
export function niceAxis(min, max, exact = false) {
  if (min === max) {
    const pad = Math.max(Math.abs(min)/5, 1e-6);
    min -= pad; max += pad;
  }
  const target = (max-min)/4;
  const base = 10**Math.floor(Math.log10(target));
  const step = ([1,2,5,10].find(k => k*base >= target) ?? 10)*base;
  const lo = (exact ? Math.ceil : Math.floor)(min/step + 1e-10 * (exact ? -1 : 1));
  const hi = (exact ? Math.floor : Math.ceil)(max/step + 1e-10 * (exact ? 1 : -1));
  const ticks = Array.from({length: hi-lo+1}, (_,i) => Number(((lo+i)*step).toPrecision(12)));
  return { domain: exact ? [min,max] : [Math.min(min,ticks[0]), Math.max(max,ticks.at(-1))], ticks };
}

export const displayNumber = value => String(Number(value.toPrecision(8))).replace('-', '−');
export const normalize = (value, axis, size) => ((value-axis.domain[0])/(axis.domain[1]-axis.domain[0])-.5)*size;
