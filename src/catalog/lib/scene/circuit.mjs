import { geometry, line, n, path } from './core.mjs';

export const symbols = ['cell', 'resistor', 'lamp', 'switch', 'fuse', 'breaker', 'earth', 'junction'];
export const directions = ['right', 'down', 'left', 'up'];
const vectors = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const STEP = 22, PAD = 22;
export const pos = ({ x, y }) => [PAD + x * STEP, PAD + y * STEP];
export const orientation = (p, port) => p.symbol === 'junction' ? 'at the dot' : p.symbol === 'earth' ? 'top' : directions[(directions.indexOf(p.facing) + (port === 'a' ? 2 : 0)) % 4];
export function ports(p) {
  const { x, y } = p.at;
  if (p.symbol === 'junction') return { a: { x, y } };
  if (p.symbol === 'earth') return { a: { x, y: y - 1 } };
  const [dx, dy] = vectors[directions.indexOf(p.facing)];
  return { a: { x: x - dx, y: y - dy }, b: { x: x + dx, y: y + dy } };
}

export const same = (a, b) => a.x === b.x && a.y === b.y;
const spans = (a, b, q) => q >= Math.min(a, b) && q <= Math.max(a, b);
export const on = ({ a, b }, q) => spans(a.x, b.x, q.x) && spans(a.y, b.y, q.y);
const edge = (s, point) => same(s.a, point) || same(s.b, point);
const ownEnd = (wire, q) => same(wire.points[0], q) || same(wire.points.at(-1), q);

export function checkWires(wires, terminals, nodes) {
  const all = [];
  wires.forEach((w, i) => {
    const at = `/fields/wires/${i}/via`, centers = nodes.filter(node => node.symbol !== 'junction').map(node => node.at);
    for (let j = 1; j < w.points.length; j++) {
      const a = w.points[j - 1], b = w.points[j];
      geometry(!same(a, b) && (a.x === b.x || a.y === b.y), at, 'Circuit wires use nonzero horizontal or vertical segments.', 'Add or adjust a right-angle waypoint.');
      const segment = { i, j, a, b, horizontal: a.y === b.y, gaps: [] };
      geometry(!centers.some(p => on(segment, p)) && terminals.every(t => !on(segment, t.point) ||
        (edge(segment, t.point) && ownEnd(w, t.point))), at, 'The wire passes through a symbol or terminal without connecting to it.', 'Route around the symbol, or end the wire on its admitted terminal.');
      for (const s of all) {
        const sameWire = i === s.i;
        if (segment.horizontal === s.horizontal) {
          const along = segment.horizontal ? 'x' : 'y', across = segment.horizontal ? 'y' : 'x';
          if (s.a[across] !== a[across]) continue;
          const low = Math.max(Math.min(a[along], b[along]), Math.min(s.a[along], s.b[along]));
          const high = Math.min(Math.max(a[along], b[along]), Math.max(s.a[along], s.b[along]));
          if (low > high) continue;
          const q = { [along]: low, [across]: a[across] };
          geometry(low === high && (sameWire ? j === s.j + 1 : ownEnd(w, q) && ownEnd(wires[s.i], q)), at,
            'Wires overlap or meet without a shared terminal.', 'Use disjoint routes. For a join, end the wires on a shared terminal or junction.');
        } else {
          const [h, v] = segment.horizontal ? [segment, s] : [s, segment];
          const q = { x: v.a.x, y: h.a.y };
          if (!on(h, q) || !on(v, q)) continue;
          if (sameWire && j === s.j + 1 && same(a, s.b)) continue;
          if (!sameWire && ownEnd(w, q) && ownEnd(wires[s.i], q)) continue;
          geometry(!sameWire && !edge(h, q) && !edge(v, q), at, 'A wire meets another at a bend or ends without a shared terminal.', 'Use a junction for a join, or cross away from bends and terminals.');
          h.gaps.push(q);
        }
      }
      all.push(segment);
    }
  });
  return all;
}

export function drawWire({ a, b, horizontal, gaps }) {
  if (!horizontal || !gaps.length) return line(...pos(a), ...pos(b), 'scene-edge');
  const x = Math.min(...[a, b].map(p => pos(p)[0])), end = Math.max(...[a, b].map(p => pos(p)[0])), [, y] = pos(a);
  const jumps = [...new Set(gaps.map(p => pos(p)[0]))].sort((a, b) => a - b);
  return path(`M ${x} ${y} ${jumps.map(x => `H ${x - 5} M ${x + 5} ${y}`).join(' ')} H ${end}`);
}

const dot = (x, y, r, cls) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
export function drawSymbol(p) {
  const local = {
    cell: () => path('M -22 0 H -4 M 4 0 H 22 M -4 -11 V 11 M 4 -6 V 6') + path('M -12 -15 H -6 M -9 -18 V -12', 'scene-leader'),
    resistor: () => path('M -22 0 H -15 L -12 -5 -7 5 -2 -5 3 5 8 -5 13 5 16 0 H 22'),
    lamp: () => path('M -22 0 H -10 M 10 0 H 22') + dot(0, 0, 10, 'scene-paper') + path('M -6.8 -6.8 L 6.8 6.8 M -6.8 6.8 L 6.8 -6.8'),
    fuse: () => `<rect class="scene-paper" x="-11" y="-5" width="22" height="10"/>${path('M -22 0 H 22')}`,
    switch: () => contacts(p.state),
    breaker: () => contacts(p.state, true),
    earth: () => path('M 0 -22 V -1 M -9 -1 H 9 M -6 3 H 6 M -3 7 H 3'),
    junction: () => dot(0, 0, 3.15, 'scene-dot'),
  }[p.symbol]();
  const [x, y] = pos(p.at);
  const turn = ['earth', 'junction'].includes(p.symbol) ? 0 : directions.indexOf(p.facing) * 90;
  return `<g data-symbol="${p.symbol}" transform="translate(${n(x)} ${n(y)}) rotate(${turn})">${local}</g>`;
}

function contacts(state, breaker = false) {
  // The cross at the fixed contact distinguishes the IEC-style breaker from a plain switch.
  const fixed = breaker ? path('M 5 -3 L 11 3 M 5 3 L 11 -3') : dot(8, 0, 2, 'scene-paper');
  return path(`M -22 0 H -10 M ${breaker ? 8 : 10} 0 H 22`) + path(state === 'open' ? 'M -8 0 L 6 -10' : 'M -8 0 H 8') + dot(-8, 0, 2, 'scene-paper') + fixed;
}
