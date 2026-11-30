import { graphFigure, graphStyles } from './graph-figure.mjs';

const WIDTH = 960;
const round = n => Math.round(n * 100) / 100;
const key = (from, to) => `${from}/${to}`;
const narrowWidth = 336;
const captionOf = edge => edge.notes?.join(' · ') ?? edge.label ?? edge.text ?? '';
const estimateLines = (text, width, size) => {
  // Conservative text estimate for an offline serif/sans fallback stack.
  let lines = 1, used = 0;
  for (const word of text.split(/\s+/u)) {
    const cost = [...word].reduce((n, c) => n + (/[ilI1.,:;]/.test(c) ? .38 : /[MW@%]/.test(c) ? 1 : /[\x20-\x7e]/.test(c) ? .65 : 1.15), 0) * size;
    if (used && used + cost + size / 3 > width) { lines++; used = 0; }
    if (cost > width) lines += Math.ceil(cost / width) - 1;
    used += Math.min(width, cost + size / 3);
  }
  return lines;
};

// Work with endpoint pairs, not individual triggers. Prefer the spine and
// forward hints when breaking cycles; hints never force a blocked grid cell.
export function rankGraph(nodes, edges, fixedRanks, spine = []) {
  const order = new Map(nodes.map((n, i) => [n.id, i]));
  const byId = new Map(nodes.map(n => [n.id, n]));
  const main = new Set(spine.slice(1).map((id, i) => key(spine[i], id)));
  const adjacency = new Map(nodes.map(n => [n.id, new Set()]));
  const score = e => main.has(key(e.from, e.to)) ? 2 : byId.get(e.from).column < byId.get(e.to).column ? 1 : 0;
  const feedback = new Set();
  function reaches(at, end, seen = new Set()) {
    if (at === end) return true;
    if (seen.has(at)) return false;
    seen.add(at);
    return [...adjacency.get(at)].some(id => reaches(id, end, seen));
  }
  for (const e of [...edges].sort((a, b) => score(b) - score(a))) {
    if (reaches(e.to, e.from)) feedback.add(e);
    else adjacency.get(e.from).add(e.to);
  }

  const assigned = new Map(nodes.map(n => [n.id, 0]));
  for (let i = 1; i < nodes.length; i++) for (const [from, outgoing] of adjacency) {
    for (const to of outgoing) assigned.set(to, Math.max(assigned.get(to), assigned.get(from) + 1));
  }
  const ranks = fixedRanks?.map(row => [...row]) ?? Array.from({ length: Math.max(...assigned.values()) + 1 }, (_, i) =>
    nodes.filter(n => assigned.get(n.id) === i).sort((a, b) => (a.lane ?? 0) - (b.lane ?? 0)).map(n => n.id));

  // Stable barycentric sweeps, retaining the pass with the fewest adjacent-rank crossings.
  const rankOf = new Map(ranks.flatMap((row, i) => row.map(id => [id, i])));
  const adjacent = edges.filter(e => rankOf.get(e.to) === rankOf.get(e.from) + 1);
  const positions = () => new Map(ranks.flatMap(row => row.map((id, i) => [id, i])));
  const crossingCount = () => {
    const pos = positions();
    return adjacent.reduce((n, a, i) => n + adjacent.slice(i + 1).filter(b => rankOf.get(a.from) === rankOf.get(b.from) &&
      (pos.get(a.from) - pos.get(b.from)) * (pos.get(a.to) - pos.get(b.to)) < 0).length, 0);
  };
  let best = ranks.map(row => [...row]), crossings = crossingCount();
  for (let pass = 0; pass < 6 && crossings > 0; pass++) {
    const down = pass % 2 === 0;
    for (let j = 1; j < ranks.length; j++) {
      const i = down ? j : ranks.length - j - 1, row = ranks[i], pos = positions();
      const mean = id => {
        const connected = adjacent.filter(e => down ? e.to === id : e.from === id);
        return connected.length ? connected.reduce((sum, e) => sum + pos.get(down ? e.from : e.to), 0) / connected.length : pos.get(id);
      };
      const weights = new Map(row.map(id => [id, mean(id)]));
      row.sort((a, b) => weights.get(a) - weights.get(b) || pos.get(a) - pos.get(b) || order.get(a) - order.get(b));
    }
    const count = crossingCount();
    if (count < crossings) { crossings = count; best = ranks.map(row => [...row]); }
  }
  return { ranks: best, rankOf, feedback, crossings };
}

// Geometry in a 960-unit viewBox: every endpoint touches a rectangular port;
// feedback and rank skips travel beyond the node field, not across later nodes.
export function layoutGraph(nodes, edges, fixedRanks, spine, compact = false, {states=false,tree=false} = {}) {
  const ranked = rankGraph(nodes, edges, fixedRanks, spine);
  const ranks = compact ? ranked.ranks.flatMap(ids => {
    const size = ids.length === 3 ? 3 : 2;
    return Array.from({ length: Math.ceil(ids.length / size) }, (_, i) => ids.slice(i * size, (i + 1) * size));
  }) : ranked.ranks;
  const rankOf = new Map(ranks.flatMap((ids, rank) => ids.map(id => [id, rank])));
  const { feedback, crossings } = ranked;
  const sheetWidth = compact ? narrowWidth : WIDTH;
  const local = edges.filter(e => rankOf.get(e.to) === rankOf.get(e.from) + 1 && !feedback.has(e));
  const outer = edges.filter(e => !local.includes(e));
  const sidePorts = states && ranks.every(rank=>rank.length===1);
  const pitch = sidePorts ? 32 : compact ? 9 : 16;
  const gutter = outer.length ? (compact ? 22 : 48) + outer.length * (sidePorts ? 9 : pitch) : 0;
  const left = sidePorts ? (compact ? 67 : 210) : compact ? 10 : 42;
  const right = sidePorts ? sheetWidth-left : sheetWidth-left-gutter;
  const field = right - left;
  const maxColumns = Math.max(...ranks.map(row => row.length));
  const width = n => Math.min(compact ? (n === 1 ? 184 : 144) : 238, field / (compact ? n : maxColumns) - (compact ? 14 : 28));
  const fanBySource = new Map(), fans = [];
  for (const e of local) {
    if (!captionOf(e)) continue;
    const k = JSON.stringify([e.from, e.kind, captionOf(e)]);
    if (!fanBySource.has(k)) fanBySource.set(k, []);
    fanBySource.get(k).push(e);
  }
  const shared = new Map();
  for (const peers of fanBySource.values()) if (peers.length > 1) peers.forEach(e => shared.set(e, peers));
  const placed = new Map(), bands = [], gaps = [];
  let y = outer.length ? 44 : 10;
  const byId = new Map(nodes.map(node => [node.id, node]));
  for (const [i, ids] of ranks.entries()) {
    const w = width(ids.length);
    const h = Math.max(sidePorts && outer.length>=3 ? 76 : compact ? 48 : 54, ...ids.map(id => {
      const available = Math.max(22, w - (compact ? 28 : 48));
      return 15 + estimateLines(byId.get(id).label || '', available, compact ? 16 : 20) * (compact ? 20 : 24);
    }));
    bands.push({ y, h, rank: ranked.rankOf.get(ids[0]) });
    ids.forEach((id, j) => {
      const parent=tree&&ids.length===1 ? placed.get(edges.find(e=>e.to===id)?.from) : null;
      const middle=parent ? Math.min(right-w/2,Math.max(left+w/2,parent.center)) : left + field * (j + .5) / ids.length;
      const center = round(middle);
      placed.set(id, { x: center - w / 2, y, w, h, center });
    });
    const routes = local.filter(e => rankOf.get(e.from) === i);
    // Separate horizontal channels; stagger label anchors in the channel instead of stacking on arrow tips.
    const groups = new Set(routes.map(e => shared.get(e)?.[0] ?? e));
    const space = Math.max(sidePorts ? 100 : 68, 28 + groups.size * (compact ? 16 : 22) + (routes.some(e => shared.has(e)) ? 18 : 0));
    gaps.push({ top: y + h, space, routes });
    y += h + space;
  }

  const port = (e, at, side) => {
    const p = placed.get(e[at]);
    const other = at === 'from' ? 'to' : 'from';
    const group = r => at === 'from' ? shared.get(r)?.[0] ?? r : r;
    const peers = [...new Set((sidePorts ? local : edges).filter(r => r[at] === e[at]).map(group))].sort((a, b) =>
      Number(outer.includes(a)) - Number(outer.includes(b)) || placed.get(a[other]).center - placed.get(b[other]).center);
    const offset = peers.length > 1 ? ((peers.indexOf(group(e)) + 1) / (peers.length + 1) - .5) * (p.w - 24) : 0;
    return [round(p.center + offset), p.y + (side === 'bottom' ? p.h : 0)];
  };
  const connections = [];
  for (const gap of gaps) {
    const groups = [...new Set(gap.routes.map(e => shared.get(e)?.[0] ?? e))];
    const span = e => Math.abs(port(e, 'from', 'bottom')[0] - port(e, 'to', 'top')[0]);
    // Short transfers get the upper lane first. In particular, a short arm
    // into a shared target can arrive to the right of a longer crossing arm.
    groups.sort((a,b) => span(a)-span(b));
    const crossesColumn = (e,x) => {
      const a=port(e,'from','bottom')[0], b=port(e,'to','top')[0];
      return x>Math.min(a,b) && x<Math.max(a,b);
    };
    const precedes=(a,b)=>!shared.has(a) && !shared.has(b) && (crossesColumn(b,port(a,'from','bottom')[0]) || crossesColumn(a,port(b,'to','top')[0]));
    const pending=groups.slice();
    groups.length=0;
    while (pending.length) {
      const i=pending.findIndex(e=>!pending.some(a=>a!==e && precedes(a,e)));
      groups.push(...pending.splice(Math.max(0,i),1));
    }
    for (const [i, e] of groups.entries()) {
      const [x, sy] = port(e, 'from', 'bottom');
      const siblings = shared.get(e);
      const turn = gap.top + 24 + i * (compact ? 16 : 22);
      if (siblings) {
        const targets = siblings.map(r => port(r, 'to', 'top'));
        const columns = [x, ...targets.map(p => p[0])];
        const fan = { edge: e, peers: siblings, points: [[x, sy], [x, turn]], bus: [[Math.min(...columns), turn], [Math.max(...columns), turn]] };
        fans.push(fan);
        siblings.forEach((edge, j) => connections.push({ edge, fan, points: [[targets[j][0], turn], targets[j]], feedback: false }));
      } else {
        const [u, ey] = port(e, 'to', 'top');
        // With only two ranks the sorted ports already preserve planar
        // order; sloping the direct links removes the interleaved elbows.
        const points = (tree&&Math.abs(x-u)<18 || ranks.length===2 && !crossings && !shared.size) ? [[x,sy],[u,ey]] : [[x, sy], [x, turn], [u, turn], [u, ey]];
        connections.push({ edge: e, points, feedback: false });
      }
    }
  }
  // For one state per rank, attach skip/return edges to side ports so
  // their horizontal legs cannot cross the normal transitions at the centre.
  const lanes = [[],[]];
  if (sidePorts) {
    const extent = e => [rankOf.get(e.from),rankOf.get(e.to)].sort((a,b)=>a-b);
    const sorted = outer.slice().sort((a,b)=>{
      const [x,y]=extent(a), [u,v]=extent(b); return (y-x)-(v-u);
    });
    for (const e of sorted) {
      const [a,b]=extent(e);
      const conflicts = lane => lane.reduce((n,other)=>{
        const [x,y]=extent(other);
        return n+Number(a<x && x<b && b<y || x<a && a<y && y<b);
      },0);
      const cost = lane => 5*conflicts(lane) + lane.filter(other =>
        feedback.has(e) !== feedback.has(other) && [e.from,e.to].some(id => id===other.from || id===other.to)).length*3 + lane.length;
      const side = cost(lanes[0]) < cost(lanes[1]) ? 0 : 1;
      lanes[side].push(e);
    }
  }
  const approachByRank = new Map(), departureByRank = new Map();
  for (const [i, e] of outer.entries()) {
    if (sidePorts) {
      const side = Number(lanes[1].includes(e)), list=lanes[side], j=list.indexOf(e);
      const at = id => {
        const b=placed.get(id), peers=list.filter(f=>f.from===id||f.to===id);
        return [round(b.x+side*b.w),round(b.y+b.h*(peers.indexOf(e)+1)/(peers.length+1))];
      };
      const a=at(e.from), b=at(e.to);
      const inner = side ? Math.max(...[...placed.values()].map(b=>b.x+b.w)) : Math.min(...[...placed.values()].map(b=>b.x));
      const rail = inner+(side?1:-1)*((compact?(side?32:21):44)+pitch*j);
      connections.push({edge:e,points:[a,[rail,a[1]],[rail,b[1]],b],feedback:feedback.has(e)});
      continue;
    }
    const [x, sy] = port(e, 'from', 'bottom'), [u, ty] = port(e, 'to', 'top');
    const sourceRank = rankOf.get(e.from), targetRank = rankOf.get(e.to);
    // Distinct ports prevent a skip and a local transition from sharing a
    // vertical segment. Split each rank gap into a departure and an arrival zone.
    const depart = departureByRank.get(sourceRank) ?? 0;
    departureByRank.set(sourceRank, depart + 1);
    const arrive = approachByRank.get(targetRank) ?? 0;
    approachByRank.set(targetRank, arrive + 1);
    const leg = sy + 9 + depart * 4;
    const approach = ty - 10 - arrive * 4;
    const rail = right + (compact ? 12 : 24) + pitch * i;
    connections.push({ edge: e, points: [[x, sy], [x, leg], [rail, leg], [rail, approach], [u, approach], [u, ty]], feedback: feedback.has(e) });
  }
  const height = Math.max(y - gaps.at(-1).space, ...connections.map(c => Math.max(...c.points.map(p => p[1])))) + 12;
  return { ranks, placed, bands, connections, fans, height, crossings, sheetWidth };
}


export const layeredDiagram = spec => graphFigure(layoutGraph, spec);
export const layeredStyles = graphStyles;
