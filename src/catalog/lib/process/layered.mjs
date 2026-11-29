import { escape } from '../../drawing.mjs';
import { interfaceFace, labelFace, readingFace, titleFace } from './figure-type.mjs';

const WIDTH = 960;
const ordinal = i => String(i + 1).padStart(2, '0');
const round = n => Math.round(n * 100) / 100;
const key = (from, to) => `${from}/${to}`;
const noteFits = (node, width) => !!node.description && (width >= 125 || node.description.length <= 66);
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
export function layoutGraph(nodes, edges, fixedRanks, spine, compact = false) {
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
  const pitch = compact ? 4 : 8;
  const gutter = outer.length ? (compact ? 12 : 60) + outer.length * pitch : 0;
  const left = compact ? 10 : 42, right = sheetWidth - left - gutter;
  const field = right - left;
  const maxColumns = Math.max(...ranks.map(row => row.length));
  const width = n => Math.min(compact ? (n === 1 ? 222 : 156) : 318, field / (compact ? n : maxColumns) - (compact ? 8 : 14));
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
  let y = (compact ? 30 : 46) + (outer.length ? (compact ? 8 : 16) : 0);
  const byId = new Map(nodes.map(node => [node.id, node]));
  for (const [i, ids] of ranks.entries()) {
    const w = width(ids.length);
    const h = Math.max(compact ? 55 : 88, ...ids.map(id => {
      const node = byId.get(id), available = Math.max(22, w - (compact ? 15 : 34));
      if (!node.label) return 88;
      const title = estimateLines(node.label, available, compact ? 16 : 22) * (compact ? 20 : 27);
      const note = noteFits(node, w) ? 4 + estimateLines(node.description, available, compact ? 13 : 16) * (compact ? 19 : 23) : 0;
      return (compact ? 16 : 26) + title + note;
    }));
    bands.push({ y, h, rank: ranked.rankOf.get(ids[0]) });
    ids.forEach((id, j) => {
      const center = round(left + field * (j + .5) / ids.length);
      placed.set(id, { x: center - w / 2, y, w, h, center });
    });
    const routes = local.filter(e => rankOf.get(e.from) === i);
    // Separate horizontal channels; stagger label anchors in the channel instead of stacking on arrow tips.
    const groups = new Set(routes.map(e => shared.get(e)?.[0] ?? e));
    const space = Math.max(compact ? 60 : 78, (compact ? 30 : 28) + groups.size * (compact ? 29 : 36) + (routes.some(e => shared.has(e)) ? 18 : 0));
    gaps.push({ top: y + h, space, routes });
    y += h + space;
  }

  const port = (e, at, side, scope) => {
    const p = placed.get(e[at]);
    const other = at === 'from' ? 'to' : 'from';
    const group = r => at === 'from' ? shared.get(r)?.[0] ?? r : r;
    const peers = [...new Set(scope.filter(r => r[at] === e[at]).map(group))].sort((a, b) => placed.get(a[other]).center - placed.get(b[other]).center);
    const offset = peers.length > 1 ? ((peers.indexOf(group(e)) + 1) / (peers.length + 1) - .5) * (p.w - 24) : 0;
    return [round(p.center + offset), p.y + (side === 'bottom' ? p.h : 0)];
  };
  const connections = [];
  for (const gap of gaps) {
    const groups = [...new Set(gap.routes.map(e => shared.get(e)?.[0] ?? e))];
    for (const [i, e] of groups.entries()) {
      const [x, sy] = port(e, 'from', 'bottom', gap.routes);
      const siblings = shared.get(e);
      const turn = gap.top + (siblings ? (compact ? 42 : 40) : (compact ? 27 : 30)) + i * (compact ? 29 : 36);
      if (siblings) {
        const targets = siblings.map(r => port(r, 'to', 'top', gap.routes));
        const columns = [x, ...targets.map(p => p[0])];
        const fan = { edge: e, peers: siblings, points: [[x, sy], [x, turn]], bus: [[Math.min(...columns), turn], [Math.max(...columns), turn]] };
        fans.push(fan);
        siblings.forEach((edge, j) => connections.push({ edge, fan, points: [[targets[j][0], turn], targets[j]], feedback: false }));
      } else {
        const [u, ey] = port(e, 'to', 'top', gap.routes);
        connections.push({ edge: e, points: [[x, sy], [x, turn], [u, turn], [u, ey]], feedback: false });
      }
    }
  }
  const above = new Map();
  for (const [i, e] of outer.entries()) {
    const a = placed.get(e.from), b = placed.get(e.to);
    const [sx, sy] = port(e, 'from', 'bottom', outer), [tx, ty] = port(e, 'to', 'top', outer);
    // Shift outer connectors away from the ordinary in/out ports.
    const x = round(Math.min(a.x + a.w - 10, sx + a.w * .32));
    const u = round(Math.min(b.x + b.w - 10, tx + b.w * .32));
    const sourceRank = rankOf.get(e.from), targetRank = rankOf.get(e.to);
    const row = gaps[sourceRank], leg = row.top + row.space - 11 - (compact ? 3 : 6) * (i % 5);
    const n = above.get(targetRank) ?? 0;
    above.set(targetRank, n + 1);
    const approach = ty - 11 - (compact ? 3 : 6) * (n % 5);
    const rail = right + (compact ? 6 : 24) + pitch * i;
    connections.push({ edge: e, points: [[x, sy], [x, leg], [rail, leg], [rail, approach], [u, approach], [u, ty]], feedback: feedback.has(e) });
  }
  const height = Math.max(y - gaps.at(-1).space + 42, ...connections.map(c => Math.max(...c.points.map(p => p[1])) + 42));
  return { ranks, placed, bands, connections, fans, height, crossings, sheetWidth };
}

function edgeCaption(text) {
  // Don't invent summaries from prose. Long full relations stay directly associated with their endpoints below the sheet.
  return text.length <= 76 ? text : '';
}
const transfer = (e, names) => `<span class="dg-destination">${e.kind === 'flow' ? '→' : '—'} <bdi>${escape(names.get(e.to))}</bdi></span><span class="dg-meaning"><bdi>${escape(e.label ? `${e.label} · ${e.text}` : e.text)}</bdi></span>`;

export function layeredDiagram({ nodes, edges, stages, spine, label = 'Stage', directed = true }) {
  const grouped = new Map();
  for (const edge of edges) {
    const id = key(edge.from, edge.to);
    if (!grouped.has(id)) grouped.set(id, { ...edge, notes: [] });
    grouped.get(id).notes.push(edge.label ?? edge.text);
  }
  const byId = new Map(nodes.map(n => [n.id, n]));
  const names = new Map(nodes.map(n => [n.id, n.label]));
  const sheet = compact => {
    const { ranks, placed, bands, connections, fans, height, sheetWidth } = layoutGraph(nodes, [...grouped.values()], stages, spine, compact);
    const inset = compact ? 1 : 14, top = compact ? 22 : 36, pad = compact ? 7 : 12;
    const groups = bands.map(({ y, h, rank }, i) => `<rect class="dg-band" x="${inset}" y="${y - top}" width="${sheetWidth - 2 * inset}" height="${h + top + 10}" rx="6"/>${rank === bands[i - 1]?.rank ? '' : `<text class="dg-meta" x="${inset + 8}" y="${y - (compact ? 7 : 13)}">${compact ? ordinal(rank) : `${escape(label)} ${ordinal(rank)}`}</text>`}`).join('');
    const segments = [...fans.flatMap(f => [f.points, f.bus]), ...connections.map(c => c.points)];
    const wire = (points, dashed, cls = '') => `<path class="dg-wire${dashed ? ' dg-dashed' : ''}${cls}" d="${points.map((p, i) => `${i ? 'L' : 'M'} ${p.join(' ')}`).join(' ')}"/>`;
    const undirected = e => e.kind !== 'flow';
    const trunk = fans.map(({ edge, points, bus }) => wire(points, undirected(edge), ' dg-trunk') + wire(bus, undirected(edge)) + `<circle class="dg-tip" cx="${points[1][0]}" cy="${points[1][1]}" r="3"/>`).join('');
    const links = connections.map(({ points, edge, feedback }) => {
      const [x, y] = points.at(-1), tip = compact ? 7 : 10;
      return wire(points, feedback || undirected(edge)) + (directed && !undirected(edge) ? `<path class="dg-tip" d="M ${x} ${y} l -4 -${tip} h 8 Z"/>` : '');
    }).join('');
    const blocks = ranks.flat().map(id => {
      const { x, y, w, h } = placed.get(id), node = byId.get(id);
      return `<g data-dg-node="${escape(id)}"><rect class="dg-block" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/><path class="dg-accent" d="M ${x + 1} ${y + 8} v ${h - 16}"/><foreignObject x="${x + pad}" y="${y + 5}" width="${Math.max(0, w - 2 * pad)}" height="${h - 10}"><div class="dg-copy"><bdi>${escape(node.label)}</bdi>${noteFits(node, w) ? `<span><bdi>${escape(node.description)}</bdi></span>` : ''}</div></foreignObject></g>`;
    }).join('');
    // A label candidate is aligned to a particular segment, not to an edge's bounding box.
    // If other routes are too close, report the full relationship next to the sheet instead.
    const obstacles = [...placed.values(), ...bands.map(({ y }) => ({ x: inset + 6, y: y - top + 2, w: compact ? 20 : 112, h: compact ? 17 : 24 }))];
    const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const occupied = [], annotated = new Set();
    const words = [...fans, ...connections.filter(c => !c.fan)].map(c => {
      const caption = edgeCaption(captionOf(c.edge));
      if (!caption) return '';
      const size = compact ? 13 : 15, w = Math.min(compact ? 120 : 286, Math.max(42, [...caption].length * size * .63 + 13));
      const h = 8 + estimateLines(caption, w - 12, size) * (compact ? 16 : 19);
      const intervals = c.points.slice(1).map((p, i) => [c.points[i], p]);
      const adjacent = intervals.flatMap(([[x, y], [u, v]]) => {
        if (x === u && Math.abs(v - y) >= 15) {
          return [.5, .32, .68].flatMap(t => [[x + 5, y + (v - y) * t - h / 2], [x - w - 5, y + (v - y) * t - h / 2]]);
        }
        if (y !== v || Math.abs(u - x) < 20) return [];
        return [.5, .35, .65].flatMap(t => [[x + (u - x) * t - w / 2, y - h - 5], [x + (u - x) * t - w / 2, y + 5]]);
      });
      // A backed name may interrupt the middle of a long straight segment.
      // It must not cover a junction, a bend, an arrowhead or another route.
      const inline = intervals.flatMap(([[x, y], [u, v]], i) => {
        if (x === u && Math.abs(v - y) >= h + 25) return [[x - w / 2, (y + v - h) / 2, i]];
        if (y === v && Math.abs(u - x) >= w + 22) return [[(x + u - w) / 2, y - h / 2, i]];
        return [];
      });
      const spot = [...adjacent, ...inline].map(([x, y, segment]) => ({ x: round(x), y: round(y), w, h, segment })).find(b => b.x >= inset + 2 && b.x + w <= sheetWidth - inset - 2 && b.y >= 8 && b.y + h <= height - 5 &&
        ![...occupied, ...obstacles].some(a => overlaps(a, b)) && !segments.some(p => p.slice(1).some(([x, y], i) => {
          if (p === c.points && i === b.segment) return false;
          const [u, v] = p[i];
          return overlaps(b, { x: Math.min(x, u) - 4, y: Math.min(y, v) - 4, w: Math.abs(x - u) + 8, h: Math.abs(y - v) + 8 });
        })));
      if (!spot) return '';
      occupied.push(spot);
      for (const e of c.peers ?? [c.edge]) annotated.add(key(e.from, e.to));
      return `<foreignObject x="${spot.x}" y="${spot.y}" width="${round(w)}" height="${h}"><div class="dg-edge-label"><bdi>${escape(caption)}</bdi></div></foreignObject>`;
    }).join('');
    const remaining = edges.filter(e => !annotated.has(key(e.from, e.to)));
    return `<div class="dg-variant dg-${compact ? 'compact' : 'wide'}">${compact ? `<p class="dg-sheet-key">${escape(label)} order</p>` : ''}<svg class="dg-sheet" viewBox="0 0 ${sheetWidth} ${height}" width="${sheetWidth}" height="${height}" aria-hidden="true" focusable="false">${groups}${trunk}${links}${blocks}${words}</svg>${remaining.length ? `<ul class="dg-edge-notes" aria-label="Additional connections">${remaining.map(e => `<li><bdi>${escape(names.get(e.from))}</bdi> ${transfer(e, names)}</li>`).join('')}</ul>` : ''}</div>`;
  };
  const maxColumns = Math.max(...rankGraph(nodes, [...grouped.values()], stages, spine).ranks.map(r => r.length));
  return `<div class="dg-shell${maxColumns <= 5 ? ' dg-has-wide' : ''}">${sheet(true)}${maxColumns <= 5 ? sheet(false) : ''}</div>`;
}

export function layeredStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .dg-shell { container-type: inline-size; max-inline-size: 960px; margin-inline: auto; }
${s} .dg-sheet { display: block; inline-size: 100%; block-size: auto; direction: ltr; }
${s} .dg-compact { max-inline-size: 490px; margin-inline: auto; }
${s} .dg-wide { display: none; }
${s} .dg-sheet-key { margin: 0 0 2px; font: ${labelFace()}; color: var(--va-hue-ink); }
${s} .dg-band { fill: var(--va-paper-2); stroke: var(--va-grid); }
${s} .dg-meta { fill: var(--va-muted); font: 15px 'JetBrains Mono', monospace; }
${s} .dg-wire { fill: none; stroke: var(--va-hue-ink); stroke-width: 2; stroke-linejoin: round; }
${s} .dg-dashed { stroke-dasharray: 8 5; }
${s} .dg-tip { fill: var(--va-hue-ink); }
${s} .dg-block { fill: var(--va-paper); stroke: var(--va-hue-mark); stroke-width: 1.5; }
${s} .dg-accent { stroke: var(--va-hue-mark); stroke-width: 4; }
${s} .dg-current .dg-block { fill: var(--va-hue-tint); stroke-width: 4; stroke-dasharray: 9 5; }
${s} .dg-copy { block-size: 100%; overflow: hidden; display: flex; flex-direction: column; justify-content: center; padding-inline: 3px; gap: 4px; font: ${titleFace(22)}; }
${s} .dg-copy span { color: var(--va-ink-3); font: ${readingFace(16)}; }
${s} .dg-edge-label { display: grid; align-content: center; block-size: 100%; padding: 2px 5px; border: 1px solid var(--va-grid); border-radius: 4px; background: var(--va-paper); font: ${interfaceFace(15)}; }
${s} .dg-compact .dg-copy { padding-inline: 0; font: ${titleFace(16)}; }
${s} .dg-compact .dg-copy span { font: ${readingFace(13)}; }
${s} .dg-compact .dg-edge-label { font: ${interfaceFace(13)}; }
${s} .dg-compact .dg-meta { font: ${labelFace(12)}; }
${s} .dg-compact .dg-wire { stroke-width: 1.35; }
${s} .dg-compact .dg-dashed { stroke-dasharray: 5 4; }
${s} .dg-compact .dg-accent { stroke-width: 2.5; }
${s} .dg-edge-notes { margin: 0; padding: 0; list-style: none; }
${s} .dg-edge-notes li { padding: 6px 10px; border-block-start: 1px solid var(--va-grid); font: ${readingFace(14)}; }
${s} .dg-edge-notes .dg-meaning::before { content: ' · '; }
${s} .dg-destination { color: var(--va-hue-ink); font-weight: 600; }
@container (min-width: 620px) {
  ${s} .dg-has-wide .dg-wide { display: block; }
  ${s} .dg-has-wide .dg-compact { display: none; }
}
@media (forced-colors: active) {
  ${s} :is(.dg-wire, .dg-block, .dg-accent) { stroke: currentColor; }
  ${s} :is(.dg-tip, .dg-meta) { fill: currentColor; }
  ${s} .dg-edge-label { border-color: currentColor; }
}`;
}
