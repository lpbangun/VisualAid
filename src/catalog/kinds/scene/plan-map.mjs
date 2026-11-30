import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { bindNotes, bindParts, bindRelations, box, choice, geometry, LIMIT, notesField, point, relationAlt, relationsFallback, relationsField, sceneExample } from '../../lib/scene/core.mjs';
import { badges, boxAt, d, info, mark as paint, mid, noteLine, obstaclesOn, plate, sceneKeys, scenePartStyles, stroke, text, tint } from '../../lib/scene/inspection.mjs';
export { mount } from '../../lib/scene/inspection.mjs';

export const id = 'plan-map';
const X = 16, Y = 10, gridPoint = point(X, Y), STEP = 18, PAD = 20;
const area = ['building', 'area', 'water'];
const route = ['path', 'road', 'river', 'contour'];
const mark = object({ entity: identifier, kind: choice(...area, ...route, 'point', 'tree'), box: box(X, Y), at: gridPoint, waypoints: list(gridPoint, 2, 9), badge: gridPoint }, ['entity', 'kind']);
export const schema = object({ marks: list(mark, 2, LIMIT), relations: relationsField, north: identifier,
  scale: { ...identifier, description: 'Checked claim of the distance represented by four grid units, such as “20 m”. Omit for a not-to-scale plan.' }, notes: notesField }, ['marks', 'relations']);
const xy = ({ x, y }) => [PAD + x * STEP, PAD + y * STEP];
const coords = p => `(${p.x}, ${p.y})`;
const scaleText = 'Plan view · not to scale';

export function compile({ marks, relations, north, scale, notes }, ctx) {
  const placed = bindParts(marks, ctx, 'marks').map((p, i) => {
    const at = `/fields/marks/${i}`;
    const geometryKey = area.includes(p.kind) ? 'box' : route.includes(p.kind) ? 'waypoints' : 'at';
    geometry(p[geometryKey] && ['box', 'waypoints', 'at'].filter(k => p[k]).length === 1, at, `A ${p.kind} uses ${geometryKey} only.`, 'Use one geometry field matching the mark kind.');
    if (p.box) geometry(p.box.x + p.box.width <= X && p.box.y + p.box.height <= Y, `${at}/box`, 'This area leaves the map.', 'Keep the box inside the map grid.');
    const middle = p.waypoints?.[Math.floor((p.waypoints.length - 1) / 2)];
    const near = p.badge && p.waypoints ? p.waypoints.reduce((a,b)=>Math.hypot(a.x-p.badge.x,a.y-p.badge.y)<=Math.hypot(b.x-p.badge.x,b.y-p.badge.y)?a:b) : middle;
    const anchor = p.at ?? near ?? { x: p.box.x + p.box.width / 2, y: p.box.y + p.box.height / 2 };
    return { ...p, anchor, keyAt: p.badge ?? anchor };
  });
  placed.forEach((p, i) => {
    const { keyAt: a } = p;
    geometry(placed.slice(0, i).every(({ keyAt: b }) => Math.abs(a.x - b.x) >= 1.3 || Math.abs(a.y - b.y) >= 1.5), `/fields/marks/${i}/badge`, 'Two map labels would overlap.', 'Set a badge position clear of other labels.');
    const within = p.box && a.x >= p.box.x && a.x <= p.box.x+p.box.width && a.y >= p.box.y && a.y <= p.box.y+p.box.height;
    geometry(!p.badge || within || Math.hypot(a.x - p.anchor.x, a.y - p.anchor.y) <= 4, `/fields/marks/${i}/badge`, 'The label is too far from its mark.', 'Keep an offset badge within four layout units of its anchor.');
  });
  const links = bindRelations(relations, placed, ctx);
  links.forEach((r, i) => {
    if (r.kind !== 'inside') return;
    const b = r.b.box;
    const points = r.a.waypoints ?? (r.a.box ? [r.a.box, { x: r.a.box.x + r.a.box.width, y: r.a.box.y + r.a.box.height }] : [r.a.at]);
    geometry(b && points.every(p => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height), `/fields/relations/${i}`,
      'The mapped feature must be within the bounds of its enclosing area.', 'Adjust the positions to match the bound containment relationship.');
  });
  const orientation = north ? ctx.claim(north, '/fields/north') : null;
  const distance = scale ? ctx.claim(scale, '/fields/scale') : null;
  requireAt(!distance || (/^(?:[0-9]{1,6})(?:\.[0-9]{1,3})? (?:mm|cm|m|km|ft|mi)$/.test(distance) && parseFloat(distance) > 0), '/fields/scale', 'Use a checked positive distance with a unit for four grid units.');
  const boundNotes = bindNotes(ctx, notes);
  const rows = placed.map((p, i) => [String(i + 1), p.label, `${p.kind}: ${p.waypoints ? p.waypoints.map(coords).join(' → ') : p.at ? coords(p.at) : `${coords(p.box)} to ${coords({ x: p.box.x + p.box.width, y: p.box.y + p.box.height })}`}`, p.description]);
  return { spec: { placed, orientation, distance, notes: boundNotes }, alt: [paragraph(`${distance ? `Scale: four layout units represent ${distance}` : scaleText}. ${orientation ? `North is up. ${orientation} ` : ''}Layout coordinates increase to the right and downward from the top left.`),
    table(['Key', 'Feature', 'Plan position', 'Detail'], rows), ...relationAlt(links), ...boundNotes.map(paragraph)], diagnostics: [] };
}

export function render({ placed, orientation, distance, notes }) {
  const W=X*STEP+2*PAD,H=Y*STEP+2*PAD;
  const hues={area:'green',water:'blue',building:'amber',river:'blue',road:'violet',path:'magenta',contour:'teal',point:'red',tree:'green'};
  const dashes={area:'9 5',path:'3 5',contour:'2 6',river:'none',road:'none'};
  const tag={building:'Building',area:'Area',water:'Water',road:'Road',river:'River',contour:'Contour',tree:'Tree',path:'Path',point:'Site'};
  return plate(W,H+30,'Plan view',({w,h,xy:project,group,scale})=>{
    const obstacles=[], entries=[];
    const features=placed.map((p,i)=>{
      const hue=p.kind==='building' ? (placed.findIndex(q=>q.kind==='building')===i?'amber':'violet') : hues[p.kind], at=project(xy(p.keyAt));
      let anchor,shape,bounds,z=2;
      if(p.box){
        const [x,y]=xy(p.box), W=p.box.width*STEP,H=p.box.height*STEP;
        const a=project([x,y]), b=project([x+W,y+H]);
        z=p.kind==='building'?2:0;
        if(z===2) obstacles.push({left:a[0]-3,right:b[0]+3,top:a[1]-3,bottom:b[1]+3});
        else for(const [u,v] of [[a,[b[0],a[1]]],[[b[0],a[1]],b],[b,[a[0],b[1]]],[[a[0],b[1]],a]]) obstacles.push(...obstaclesOn(u,v));
        anchor=z===0 ? project(xy(p.keyAt)) : mid(a,b);
        if(z===2) bounds=[(b[0]-a[0])/2,(b[1]-a[1])/2];
        shape=`<rect class="pa-mark" x="${x}" y="${y}" width="${W}" height="${H}" rx="${p.kind==='water'?8:2}" fill="${tint(hue)}" stroke="${paint(hue)}" stroke-width="2" stroke-dasharray="${dashes[p.kind]??'none'}"/>`;
      }else if(p.waypoints){
        z=1;
        const ps=p.waypoints.map(xy), seg=ps.map((a,i)=>i?[ps[i-1],a]:null).filter(Boolean);
        const closest=seg.map(([a,b])=>mid(a,b)).sort((a,b)=>Math.hypot(...a.map((v,i)=>v-xy(p.anchor)[i]))-Math.hypot(...b.map((v,i)=>v-xy(p.anchor)[i])))[0];
        anchor=project(closest);
        const width=p.kind==='river'?9:p.kind==='road'?5:2.5;
        seg.forEach(([a,b])=>obstacles.push(...obstaclesOn(project(a),project(b),width/2+4)));
        shape=stroke(ps,hue,dashes[p.kind],width);
      }else{
        const [x,y]=xy(p.at); anchor=project([x,y]);
        obstacles.push(boxAt(anchor,8));
        shape=`<path class="pa-mark" fill="${paint(hue)}" d="M${x} ${y-7}l7 7 -7 7 -7 -7Z"/>`;
      }
      // When a building's preferred label is above the building, give its
      // pill clearance from enclosing map outlines as well as its roof.
      const labelAt=p.kind==='building'&&p.keyAt.y<p.box.y?[at[0],Math.max(15,at[1]-20)]:at;
      entries.push({key:i,xy:anchor,name:p.label,at:labelAt,bounds});
      return {z,body:d(shape,i,anchor,p.label,[[p.waypoints?'Route':'Feature',tag[p.kind]],...info(p.description)],{hue,geometry:p.waypoints?'stroke':'fill'})};
    });
    const a=project([W-PAD+1,4]), scaleA=project([PAD,H+3]), scaleB=project([PAD+4*STEP,H+3]);
    obstacles.push(boxAt(a,20));
    const guides=(orientation?text(a[0],a[1]-4,'N')+`<path class="pa-scene-leader" d="M${a[0]} ${a[1]+19}v-15m-4 5 4 -5 4 5"/>`:'')+(distance?`<path class="pa-scene-leader" d="M${scaleA.join(' ')}v-6m0 6H${scaleB[0]}v-6"/>`+text((scaleA[0]+scaleB[0])/2,scaleA[1]+18,distance):text(scaleA[0],scaleA[1]+10,'Not to scale','start'));
    const callouts=badges(w,h,features.length<=4?[...entries].sort((a,b)=>Number(!!b.bounds)-Number(!!a.bounds)):entries,obstacles,{direct:features.length<=4});
    return {body:group(features.sort((a,b)=>a.z-b.z).map(a=>a.body).join(''))+callouts+guides,keys:sceneKeys(entries,callouts)+notes.map(noteLine).join('')};
  });
}

export const fallback = relationsFallback;
export const styles = scenePartStyles(id);

const p = (x, y) => ({ x, y });
const region = (entity, kind, x, y, width, height) => ({ entity, kind, box: { x, y, width, height } });
const routeMark = (entity, kind, list, badgeAt) => ({ entity, kind, waypoints: list.map(([x, y]) => p(x, y)), badge: p(...badgeAt) });
function mapExample(level, caption, prompt, parts, links, marks, scale) {
  return sceneExample(id, level, { caption, prompt, parts, links, notes: { north: 'The source plan is oriented north-up.', scale }, fields: { marks, relations: links.map(r => r[0]), north: 'north', scale: 'scale' } });
}
export const examples = [
  mapExample('introductory', 'Finding the hall in a medieval castle ward', 'For a school history notebook, locate the hall and well after entering through the south gate.', [
    ['ward', 'Inner ward', 'The enclosed yard lies north of the gate.'], ['hall', 'Great hall', 'The hall stands along the eastern edge of the yard.'], ['well', 'Well', 'The well is in the northwest part of the yard.'], ['gate', 'South gate', 'The gate opens into the inner ward.'],
  ], [['hall-in', 'inside', 'hall', 'ward', 'The hall is inside the inner ward.'], ['well-in', 'inside', 'well', 'ward', 'The well is inside the inner ward.'], ['gate-access', 'linked', 'gate', 'ward', 'The south gate gives access to the ward.']], [
    { ...region('ward', 'area', 1, 1, 14, 7), badge: p(7, 2) }, { ...region('hall', 'building', 11, 2, 3, 4), badge:p(12,1) }, { entity: 'well', kind: 'point', at: p(4, 3), badge: p(3, 2) }, { ...region('gate', 'building', 7, 7, 2, 2), badge:p(8,10) },
  ], '20 m'),
  mapExample('advanced', 'Access routes around a salt-marsh survey', 'For an undergraduate field methods notebook, distinguish the public road from the survey path and locate both sampling stations relative to the tidal creek.', [
    ['marsh', 'Salt marsh', 'The survey zone occupies most of the low ground west of the creek.'], ['creek', 'Tidal creek', 'The creek runs along the eastern edge of the survey.'], ['road', 'Coast road', 'The public road skirts the marsh on its western side.'], ['footpath', 'Survey path', 'The field team follows the path east from the coast road, then turns south.'], ['station-a', 'Station A', 'The northern stop lies at the turn in the survey path.'], ['station-b', 'Station B', 'The southern stop looks across the creek.'], ['hut', 'Field hut', 'Field equipment is stored west of the road.'],
  ], [['road-path', 'linked', 'road', 'footpath', 'The survey path leaves the coast road.'], ['path-a', 'linked', 'footpath', 'station-a', 'Station A is at the turn in the survey path.'], ['path-b', 'linked', 'footpath', 'station-b', 'Station B is at the southeast end of the survey path.'], ['a-in', 'inside', 'station-a', 'marsh', 'Station A is in the marsh.'], ['b-in', 'inside', 'station-b', 'marsh', 'Station B is on the marsh edge.']], [
    { ...region('marsh', 'area', 5, 1, 9, 8), badge: p(7, 2) }, routeMark('creek', 'river', [[15,0],[15,2],[14,4],[15,6],[14,8],[15,10]], [12,0]), routeMark('road', 'road', [[4, 0], [4, 3], [3, 7], [3, 10]], [1, 2]),
    routeMark('footpath', 'path', [[4, 3], [8, 4], [11, 4], [11, 7], [14, 8]], [8, 6]), { entity: 'station-a', kind: 'point', at: p(11, 4), badge: p(12, 2) }, { entity: 'station-b', kind: 'point', at: p(14, 8), badge: p(11, 9) }, {...region('hut', 'building', 0, 5, 2, 2),badge:p(1,8)},
  ], '40 m'),
];
