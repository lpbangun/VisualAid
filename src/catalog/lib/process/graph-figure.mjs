import { escape, lineStyle } from '../../drawing.mjs';
import { widthOf } from '../quantity/chart.mjs';
import { diagram, link, part, palette, chip, stylesFor, svgPlot } from './inspection.mjs';

const strokePath = points => points.map(([x,y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
const boxOverlap = (a,b,pad=0) => a.x < b.x+b.w+pad && a.x+a.w > b.x-pad && a.y < b.y+b.h+pad && a.y+a.h > b.y-pad;
const segments = points => points.slice(1).map((b,i) => [points[i], b]).filter(([[x,y],[u,v]]) => x !== u || y !== v);
const pointAt = ([[x,y],[u,v]], t) => [x+(u-x)*t, y+(v-y)*t];

export function graphFigure(layoutGraph, { nodes, edges, stages, spine, stageNames = [], tree = false, states = false }) {
  const byId = new Map(nodes.map((n,i) => [n.id, { ...n, i }]));
  const paint = id => palette(states ? byId.get(id).i : 0, states ? nodes.length : 1);
  const edgeId = i => `edge-${i}`;
  const nodeKey = id => `node-${id}`;
  const indexed = edges.map((edge, i) => ({ ...edge, i }));
  function variant(compact) {
    const { ranks, placed, connections, fans, bands, height, sheetWidth } = layoutGraph(nodes, indexed, stages, spine, compact, {states,tree});
    const occupied = [...placed.values()];
    const routes = [...connections.map(c=>c.points), ...fans.flatMap(f=>[f.points,f.bus])].flatMap(segments);
    const routeBoxes = routes.map(([[x,y],[u,v]]) => ({ x:Math.min(x,u), y:Math.min(y,v), w:Math.abs(x-u), h:Math.abs(y-v) }));
    const hitsRoute = (b, except) => routes.some(([[x,y],[u,v]],i) => {
      if (except?.some(([a,c])=>a[0]===x && a[1]===y && c[0]===u && c[1]===v) || !boxOverlap(routeBoxes[i],b,5)) return false;
      let lo=0, hi=1;
      for (const [a,d,min,max] of [[x,u-x,b.x-5,b.x+b.w+5],[y,v-y,b.y-5,b.y+b.h+5]]) {
        if (!d) { if (a<min || a>max) return false; continue; }
        const s=(min-a)/d,t=(max-a)/d;
        lo=Math.max(lo,Math.min(s,t)); hi=Math.min(hi,Math.max(s,t));
      }
      return lo<=hi;
    });
    const margin = compact ? 2 : 5;
    const meta = bands.map(({ y, rank }, i) => {
      if (!stageNames[rank] || bands[i-1]?.rank === rank || compact) return '';
      occupied.push({ x:8, y:y+8, w:154, h:33 });
      return `<foreignObject x="8" y="${y+8}" width="154" height="33"><div class="dg-meta" data-va-axis-label>${escape(stageNames[rank])}</div></foreignObject>`;
    }).join('');
    // Use unique positions for full labels and for numbered fallbacks; a label
    // is never drawn across the wire it describes, nor across a foreign wire.
    function badge(points, label, key, color, named = false) {
      const size = 16, words = String(label).split(/[ \u200b\u2010-]/u);
      const full = Math.min(sheetWidth-20,Math.max(48,20+widthOf(label,size)));
      const shortest = Math.max(64,...words.map(word=>14+widthOf(word,size)));
      const sizes = named ? [...new Set([full, Math.min(full,144), Math.min(full,112), Math.min(full,96), Math.min(full,shortest)])].filter(w=>w>=shortest).map(w=>{
        let lines=1, row='';
        for (const word of label.split(/[ \u200b]/u)) {
          if (row && widthOf(`${row} ${word}`,size)>w-12) { row=word; lines++; }
          else row=`${row} ${word}`.trimStart();
          if (widthOf(row,size)>w-12) { lines++; row=''; }
        }
        return [w,Math.max(26,lines*18+8)];
      }) : [[25,22]];
      const ss = segments(points).slice().sort((a,b)=>distance(b)-distance(a));
      const positions = sizes.flatMap(([w,h])=>ss.flatMap(seg => {
        const [[x,y],[u,v]] = seg;
        const offsets = Math.abs(u-x) > Math.abs(v-y) ? [[0,h/2+8],[0,-h/2-8]] : [[w/2+8,0],[-w/2-8,0]];
        const samples = [.5,...Array.from({length:23},(_,i)=>(i+1)/24).sort((a,b)=>Math.abs(a-.5)-Math.abs(b-.5))];
        return samples.flatMap(t => {
          const [cx,cy] = pointAt(seg,t);
          return offsets.map(([dx,dy]) => ({ x:cx-w/2+dx, y:cy-h/2+dy, w,h,cx,cy }));
        });
      }));
      const inside = b=>b.x>=margin && b.y>=0 && b.x+b.w<=sheetWidth-margin && b.y+b.h<=height && !occupied.some(a=>boxOverlap(a,b,5));
      let match = positions.find(b=>inside(b) && !hitsRoute(b));
      if (!match && (!named || states)) {
        match = sizes.flatMap(([w,h])=>ss.flatMap(seg=>Array.from({length:23},(_,i)=>{
          const [cx,cy]=pointAt(seg,(i+1)/24);
          return {x:Math.min(sheetWidth-w-margin,Math.max(margin,cx-w/2)),y:cy-h/2,w,h,cx,cy};
        }))).find(b=>inside(b) && !hitsRoute(b,ss));
      }
      if (!match) return '';
      occupied.push(match);
      const tx=Math.max(match.x,Math.min(match.x+match.w,match.cx)), ty=Math.max(match.y,Math.min(match.y+match.h,match.cy));
      const leader=states && named && (tx!==match.cx || ty!==match.cy) ? `<path class="dg-label-leader" d="M ${match.cx} ${match.cy} L ${tx} ${ty}"/>` : '';
      return `${leader}<foreignObject x="${match.x}" y="${match.y}" width="${match.w}" height="${match.h}"><div class="dg-badge" data-va-hue="${color.id}" ${link(key)}>${escape(label)}</div></foreignObject>`;
    }
    const distance = ([[x,y],[u,v]]) => Math.hypot(u-x,v-y);
    const anchor = points => {
      const ss = segments(points);
      const best = ss.slice().sort((a,b)=>distance(b)-distance(a))[0];
      for (const t of [.53,.37,.67,.21,.79]) {
        const [x,y] = pointAt(best,t);
        if (!routeBoxes.some(b=>b.x-5<=x && b.x+b.w+5>=x && b.y-5<=y && b.y+b.h+5>=y && !(b.w===0 ? best[0][0]===best[1][0] : best[0][1]===best[1][1]))) return [x,y];
      }
      return pointAt(best,.53);
    };
    const arrow = (points, key, color) => {
      const [[x,y],[u,v]] = segments(points).at(-1), len = Math.hypot(u-x,v-y);
      const dx = (u-x)/len, dy = (v-y)/len, h = compact ? 12 : 13, w = h/2, bx = u-h*dx, by = v-h*dy;
      return `<path class="dg-tip" ${link(key)} data-va-hue="${color.id}" d="M ${u} ${v} L ${bx+dy*w} ${by-dx*w} L ${bx-dy*w} ${by+dx*w} Z"/>`;
    };
    const labels = [], tips = [];
    const wires = connections.map(({ edge, points, feedback }) => {
      const color = paint(edge.from), key = edgeId(edge.i), [x,y] = anchor(points);
      const dash = feedback && !states ? '7 5' : tree ? 'none' : edge.kind !== 'flow' && color.id === 'blue' ? '3 5' : lineStyle(color);
      const description = `${byId.get(edge.from).label} ${edge.kind === 'flow' ? '→' : '—'} ${byId.get(edge.to).label}`;
      labels.push((edge.label && !compact && !states && badge(points,`${edge.i+1} · ${edge.label.replace('Over-temperature', 'Over-\u200btemperature')}`,key,color,true)) || badge(points,edge.i+1,key,color));
      if (edge.kind === 'flow' && !tree) tips.push(arrow(points,key,color));
      const d = strokePath(points);
      return `<path class="dg-halo" d="${d}"/>` + part(`<path class="dg-wire${feedback ? ' dg-feedback' : ''}" data-dg-edge="${escape(edge.id ?? `${edge.from}-${edge.to}`)}" data-va-hue="${color.id}" stroke-dasharray="${dash}" d="${d}"/>`, key, edge.label || description, [['',edge.label ? description : edge.text], ['', edge.label ? edge.text : '']], { x,y,route:points,order:nodes.length+edge.i,hue:color.id,readoutOnly:true });
    }).join('');
    const trunk = fans.map(({edge, points, bus, peers}, i) => {
      const joined = [...points, ...bus], [x,y] = pointAt(segments(bus)[0] ?? segments(points)[0],.5);
      const color = paint(edge.from);
      return part(`<path class="dg-trunk dg-wire" data-va-hue="${color.id}" d="${strokePath(points)} ${strokePath(bus)}"/>`, `fan-${i}`, edge.label || 'Shared signal', [['From',byId.get(edge.from).label], ['To',peers.map(e=>byId.get(e.to).label).join(', ')]], { x,y,route:joined,order:nodes.length+edges.length+i,hue:color.id })+
        `<circle class="dg-junction" cx="${points[1][0]}" cy="${points[1][1]}" r="3" ${link(`fan-${i}`)}/>`;
    }).join('');
    const blocks = ranks.flat().map(id => {
      const b = placed.get(id), node = byId.get(id), color = paint(id), key = nodeKey(id);
      const {x,y,w,h,center} = b;
      return `<g data-dg-node="${escape(id)}" data-va-hue="${color.id}">`+
        part(`<rect data-va-ring-under class="dg-block" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`,key,node.label,[['',node.description]], {x:center,y:y+h/2,order:node.i,hue:color.id,readoutOnly:true})+
        `<foreignObject class="dg-copy-box" x="${x+(compact?4:12)}" y="${y+4}" width="${w-(compact?8:24)}" height="${h-8}"><div class="dg-copy" ${link(key)}><bdi>${escape(node.label)}</bdi></div></foreignObject>${states ? `<circle class="dg-current-dot" cx="${x+9}" cy="${y+9}" r="3.5" pointer-events="none"/>` : ''}</g>`;
    }).join('');
    return `<div class="dg-variant dg-${compact ? 'compact' : 'wide'}"><svg ${svgPlot} class="dg-sheet" viewBox="0 0 ${sheetWidth} ${height}" width="${sheetWidth}" height="${height}" aria-hidden="true" focusable="false">${meta}${wires}${trunk}${blocks}<g data-va-arrowheads>${tips.join('')}</g>${labels.join('')}</svg></div>`;
  }
  const key = indexed.map(e => `<li class="diagram-key-row" ${link(edgeId(e.i))}>${chip(paint(e.from),e.i+1)}<div><strong><bdi>${escape(e.label ?? `${byId.get(e.from).label} ${e.kind==='flow'?'→':'—'} ${byId.get(e.to).label}`)}</bdi></strong>${e.label ? ` <div class="dg-key-text"><bdi>${escape(`${byId.get(e.from).label} → ${byId.get(e.to).label}`)}</bdi></div>` : ''}<div class="dg-key-text"><bdi>${escape(e.text)}</bdi></div></div></li>`).join('');
  return diagram(`<div class="dg-shell">${variant(true)}${variant(false)}<div data-va-tip-lane></div>${key ? `<ul class="diagram-key" aria-label="Connections">${key}</ul>`:''}</div>`, tree ? 'Inspect the hierarchy' : 'Inspect the connected parts');
}

export function graphStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return stylesFor(id) + `
${s} .dg-shell { container-type: inline-size; max-inline-size: 820px; margin-inline: auto; }
${s} .dg-sheet { display:block; inline-size:100%; block-size:auto; direction:ltr; }
${s} .dg-wide { display:none; }
${s} :is(.dg-wire,.dg-halo) { fill:none; stroke-linecap:round; stroke-linejoin:round; vector-effect:non-scaling-stroke; }
${s} .dg-halo { stroke:var(--va-paper-2); stroke-width:6; pointer-events:none; }
${s} .dg-wire { stroke:var(--va-hue-ink); stroke-width:1.8; pointer-events:stroke; }
${s} .dg-feedback { stroke-width:2; }
${s} :is(.dg-tip,.dg-junction) { fill:var(--va-hue-ink); }
${s} .dg-block { fill:var(--va-hue-tint); stroke:var(--va-hue-mark); stroke-width:1.5; vector-effect:non-scaling-stroke; }
${s} :is(.dg-copy,.dg-badge) { block-size:100%; display:flex; align-items:center; justify-content:center; gap:5px; color:var(--va-ink); text-align:center; overflow-wrap:anywhere; }
${s} .dg-copy { font:650 19px/1.18 var(--va-sans); text-wrap:balance; }
${s} .dg-copy svg { height:15px; width:15px; flex:none; }
${s} .dg-compact .dg-copy { font-size:16px; }
${s} .dg-badge { overflow-wrap:normal; font:600 16px/1.1 var(--va-sans); padding-inline:3px; background:var(--va-paper); color:var(--va-hue-ink); border:1px solid var(--va-rule); border-radius:5px; }
${s} .dg-meta { font:650 17px/1.25 var(--va-sans); }
${s} .dg-key-text { color:var(--va-ink-3); }
${s} .dg-label-leader { fill:none; stroke:var(--va-rule); stroke-width:1; pointer-events:none; }
${s} .dg-shell .diagram-key { border-block-start:1px solid var(--va-grid); padding-block-start:8px; }
@container (min-width: 550px) {
  ${s} .dg-wide { display:block; }
  ${s} .dg-compact { display:none; }
}
@media (forced-colors:active) {
 ${s} :is(.dg-block,.dg-wire) { stroke:currentColor; }
 ${s} :is(.dg-tip,.dg-junction) { fill:currentColor; }
}
`;
}
