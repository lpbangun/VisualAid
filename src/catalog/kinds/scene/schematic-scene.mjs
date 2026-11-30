import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { bindNotes, bindParts, bindRelations, box, choice, geometry, LIMIT, notesField, point, relationAlt, relationsFallback, relationsField, sceneExample, sceneStyles } from '../../lib/scene/core.mjs';
import { arrow2d, labelName, profileNames, symbol2d, symbolStyles } from '../../lib/scene/symbols2d.mjs';
import { badges, colors, d, info, mark, mid, noteLine, obstaclesOn, plate, sceneKeys, scenePartStyles, stroke, tint } from '../../lib/scene/inspection.mjs';
export { mount } from '../../lib/scene/inspection.mjs';

export const id = 'schematic-scene';
// Boxes are scene coordinates, not measurements. Omit all boxes for a simple keyed arrangement.
const location = point(24, 24);
const partSchema = object({ entity: identifier, box: box(24, 24), shape: choice('rect', 'ellipse'), symbol: choice(...profileNames), labelAt: location }, ['entity']);
const trace = object({ relation: identifier, kind: choice('light-ray', 'flow', 'wire'), points: list(location, 2, 12, false) });
export const schema = object({ parts: list(partSchema, 1, LIMIT), relations: relationsField, traces: list(trace, 1, 18), notes: notesField }, ['parts']);

const right = a => a.x + a.width;
const bottom = a => a.y + a.height;
const separate = (a, b) => right(a) < b.x || right(b) < a.x || bottom(a) < b.y || bottom(b) < a.y;
const inside = (a, b) => a.x >= b.x && a.y >= b.y && right(a) <= right(b) && bottom(a) <= bottom(b) && (a.width < b.width || a.height < b.height);
function defaultBox(i, count) {
  const columns = Math.min(count, count > 8 ? 3 : 2), w = 24 / columns, h = count === 1 ? 12 : 5;
  return { x: (i % columns) * w + 1, y: Math.floor(i / columns) * 6 + 1, width: w - 2, height: h - 1 };
}

export function compile({ parts, relations = [], traces = [], notes }, ctx) {
  const placed = bindParts(parts, ctx).map((p, i) => {
    const at = `/fields/parts/${i}/box`;
    geometry(!!p.box === !!parts[0].box, at, 'Place all parts or let the renderer place all of them.', 'Provide a box for every part, or omit every box.');
    const b = p.box ?? defaultBox(i, parts.length);
    geometry(right(b) <= 24 && bottom(b) <= 24, at, 'The box leaves the scene grid.', 'Keep the right and lower edges within 24 units.');
    return { ...p, box: b, shape: p.shape ?? 'rect' };
  });
  const links = bindRelations(relations, placed, ctx).map((r, i) => {
    const a = r.a.box, b = r.b.box;
    const explicitlyTraced = traces.some(t => t.relation === r.id);
    const valid = r.kind === 'inside' ? r.b.shape === 'rect' && inside(a, b) : r.kind === 'above' ? bottom(a) <= b.y : explicitlyTraced || separate(a, b);
    geometry(valid, `/fields/relations/${i}`, 'The drawn arrangement contradicts or obscures the bound relationship.', 'Use complete placement boxes. Fit inner parts within a rectangle; leave a gap for separated parts or connectors.');
    return { id: r.id, kind: r.kind, from: r.from, to: r.to, text: r.text, fromEntity: r.fromEntity, toEntity: r.toEntity };
  });
  const boundNotes = bindNotes(ctx, notes);
  const byId = new Map(placed.map(p => [p.id, p]));
  const paths = traces.map((t, i) => {
    const at = `/fields/traces/${i}`, edge = links.find(r => r.id === t.relation);
    requireAt(edge && edge.kind === (t.kind === 'wire' ? 'linked' : 'flow'), `${at}/relation`, 'Trace a checked relationship with the matching route kind.');
    const points = t.points.map(p => ({ ...p }));
    const entry = ({ box }) => {
      for (const [j, q] of points.slice(1).entries()) {
        const a = points[j];
        // Liang–Barsky intersection against the approved box.
        let low = 0, high = 1;
        for (const [origin, delta, min, max] of [[a.x,q.x-a.x,box.x,right(box)],[a.y,q.y-a.y,box.y,bottom(box)]]) {
          if (delta === 0) { if (origin < min || origin > max) { low = Infinity; break; } }
          else { const t0=(min-origin)/delta, t1=(max-origin)/delta; low=Math.max(low,Math.min(t0,t1)); high=Math.min(high,Math.max(t0,t1)); }
        }
        if (low <= high) return j + low;
      }
      return Infinity;
    };
    const from = entry(byId.get(edge.from)), to = entry(byId.get(edge.to));
    geometry(points.slice(1).every((p,j)=>p.x!==points[j].x || p.y!==points[j].y) && Number.isFinite(from) && Number.isFinite(to) && (t.kind === 'wire' || from < to),
      `${at}/points`, 'A route must touch both bound parts in the correct direction and have distinct consecutive points.', 'Move waypoints through the bound parts in relation order.');
    return { ...t, points, text: edge.text };
  });
  return { spec: { parts: placed, links, paths, notes: boundNotes }, alt: [items(placed.map(p => `${p.label}${p.symbol ? ` (${labelName(p.symbol)})` : ''}: ${p.description}`)), ...relationAlt(links),
    ...(paths.length ? [items(paths.map(t => `${labelName(t.kind)}: ${t.text} Path in diagram coordinates: ${t.points.map(p=>`(${p.x}, ${p.y})`).join(' → ')}`), false)] : []), ...boundNotes.map(paragraph)], diagnostics: [] };
}

const STEP = 13, PAD = 12;
// Ports in the same 100 × 100 profiles used by symbol2d. These are
// points on the visible outline, not on the enclosing layout box.
const calloutPorts = {
  tank: [[50,91]], valve:[[72,12]], pipe:[[68,66]],
  tube:[[50,8],[50,92]], 'convex-lens':[[50,98],[50,2]], sensor:[[66,85],[66,15]],
};
const at = p => [PAD + p.x*STEP, PAD + p.y*STEP];
const center = b => [(b.x + b.width / 2) * STEP + PAD, (b.y + b.height / 2) * STEP + PAD];
function terminal(a, b) {
  const [x, y] = center(a.box), [otherX, otherY] = center(b.box);
  const dx = otherX - x, dy = otherY - y, rx = a.box.width * STEP / 2, ry = a.box.height * STEP / 2;
  const t = 1 / (a.shape === 'ellipse' ? Math.hypot(dx / rx, dy / ry) : Math.max(Math.abs(dx / rx), Math.abs(dy / ry)));
  return [x + dx * t, y + dy * t];
}

export function render(spec) {
  const {parts,links,paths,notes}=spec, byId=new Map(parts.map(p=>[p.id,p]));
  const vertices = paths.flatMap(t=>t.points.map(p=>p.y));
  const top = STEP*Math.max(0,Math.min(...parts.map(p=>Math.min(p.box.y,p.labelAt?.y??Infinity)),...vertices)-2);
  const height=PAD*2+STEP*Math.max(...parts.map(p=>Math.max(bottom(p.box)+1,p.labelAt?.y??0)),...vertices)-top;
  return plate(336,height,'Parts and their connections',({w,h,xy: project,group})=>{
    const xy = ([x,y]) => project([x,y-top]);
    const entries=[],obstacles=[];
    const marks=parts.map((p,i)=>{
      const hue=colors[i%colors.length], box=p.box, [x,y]=at(box), [cx,cy]=center(box), W=box.width*STEP,H=box.height*STEP;
      const enclosing=links.some(r=>r.kind==='inside'&&r.to===p.id);
      const target=p.labelAt?at(p.labelAt):[cx,y+H+22];
      // Stagger the low optical callouts on the compact plate.
      if(w<400 && p.symbol==='convex-lens' && target[1]>cy) target[1]+=STEP;
      if(w<400 && p.symbol==='tube' && enclosing && target[1]>cy) target[1]+=STEP;
      const anchor=xy(enclosing?[cx,y+H*.78]:[cx,cy]);
      const a=xy([x,y]),b=xy([x+W,y+H]);
      const ports=calloutPorts[p.symbol]?.map(([u,v])=>[x+W*u/100,y+H*v/100]);
      const attach=ports?.reduce((a,b)=>Math.hypot(a[0]-target[0],a[1]-target[1])<Math.hypot(b[0]-target[0],b[1]-target[1])?a:b);
      entries.push({key:i,xy:xy([cx,cy]),name:p.label,at:xy(target),bounds:[(b[0]-a[0])/2,(b[1]-a[1])/2],attach:attach&&xy(attach),maxGap:attach?47:Infinity});
      obstacles.push({left:a[0],right:b[0],top:a[1],bottom:b[1]});
      const body=p.symbol?symbol2d(p.symbol,x,y,W,H):p.shape==='ellipse'?`<ellipse data-va-part-edge class="scene-face" cx="${cx}" cy="${cy}" rx="${W/2}" ry="${H/2}"/>`:`<rect data-va-part-edge class="scene-face" x="${x}" y="${y}" width="${W}" height="${H}" rx="4"/>`;
      return {area:W*H,markup:d(`<g class="scene-component" data-va-edge-only style="--va-hue-mark:${mark(hue)};--va-hue-tint:${tint(hue)}">${body}</g>`,i,anchor,p.label,info(p.description),{hue,geometry:'fill',series:i})};
    }).sort((a,b)=>b.area-a.area).map(a=>a.markup).join('');
    const routes=[...paths.map(t=>{
      const ps=t.points.map(at), source=byId.get(links.find(r=>r.id===t.relation)?.from);
      if(t.kind==='flow'&&source?.symbol==='tank'&&t.points[0].x===right(source.box)&&ps[1][0]>ps[0][0]) ps[0][0]-=source.box.width*STEP*.10;
      return {...t,ps};
    }),...links.filter(r=>['linked','flow'].includes(r.kind)&&!paths.some(t=>t.relation===r.id)).map(r=>({...r,relation:r.id,ps:[terminal(byId.get(r.from),byId.get(r.to)),terminal(byId.get(r.to),byId.get(r.from))]}))];
    const art=routes.map((t,i)=>{
      const seg=t.ps.slice(1).map((b,j)=>[t.ps[j],b]);
      const anchorSeg=t.kind==='light-ray'?seg[0]:seg.reduce((a,b)=>Math.hypot(b[1][0]-b[0][0],b[1][1]-b[0][1])>Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1])?b:a);
      const angle=t.kind==='light-ray'?seg[0]:seg.at(-1);
      const hue=t.kind==='light-ray'?'magenta':'blue',name=t.kind==='light-ray'?`Light ray ${i+1}`:`${t.kind==='flow'?'Flow':'Connection'} ${i+1}`;
      seg.forEach(([a,b])=>obstacles.push(...obstaclesOn(xy(a),xy(b),4)));
      const shape=`<g data-scene-trace="${t.kind}" style="--va-hue-mark:${mark(hue)}">${stroke(t.ps,hue,t.kind==='light-ray'?'5 3':'none')}${['flow','light-ray'].includes(t.kind)?arrow2d(angle[1],angle[0],7):''}</g>`;
      return d(shape,100+i,xy(mid(...anchorSeg)),name,info(t.text),{hue,geometry:'stroke'});
    }).join('');
    const rayKey=routes.some(t=>t.kind==='light-ray')?'<p class="pa-scene-meta">Dashed arrows: light rays</p>':'';
    const callouts=badges(w,h,entries,obstacles);
    return {body:group(top ? `<g transform="translate(0 ${-top})">${marks+art}</g>` : marks+art)+callouts,keys:sceneKeys(entries,callouts)+rayKey+notes.map(noteLine).join('')};
  });
}

export const fallback = relationsFallback;
export const styles = symbolStyles(id)+sceneStyles(id)+scenePartStyles(id);

const part = (entity,symbol,x,y,width,height,lx,ly) => ({entity,symbol,box:{x,y,width,height},labelAt:{x:lx,y:ly}});
const route = (relation,kind,points) => ({relation,kind,points:points.map(([x,y])=>({x,y}))});
export const examples = [
  sceneExample(id, 'introductory', {
    caption: 'From a tank through a valve', prompt: 'Trace the path from the storage tank through the open valve into an outlet pipe.',
    parts: [['tank', 'Storage tank', 'The vessel holds water above the outlet.'], ['valve', 'Open valve', 'The valve lets water pass from the tank.'], ['pipe', 'Outlet pipe', 'The pipe carries water away from the valve.']],
    links: [['tank-valve', 'flow', 'tank', 'valve', 'Water leaves the tank and reaches the valve.'], ['valve-pipe', 'flow', 'valve', 'pipe', 'The open valve passes water into the outlet pipe.']],
    fields: { parts: [part('tank','tank',1,2,7,8,4,12),part('valve','valve',10,4,5,4,12,2),part('pipe','pipe',16,4,7,4,19,10)], relations: ['tank-valve','valve-pipe'], traces: [route('tank-valve','flow',[[8,6],[9,6],[10,6]]),route('valve-pipe','flow',[[15,6],[16,6]])] },
  }),
  sceneExample(id, 'advanced', {
    caption: 'A refracting telescope and its guide scope', prompt: 'For an undergraduate observing lab, distinguish the main optical path inside the tube from the separate guiding instrument.',
    parts: [['tube', 'Main tube', 'The optical barrel holds the objective on the same axis as the detector.'], ['objective', 'Convex objective', 'Parallel on-axis rays bend at the converging lens and meet at a real focus.'], ['camera', 'Sensor at focus', 'The science camera is positioned so its detector is at the focal plane.'], ['guide', 'Guide scope', 'A separate small telescope tracks a guide star.']],
    links: [['objective-in', 'inside', 'objective', 'tube', 'The objective sits at the entrance of the main tube.'], ['focus-light', 'flow', 'objective', 'camera', 'Parallel rays pass through the objective and converge on the camera detector.'], ['guide-above', 'above', 'guide', 'tube', 'The guide scope is mounted above the main tube.']],
    notes: { optical: 'Side cutaway · rays and parts are schematic, not to scale.' },
    fields: { parts: [part('tube','tube',3,6,17,10,12,19),part('objective','convex-lens',4,7,2,8,4,17),part('camera','sensor',19,8,5,6,21,16),part('guide','tube',7,2,10,3,12,0)], relations: ['objective-in','focus-light','guide-above'], notes: ['optical'], traces: [8,11,14].map(y=>route('focus-light','light-ray',[[0,y],[2,y],[5,y],[21,11]])) },
  }),
];
