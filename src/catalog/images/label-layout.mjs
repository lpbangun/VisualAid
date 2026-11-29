const lerp = (a,b,t) => a + (b-a)*t;
const clamp = (v,l,h) => Math.max(l, Math.min(h,v));
const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
const within = (a,b,x) => x >= Math.min(a,b)-1e-7 && x <= Math.max(a,b)+1e-7;
const on = (a,b,c) => Math.abs(cross(a,b,c)) < 1e-7 && within(a[0],b[0],c[0]) && within(a[1],b[1],c[1]);
export function segmentsIntersect([a,b],[c,d]) {
  return on(a,b,c) || on(a,b,d) || on(c,d,a) || on(c,d,b) ||
    (cross(a,b,c)*cross(a,b,d) < 0 && cross(c,d,a)*cross(c,d,b) < 0);
}
export const boxesOverlap = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
export function segmentHitsBox(segment, {x,y,w,h}) {
  const p = [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  return segment.some(([a,b])=>within(x,x+w,a) && within(y,y+h,b)) || p.some((a,i)=>segmentsIntersect(segment,[a,p[(i+1)%4]]));
}

// The closest boundary point to an outside label is visible from that label:
// entering the region earlier would imply a closer boundary point.
export function nearestEdge(point, polygon) {
  let best, distance = Infinity;
  for (const [i, a] of polygon.entries()) {
    const b = polygon[(i + 1) % polygon.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const hit = [a[0] + t * dx, a[1] + t * dy];
    const d = Math.hypot(hit[0] - point[0], hit[1] - point[1]);
    if (d < distance) [best, distance] = [hit, d];
  }
  return best;
}

// The label is set in 14px system UI. These conservative per-character widths
// leave room for typical proportional glyphs and both directions of text.
const measure = text => Array.from(text).reduce((w,c) => w + (/^[ilI1.,'’: ]$/.test(c) ? 5 : /^[MW@%]$/.test(c) ? 14 : /^[A-Z]$/.test(c) ? 11 : /^[a-z0-9-]$/.test(c) ? 9 : 14),0);
function wrap(label, max) {
  const lines = [];
  for (let word of label.split(/\s+/u)) {
    if (measure(`${lines.at(-1) ?? ''} ${word}`) <= max && lines.length) { lines[lines.length-1] += ` ${word}`; continue; }
    let letters = Array.from(word);
    while (measure(letters.join('')) > max) {
      let n = 1;
      while (measure(letters.slice(0,n+1).join('')+'‐') <= max) n++;
      lines.push(letters.splice(0,n).join('')+'‐');
    }
    lines.push(letters.join(''));
  }
  return lines;
}

/** A collision-free, source-coordinate-preserving drawing. Candidate leaders
 * are straight from the part to a label outside the raster. On each gutter,
 * part projections and label positions follow the same order. Dense inputs
 * that cannot be routed safely have an explicit unlocated-in-drawing entry. */
export function gutterLayout(marks, width, ratio, heightLimit = Infinity, widthLimit = Infinity, reader = false) {
  const shallow = ratio < .62;
  const outer = width < 370 ? 4 : 8;
  const gutter = reader === 'keyed' ? 37 : width < 370 ? 72 : width < 550 ? 91 : 127;
  const side = reader === 'keyed' || width >= 365 || marks.length >= 6;
  const sideWidth = side ? gutter : 0;
  const w = Math.min(width - 2*(sideWidth+outer), heightLimit/ratio, widthLimit);
  const h = w*ratio, dense = marks.length > 5 && width < 690;
  const band = dense ? 109 : 56;
  const raster = { x:(width-w)/2, y:band, w, h };
  const x0 = raster.x, x1 = x0+w, y0 = band, y1 = y0+h;
  const fullHeight = y1+band;
  const split = Array.from({length:marks.length},()=>[]);
  const sides = ['left','right','top','bottom'];
  const pixel = ([u,v]) => [lerp(x0,x1,u), lerp(y0,y1,v)];
  const regions = marks.map(({geometry:g}) => g?.type === 'polygon' ? g.points.map(pixel) : g?.type === 'box' ?
    [[g.x,g.y],[g.x+g.width,g.y],[g.x+g.width,g.y+g.height],[g.x,g.y+g.height]].map(pixel) : null);
  const obstacles = regions.map(p=>p && Math.abs(p.reduce((sum,[x,y],i)=>{
    const [u,v]=p[(i+1)%p.length]; return sum+x*v-y*u;
  },0))/2 < w*h*.24 ? p : null);
  for (const [i,m] of marks.entries()) {
    const anchor = pixel(m.at), polygon = regions[i];
    for (const edge of sides) {
      const vertical = edge === 'left' || edge === 'right', start = edge === 'left' || edge === 'top';
      if (vertical && !side) continue;
      const maxW = vertical ? sideWidth-13 : Math.min(164, width < 370 ? 102 : 150);
      const lines = reader === 'keyed' ? [String(m.number)] : wrap(m.label,maxW-(reader?8:0));
      const bw = reader === 'keyed' ? 23 : Math.ceil(Math.max(...lines.map(measure))) + (reader ? 16 : 8), bh = lines.length * 17 + 8;
      if ((!vertical && bh > band-8) || bw > width - 2*outer || bh > fullHeight - 2*outer) continue;
      const projected = anchor[vertical ? 1 : 0], size = vertical ? bh : bw;
      const low = outer+size/2, high = (vertical ? fullHeight : width)-outer-size/2;
      // Vary the label along its gutter. Consider both sides of the
      // projection so local crowding doesn't force an opposite-edge label.
      const values = [...new Set([0, .55, -.55, 1, -1, 1.55,-1.55,2.2,-2.2,3,-3].map(d=>clamp(projected+d*(size+5),low,high)))];
      for (const pos of values) for (const track of dense && !vertical ? [0,1] : [0]) {
        const gutterGap = reader === 'keyed' ? 7 : 11;
        const x = vertical ? start ? x0-gutterGap-bw : x1+gutterGap : pos-bw/2;
        const y = vertical ? pos-bh/2 : start ? y0-10-bh-track*(bh+6) : y1+10+track*(bh+6);
        if (x < 0 || y < 0 || x+bw > width || y+bh > fullHeight) continue;
        const box = {x,y,w:bw,h:bh};
        const end = vertical ? [start ? x+bw+4 : x-4,pos] : [pos,start ? y+bh+4 : y-4];
        const startAt = polygon ? nearestEdge(end, polygon) : anchor;
        const segment = [startAt,end];
        const throughPart = reader && obstacles.some((other,j)=>i!==j && other?.some((p,k)=>segmentsIntersect(segment,[p,other[(k+1)%other.length]])));
        const fartherSide = reader && m.preferred && edge !== m.preferred;
        const penalty = (vertical && shallow ? 8 : 0) + (throughPart ? width * 1.5 : 0) + (fartherSide ? width : 0);
        split[i].push({...m,edge,box,lines,projected,pos,index:i,segment,cost:Math.hypot(startAt[0]-end[0],startAt[1]-end[1])+penalty});
      }
    }
    split[i].sort((a,b)=>a.cost-b.cost);
  }
  const consistent = (a,b) => !(a.edge === b.edge && (a.pos-b.pos)*(a.projected-b.projected)<0) &&
    !boxesOverlap({x:a.box.x-3,y:a.box.y-2,w:a.box.w+6,h:a.box.h+4},b.box) && !segmentsIntersect(a.segment,b.segment) &&
    !segmentHitsBox(a.segment,b.box) && !segmentHitsBox(b.segment,a.box) && (!reader ||
      Math.hypot(a.segment[0][0]-b.segment[0][0],a.segment[0][1]-b.segment[0][1]) >= 8);
  // A small bounded beam provides deterministic global trade-offs while keeping
  // rendering predictable (including pathological coincident points).
  const ordered = split.map((choices,index)=>({choices,index})).sort((a,b)=>a.choices.length-b.choices.length ||
    (b.choices[0]?.cost ?? 0) - (a.choices[0]?.cost ?? 0));
  let beam = [{placed:[], skipped:[], score:0}];
  for (const {choices,index} of ordered) {
    const states = [];
    for (const state of beam) {
      for (const next of choices) {
        if (state.placed.every(p=>consistent(next,p))) states.push({placed:[...state.placed,next],skipped:state.skipped,score:state.score+next.cost});
      }
      states.push({...state, skipped:[...state.skipped,index]});
    }
    states.sort((a,b)=>a.skipped.length-b.skipped.length || a.score-b.score);
    beam=states.slice(0,dense ? 72 : 24);
  }
  const best=beam[0];
  const placed=best.placed.sort((a,b)=>a.index-b.index);
  const cropTop=Math.min(y0,...placed.map(a=>a.box.y))-outer;
  const cropBottom=Math.max(y1,...placed.map(a=>a.box.y+a.box.h))+outer;
  return {raster, width, fullHeight, viewportY:cropTop, viewportHeight:cropBottom-cropTop, placed, skipped:best.skipped.map(i=>marks[i])};
}
