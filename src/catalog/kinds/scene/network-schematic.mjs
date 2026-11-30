import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
import { badge, bindLink, bindNotes, bindParts, choice, composition, geometry, key, line, LIMIT, notesField, relationsFallback, point, sceneExample, sceneStyles, shapeGroup, svg, unique } from '../../lib/scene/core.mjs';
import { checkWires, directions, drawSymbol, drawWire, orientation, ports, pos, same, STEP, PAD, symbols } from '../../lib/scene/circuit.mjs';

export const id = 'network-schematic';
const X = 16, Y = 12, gridPoint = point(X, Y);
const component = object({ entity: identifier, symbol: choice(...symbols), at: gridPoint, facing: choice(...directions), state: { ...identifier, description: 'Required for switch or breaker; forbidden for other symbols. The checked claim must read exactly Open or Closed (case-insensitive, no punctuation or extra text). Send its claim ID, not the state text.' }, badge: gridPoint }, ['entity', 'symbol', 'at']);
const wire = object({ relation: identifier, fromPort: choice('a', 'b'), toPort: choice('a', 'b'), via: list(gridPoint, 1, 10) }, ['relation', 'fromPort', 'toPort']);
export const schema = object({ parts: list(component, 2, LIMIT), wires: list(wire, 1, 24), notes: notesField }, ['parts', 'wires']);

const inGrid = ({ x, y }) => x >= 0 && x <= X && y >= 0 && y <= Y;
const description = p => p.state ? `${p.state === 'open' ? 'Open' : 'Closed'}. ${p.description}` : p.description;
const labels = { cell: 'Cell', resistor: 'Resistor', lamp: 'Lamp', switch: 'Switch', fuse: 'Fuse', breaker: 'Circuit breaker', earth: 'Earth', junction: 'Junction' };
const tag = p => `${labels[p.symbol]}${p.state ? ` · ${p.state}` : ''}`;
const terminal = (p, port) => p.symbol === 'cell' ? `${port === 'a' ? 'positive' : 'negative'} terminal (${orientation(p, port)})` :
  p.symbol === 'junction' ? 'joined at the dot' : `${orientation(p, port)} terminal`;
const hasState = p => p.symbol === 'switch' || p.symbol === 'breaker';

export function compile({ parts, wires, notes }, ctx) {
  const placed = bindParts(parts, ctx).map((p, i) => {
    const at = `/fields/parts/${i}`;
    requireAt(hasState(p) === !!p.state, `${at}/state`, 'Use a state claim on a switch or breaker, and only on those symbols.', { code: 'symbol-mismatch' });
    const state = p.state ? ctx.claim(p.state, `${at}/state`).toLowerCase() : null;
    requireAt(!state || state === 'open' || state === 'closed', `${at}/state`, 'The state claim must read “Open” or “Closed”.', { code: 'symbol-mismatch' });
    requireAt(!['junction', 'earth'].includes(p.symbol) || !p.facing, `${at}/facing`, 'Earth and junction symbols have a fixed orientation.', { code: 'symbol-mismatch' });
    const part = { ...p, facing: p.facing ?? 'right', state };
    const keyAt = p.badge ?? { x: p.at.x, y: p.at.y < 2 ? p.at.y + 1.4 : p.at.y - 1.4 };
    geometry(!p.badge || (Math.hypot(keyAt.x - p.at.x, keyAt.y - p.at.y) >= .95 && Math.hypot(keyAt.x - p.at.x, keyAt.y - p.at.y) <= 3), `${at}/badge`, 'The circuit label is too close to or too far from its symbol.', 'Place the badge between one and three grid units from its symbol.');
    return { ...part, ports: ports(part), keyAt };
  });
  const occupied = [], terminals = [];
  placed.forEach((p, i) => {
    const at = `/fields/parts/${i}/at`;
    const positions = p.symbol === 'junction' ? Object.values(p.ports) : [p.at, ...Object.values(p.ports)];
    geometry(positions.every(q => inGrid(q) && occupied.every(other => !same(q, other))), at, 'A symbol or its terminal overlaps another symbol or leaves the circuit grid.', 'Move the symbol so all of its terminals have their own grid points.');
    occupied.push(...positions);
    terminals.push(...Object.entries(p.ports).map(([port, point]) => ({ id: p.id, port, point })));
  });
  const used = new Set(), byId = new Map(placed.map(p => [p.id, p]));
  const routes = wires.map((w, i) => {
    const at = `/fields/wires/${i}`;
    unique(used, w.relation, `${at}/relation`);
    const r = bindLink(w.relation, byId, ctx, `${at}/relation`);
    requireAt(r.kind === 'linked', `${at}/relation`, 'A circuit wire needs a linked relationship.', { code: 'relationship-mismatch' });
    const from = r.a.ports[w.fromPort], to = r.b.ports[w.toPort];
    requireAt(from, `${at}/fromPort`, 'The source symbol does not have that terminal.', { code: 'symbol-mismatch' });
    requireAt(to, `${at}/toPort`, 'The destination symbol does not have that terminal.', { code: 'symbol-mismatch' });
    return { points: [from, ...(w.via ?? []), to], text: `${r.a.label} (${terminal(r.a, w.fromPort)}) — ${r.b.label} (${terminal(r.b, w.toPort)}): ${r.text}` };
  });
  const at = '/fields/wires';
  geometry(routes.reduce((total, w) => total + w.points.length - 1, 0) <= 96, at, 'The schematic has too many wire segments for one figure.', 'Split the circuit across figures or simplify the routes.');
  const segments = checkWires(routes, terminals, placed);
  geometry(segments.reduce((total, segment) => total + segment.gaps.length, 0) <= 100, at, 'The schematic has too many wire crossings for one figure.', 'Simplify the routes or draw separate subcircuits.');
  placed.forEach((p, i) => {
    geometry(placed.slice(0, i).every(q => Math.abs(p.keyAt.x - q.keyAt.x) >= 1.05 || Math.abs(p.keyAt.y - q.keyAt.y) >= 1.2), `/fields/parts/${i}/badge`, 'Two circuit labels would overlap.', 'Set a badge position clear of other labels.');
  });
  const boundNotes = bindNotes(ctx, notes);
  const crossing = segments.some(s => s.gaps.length) ? 'An interrupted crossing is not a connection.' : null;
  return { spec: { parts: placed, segments, crossing, notes: boundNotes }, alt: [items(placed.map(p => `${p.label} (${tag(p)}): ${p.description}`)),
    paragraph('Wired connections:'), items(routes.map(r => r.text), false), ...(crossing ? [paragraph(crossing)] : []), ...boundNotes.map(paragraph)], diagnostics: [] };
}

export function render({ parts, segments, crossing, notes }) {
  // Crop unused layout rows and columns while leaving room for the numbered callouts.
  const positions = [...parts.flatMap(p => [p.at, p.keyAt]), ...segments.flatMap(s => [s.a, s.b])];
  const xs = positions.map(p => p.x), ys = positions.map(p => p.y);
  const left = Math.floor(Math.min(...xs)), top = Math.floor(Math.min(...ys));
  const width = STEP * (Math.ceil(Math.max(...xs)) - left) + PAD * 2;
  const height = STEP * (Math.ceil(Math.max(...ys)) - top) + PAD * 2;
  const layout = `${segments.map(drawWire).join('')}${parts.map((p, i) => shapeGroup(i, p, drawSymbol(p))).join('')}`;
  const callouts = parts.map((p, i) => {
    const [x, y] = pos(p.at), [kx, ky] = pos(p.keyAt), d = Math.hypot(kx - x, ky - y);
    const start = p.symbol === 'junction' ? 5 : 13;
    return line(x + (kx - x) * start / d, y + (ky - y) * start / d, kx, ky) + badge(i, kx, ky);
  }).join('');
  const drawing = svg(width, height, `<g transform="translate(${-left * STEP} ${-top * STEP})">${layout}${callouts}</g>`);
  const states = parts.filter(p => p.state);
  const stateBand = states.length ? `<div class="circuit-status"><span>Switch positions</span><ul>${states.map(p => `<li><bdi>${escape(p.label)}</bdi> · ${p.state === 'open' ? 'Open' : 'Closed'}</li>`).join('')}</ul></div>` : '';
  return stateBand + composition(drawing, key(parts, { label: 'Circuit symbol key', format: p => ({ description: description(p), tag: p.state ? p.state === 'open' ? 'Open' : 'Closed' : '' }) }), [...(crossing ? [crossing] : []), ...notes]);
}

// Relations-in-words fallback assumes a list of bound relationship IDs.
export const fallback = relationsFallback;
export const styles = sceneStyles(id, `
[data-va-kind="${id}"] .scene-svg { max-inline-size: 740px; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; }
[data-va-kind="${id}"] .circuit-status { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin-block-end: 8px; border-inline-start: 3px solid var(--va-hue-mark); padding: 6px 9px; background: var(--va-hue-tint); }
[data-va-kind="${id}"] .circuit-status > span { font: ${labelFace()}; color: var(--va-hue-ink); }
[data-va-kind="${id}"] .circuit-status ul { display: flex; flex-wrap: wrap; list-style: none; padding: 0; margin: 0; gap: 4px 12px; font: ${readingFace()}; }
[data-va-kind="${id}"] .scene-key summary { font: ${titleFace(16)}; }
[data-va-kind="${id}"] :is(.scene-note,.scene-key p) { font: ${readingFace(14)}; }
[data-va-kind="${id}"] .scene-dot { fill: var(--va-ink-2); }
@media (forced-colors: active) {
  [data-va-kind="${id}"] .scene-dot { fill: currentColor; }
}`);

const p = (x, y) => ({ x, y });
const node = (entity, symbol, x, y, bx, by, opts) => ({ entity, symbol, at: p(x, y), badge: p(bx, by), ...opts });
function circuit(level, caption, prompt, entities, parts, connections, notes) {
  const links = connections.map(([from, , to, , text], i) => [`wire-${i}`, 'linked', from, to, text]);
  const wires = connections.map(([, fromPort, , toPort, , ...via], i) => ({ relation: links[i][0], fromPort, toPort, ...(via.length ? { via: via.map(([x, y]) => p(x, y)) } : {}) }));
  return sceneExample(id, level, { caption, prompt, parts: entities, links, notes, fields: { parts, wires } });
}

export const examples = [
  circuit('introductory', 'The open switch breaks the lamp circuit', 'For an introductory physics notebook, draw the cell, lamp and switch as circuit symbols. Make the interrupted path visible.', [
    ['cell', 'Cell', 'The long plate marks the positive terminal.'], ['switch', 'Switch', 'The lever does not touch the second contact.'], ['lamp', 'Lamp', 'The lamp stays off because the switch breaks the loop.'],
  ], [node('cell', 'cell', 7, 7, 7, 9), node('switch', 'switch', 7, 2, 7, 0, { state: 'switch-state' }), node('lamp', 'lamp', 12, 4, 14, 4, { facing: 'down' })], [
    ['cell', 'a', 'switch', 'a', 'The positive terminal is wired to the left switch contact.', [2, 7], [2, 2]], ['switch', 'b', 'lamp', 'a', 'The right switch contact is wired to the top lamp terminal.', [12, 2]], ['lamp', 'b', 'cell', 'b', 'The bottom lamp terminal returns to the negative side of the cell.', [12, 7]],
  ], { 'switch-state': 'Open' }),
  circuit('advanced', 'Two parallel loads on a protected training circuit', 'For an electronics lab notebook, trace the protected supply and the two parallel loads. Show which routes share a junction and where the return is earthed.', [
    ['cell', 'Cell', 'This isolated training circuit has one supply cell.'], ['isolator', 'Isolating switch', 'The closed switch completes the supply path.'], ['fuse', 'Fuse', 'The training circuit includes this series fuse upstream of the breaker.'], ['breaker', 'Circuit breaker', 'The closed breaker provides a resettable interruption point.'], ['supply-join', 'Supply junction', 'The supply splits into two load branches at this node.'], ['lamp', 'Lamp branch', 'The lamp shares the supply and return nodes with the resistor.'], ['resistor', 'Resistor branch', 'The resistor is on a separate load branch.'], ['return-join', 'Return junction', 'Both branches rejoin here.'], ['earth', 'Earth reference', 'The return node is the reference for this schematic.'],
  ], [node('cell', 'cell', 6, 10, 6, 12), node('isolator', 'switch', 1, 6, 0, 6, { facing: 'up', state: 'isolator-state' }), node('fuse', 'fuse', 4, 2, 4, 1), node('breaker', 'breaker', 8, 2, 8, 0, { state: 'breaker-state' }), node('supply-join', 'junction', 11, 2, 11, 1), node('lamp', 'lamp', 11, 5, 10, 5, { facing: 'down' }), node('resistor', 'resistor', 15, 5, 16, 5, { facing: 'down' }), node('return-join', 'junction', 11, 8, 12, 9), node('earth', 'earth', 8, 8, 8, 9)], [
    ['cell', 'a', 'isolator', 'a', 'The positive terminal feeds the isolating switch.', [1, 10]], ['isolator', 'b', 'fuse', 'a', 'The isolating switch feeds the fuse.', [1, 2]], ['fuse', 'b', 'breaker', 'a', 'The fuse feeds the breaker.'], ['breaker', 'b', 'supply-join', 'a', 'The breaker feeds the supply junction.'],
    ['supply-join', 'a', 'lamp', 'a', 'One branch enters the top of the lamp.'], ['supply-join', 'a', 'resistor', 'a', 'The other branch enters the top of the resistor.', [15, 2]], ['lamp', 'b', 'return-join', 'a', 'The lamp returns to the common node.'], ['resistor', 'b', 'return-join', 'a', 'The resistor returns to the same node.', [15, 8]], ['return-join', 'a', 'cell', 'b', 'The common node returns to the negative cell terminal.', [11, 10]], ['return-join', 'a', 'earth', 'a', 'The common node is tied to earth.', [9, 8], [9, 7]],
  ], { 'isolator-state': 'Closed', 'breaker-state': 'Closed' }),
];
