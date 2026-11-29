import { escape } from '../../drawing.mjs';

const WIDTH = 960;
const ordinal = i => String(i + 1).padStart(2, '0');
const round = n => Math.round(n * 100) / 100;
const key = (from, to) => `${from}/${to}`;
const noteFits = (node, width) => width >= 228 && node.description?.length <= 128;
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
export function layoutGraph(nodes, edges, fixedRanks, spine) {
  const { ranks, rankOf, feedback, crossings } = rankGraph(nodes, edges, fixedRanks, spine);
  const local = edges.filter(e => rankOf.get(e.to) === rankOf.get(e.from) + 1 && !feedback.has(e));
  const outer = edges.filter(e => !local.includes(e));
  const gutter = outer.length ? 60 + Math.min(outer.length, 20) * 8 : 0;
  const left = 42, right = WIDTH - 42 - gutter;
  const field = right - left;
  const width = Math.min(318, (field / Math.max(...ranks.map(row => row.length))) - 14);
  const placed = new Map(), bands = [], gaps = [];
  let y = 46 + (outer.length ? 16 : 0);
  const byId = new Map(nodes.map(node => [node.id, node]));
  for (const [i, ids] of ranks.entries()) {
    const h = Math.max(88, ...ids.map(id => {
      const node = byId.get(id), available = Math.max(22, width - 34);
      if (!node.label) return 88;
      const title = estimateLines(node.label, available, 22) * 25;
      const note = noteFits(node, width) ? 5 + estimateLines(node.description, available, 16) * 20 : 0;
      return 26 + title + note;
    }));
    bands.push({ y, h });
    ids.forEach((id, j) => {
      const center = round(left + field * (j + .5) / ids.length);
      placed.set(id, { x: center - width / 2, y, w: width, h, center });
    });
    const routes = local.filter(e => rankOf.get(e.from) === i);
    // Separate horizontal channels; stagger label anchors in the channel instead of stacking on arrow tips.
    const space = Math.max(74, 24 + routes.length * 34);
    gaps.push({ top: y + h, space, routes });
    y += h + space;
  }

  const port = (e, at, side, scope) => {
    const p = placed.get(e[at]);
    const other = at === 'from' ? 'to' : 'from';
    const peers = scope.filter(r => r[at] === e[at]).sort((a, b) => placed.get(a[other]).center - placed.get(b[other]).center);
    const offset = peers.length > 1 ? ((peers.indexOf(e) + 1) / (peers.length + 1) - .5) * (p.w - 24) : 0;
    return [round(p.center + offset), p.y + (side === 'bottom' ? p.h : 0)];
  };
  const connections = [];
  for (const gap of gaps) for (const [i, e] of gap.routes.entries()) {
    const [x, sy] = port(e, 'from', 'bottom', gap.routes);
    const [u, ey] = port(e, 'to', 'top', gap.routes);
    const turn = gap.top + 28 + i * 34;
    const labelMid = Math.abs(x - u) > 130 ? (x + u) / 2 : u + (u > field * .69 ? -145 : 145);
    connections.push({ edge: e, points: [[x, sy], [x, turn], [u, turn], [u, ey]], label: [labelMid, turn - 34], feedback: false });
  }
  const above = new Map();
  for (const [i, e] of outer.entries()) {
    const a = placed.get(e.from), b = placed.get(e.to);
    const [sx, sy] = port(e, 'from', 'bottom', outer), [tx, ty] = port(e, 'to', 'top', outer);
    // Shift outer connectors away from the ordinary in/out ports.
    const x = round(Math.min(a.x + a.w - 10, sx + a.w * .32));
    const u = round(Math.min(b.x + b.w - 10, tx + b.w * .32));
    const sourceRank = rankOf.get(e.from), targetRank = rankOf.get(e.to);
    const row = gaps[sourceRank], leg = row.top + row.space - 18 - 7 * (i % 5);
    const n = above.get(targetRank) ?? 0;
    above.set(targetRank, n + 1);
    const approach = ty - 13 - 6 * (n % 5);
    const rail = right + 24 + 8 * i;
    connections.push({ edge: e, points: [[x, sy], [x, leg], [rail, leg], [rail, approach], [u, approach], [u, ty]],
      label: [(right + x) / 2, leg + 4], feedback: feedback.has(e) });
  }
  const height = Math.max(y - gaps.at(-1).space + 42, ...connections.map(c => Math.max(...c.points.map(p => p[1])) + 42));
  return { ranks, placed, bands, connections, height, crossings };
}

function edgeCaption(text) {
  // Don't invent summaries from prose. Long full relations stay directly associated with their endpoints below the sheet.
  return text.length <= 76 ? text : '';
}
const transfer = (e, names) => `<span class="dg-destination">${e.kind === 'flow' ? '→' : '—'} <bdi>${escape(names.get(e.to))}</bdi></span><span class="dg-meaning"><bdi>${escape(e.label ? `${e.label} · ${e.text}` : e.text)}</bdi></span>`;

export function layeredDiagram({ nodes, edges, stages, spine, label = 'Stage', directed = true, extra = '' }) {
  const grouped = new Map();
  for (const edge of edges) {
    const id = key(edge.from, edge.to);
    if (!grouped.has(id)) grouped.set(id, { ...edge, notes: [] });
    grouped.get(id).notes.push(edge.label ?? edge.text);
  }
  const { ranks, placed, bands, connections, height } = layoutGraph(nodes, [...grouped.values()], stages, spine);
  const byId = new Map(nodes.map(n => [n.id, n]));
  const names = new Map(nodes.map(n => [n.id, n.label]));
  const groups = ranks.map((ids, i) => {
    const { y, h } = bands[i];
    return `<rect class="dg-band" x="14" y="${y - 36}" width="932" height="${h + 51}" rx="8"/><text class="dg-meta" x="30" y="${y - 13}">${escape(label)} ${ordinal(i)}</text>`;
  }).join('');
  const links = connections.map(({ points, edge, feedback }) => {
    const [x, y] = points.at(-1);
    return `<path class="dg-wire${feedback || edge.kind !== 'flow' ? ' dg-dashed' : ''}" d="${points.map((p, i) => `${i ? 'L' : 'M'} ${p.join(' ')}`).join(' ')}"/>${directed && edge.kind === 'flow' ? `<path class="dg-tip" d="M ${x} ${y} l -5 -10 h 10 Z"/>` : ''}`;
  }).join('');
  const blocks = ranks.flat().map(id => {
    const { x, y, w, h } = placed.get(id), { label, description } = byId.get(id);
    return `<g data-dg-node="${escape(id)}"><rect class="dg-block" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><path class="dg-accent" d="M ${x + 1} ${y + 9} v ${h - 18}"/><foreignObject x="${x + 12}" y="${y + 7}" width="${Math.max(0, w - 24)}" height="${h - 14}"><div class="dg-copy"><bdi>${escape(label)}</bdi>${noteFits({ description }, w) ? `<span><bdi>${escape(description)}</bdi></span>` : ''}</div></foreignObject></g>`;
  }).join('');
  // Place a backed name beside the route only if it avoids every other route segment and label.
  const occupied = [], annotated = new Set();
  const words = connections.map(c => {
    const caption = edgeCaption(c.edge.notes.join(' · '));
    if (!caption) return '';
    const w = Math.min(286, Math.max(115, caption.length * 9 + 16));
    const h = caption.length > 58 ? 72 : caption.length > 29 ? 52 : 28;
    const [mx] = c.label, [x, turn] = c.points[1], [u] = c.points.at(-1);
    const candidates = [[mx, turn - h - 5], [mx, turn + 5], ...[x, u].flatMap(port => [port - w / 2 - 9, port + w / 2 + 9].flatMap(m => [[m, turn - h / 2], [m, turn + 5], [m, turn - h - 5]]))];
    const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const spot = candidates.map(([cx, y]) => ({ x: round(cx - w / 2), y, w, h })).find(b => b.x >= 16 && b.x + w <= WIDTH - 16 && b.y >= 14 && b.y + h <= height - 6 &&
      ![...occupied, ...placed.values(), ...bands.map(({ y }) => ({ x: 23, y: y - 33, w: 117, h: 26 }))].some(a => overlaps(a, b)) &&
      !connections.some(r => r.points.slice(1).some(([x, y], i) => {
        const [u, v] = r.points[i];
        return overlaps(b, { x: Math.min(x, u) - 3, y: Math.min(y, v) - 3, w: Math.abs(x - u) + 6, h: Math.abs(y - v) + 6 });
      })));
    if (!spot) return '';
    occupied.push(spot);
    annotated.add(key(c.edge.from, c.edge.to));
    return `<foreignObject x="${spot.x}" y="${spot.y}" width="${w}" height="${h}"><div class="dg-edge-label"><bdi>${escape(caption)}</bdi></div></foreignObject>`;
  }).join('');
  const remaining = edges.filter(e => !annotated.has(key(e.from, e.to)));
  const edgeNotes = remaining.length ? `<ul class="dg-edge-notes" aria-label="Additional connections">${remaining.map(e => `<li><bdi>${escape(names.get(e.from))}</bdi> ${transfer(e, names)}</li>`).join('')}</ul>` : '';
  const showSheet = Math.max(...ranks.map(row => row.length)) <= 5;
  return `<div class="dg-shell${showSheet ? ' dg-has-sheet' : ''}"><svg class="dg-sheet" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" aria-hidden="true" focusable="false">${groups}${links}${blocks}${words}</svg>${edgeNotes}
    <div class="dg-readable">${extra}${ranks.map((ids, i) => `<section class="dg-rank" aria-label="${escape(label)} ${i + 1}"><p class="dg-rank-title">${escape(label)} ${ordinal(i)}</p><div class="dg-grid">${ids.map(id => {
      const n = byId.get(id), outgoing = edges.filter(e => e.from === id);
      return `<article class="dg-card" data-dg-node="${escape(id)}"><h3><bdi>${escape(n.label)}</bdi></h3><p><bdi>${escape(n.description)}</bdi></p>${outgoing.length ? `<ul aria-label="Connections from ${escape(n.label)}">${outgoing.map(e => `<li>${transfer(e, names)}</li>`).join('')}</ul>` : ''}</article>`;
    }).join('')}</div></section>`).join('')}</div></div>`;
}

export function layeredStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .dg-shell { container-type: inline-size; max-inline-size: 960px; margin-inline: auto; }
${s} .dg-sheet { display: none; inline-size: 100%; block-size: auto; direction: ltr; }
${s} .dg-band { fill: var(--va-paper-2); stroke: var(--va-grid); }
${s} .dg-meta { fill: var(--va-muted); font: 15px 'JetBrains Mono', monospace; }
${s} .dg-wire { fill: none; stroke: var(--va-hue-ink); stroke-width: 2; stroke-linejoin: round; }
${s} .dg-dashed { stroke-dasharray: 8 5; }
${s} .dg-tip { fill: var(--va-hue-ink); }
${s} .dg-block { fill: var(--va-paper); stroke: var(--va-hue-mark); stroke-width: 1.5; }
${s} .dg-accent { stroke: var(--va-hue-mark); stroke-width: 4; }
${s} .dg-current .dg-block { fill: var(--va-hue-tint); stroke-width: 4; stroke-dasharray: 9 5; }
${s} .dg-current.dg-card { background: var(--va-hue-tint); border-inline-start-width: 6px; }
${s} .dg-copy { block-size: 100%; overflow: hidden; display: flex; flex-direction: column; justify-content: center; padding-inline: 5px; gap: 5px; font: 500 22px/1.12 'Source Serif 4', Georgia, serif; }
${s} .dg-copy span { color: var(--va-ink-3); font: 16px/1.25 'Inter Tight', system-ui, sans-serif; }
${s} .dg-edge-label { display: grid; align-content: center; block-size: 100%; padding: 2px 6px; border: 1px solid var(--va-grid); border-radius: 4px; background: var(--va-paper); font: 16px/1.15 'Inter Tight', system-ui, sans-serif; }
${s} .dg-readable { display: grid; gap: 12px; }
${s} .dg-edge-notes { display: none; margin: 0; padding: 0; list-style: none; }
${s} .dg-edge-notes li { padding: 6px 10px; border-block-start: 1px solid var(--va-grid); font: 13px/1.5 'Inter Tight', system-ui, sans-serif; }
${s} .dg-edge-notes :is(.dg-destination, .dg-meaning) { display: inline; }
${s} .dg-edge-notes .dg-meaning::before { content: ' · '; }
${s} .dg-rank { background: var(--va-paper-2); padding: 10px; border: 1px solid var(--va-grid); border-radius: 8px; }
${s} .dg-rank-title { margin: 0 0 8px; color: var(--va-hue-ink); font: 500 12px/1.4 'JetBrains Mono', monospace; }
${s} .dg-grid { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 168px), 1fr)); }
${s} .dg-card { min-inline-size: 0; padding: 10px; background: var(--va-paper); border: 1px solid var(--va-grid); border-inline-start: 3px solid var(--va-hue-mark); border-radius: 4px; }
${s} .dg-card h3 { margin: 0; font: 500 18px/1.25 'Source Serif 4', Georgia, serif; }
${s} .dg-card p { margin: 5px 0; font: 14px/1.4 'Inter Tight', system-ui, sans-serif; color: var(--va-ink-3); }
${s} .dg-card ul { margin: 7px 0 0; padding: 0; list-style: none; }
${s} .dg-card li { border-block-start: 1px solid var(--va-grid); padding-block: 6px; font: 13px/1.4 'Inter Tight', system-ui, sans-serif; }
${s} .dg-destination { display: block; color: var(--va-hue-ink); font-weight: 600; }
@container (min-width: 620px) {
  ${s} .dg-has-sheet .dg-sheet { display: block; }
  ${s} .dg-has-sheet .dg-readable { display: none; }
  ${s} .dg-has-sheet .dg-edge-notes { display: block; }
}
@media (forced-colors: active) {
  ${s} :is(.dg-wire, .dg-block, .dg-accent) { stroke: currentColor; }
  ${s} :is(.dg-tip, .dg-meta) { fill: currentColor; }
  ${s} :is(.dg-card, .dg-edge-label) { border-color: currentColor; }
}`;
}
