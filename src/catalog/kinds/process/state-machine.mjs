import { identifier, items, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { describe, edgeText, lesson } from '../../lib/process/evidence.mjs';
import { bindNetwork, network, nodes, routeKey, routes } from '../../lib/process/network.mjs';
import { key, numbered, visualStyles } from '../../lib/process/visual.mjs';

export const id = 'state-machine';
export const schema = object({ nodes, routes, dataset: { ...identifier, description: 'Optional category dataset of outgoing transition counts, one per state, with unit 1.' } }, ['nodes', 'routes']);
export function compile(fields, ctx) {
  const spec = bindNetwork(fields.nodes, fields.routes, ctx);
  const alt = [items(spec.nodes.map(describe), false), items(spec.edges.map(edgeText), false)];
  if (fields.dataset !== undefined) {
    const at = '/fields/dataset', d = ctx.dataset(fields.dataset, at);
    requireAt(d.kind === 'category' && d.y.unit === '1' && d.rows.length === spec.nodes.length && d.rows.every(r =>
      spec.nodes.some(n => n.id === r.entity) && r.y === spec.edges.filter(e => e.from === r.entity).length), at,
      'Choose a dataset that gives the exact outgoing transition count for each drawn state.', { code: 'transition-count-mismatch' });
    alt.push(paragraph(d.title), table([d.x.label, d.y.label], d.rows.map(r => [r.object.label, String(r.y)])));
  }
  return { spec, alt, diagnostics: [] };
}
export const fallback = ({ dataset }) => dataset ? { datasets: [dataset] } : null;
export const render = (spec, { hue }) => network(spec, hue, 'state') + key(numbered(spec.nodes), 'States') + key(routeKey(spec), 'Transition triggers');
export const styles = visualStyles(id, `& .p-figure { max-inline-size: 25rem; }`);

function example(level, caption, prompt, parts, links, layout) {
  return lesson(id, level, { caption, prompt, parts, links, extra: { tally: 'Number of distinct listed transitions out of each state' }, datasets: [
    { id: 'counts', claim: 'tally', kind: 'category', x: { label: 'State' }, y: { label: 'Outgoing transitions', unit: '1' },
      rows: Object.keys(parts).map(entity => ({ entity, y: links.filter(([, from]) => from === entity).length })) },
  ], fields: { nodes: Object.keys(parts).map((entity, i) => ({ entity, column: layout[i][0], lane: layout[i][1] })),
    routes: links.map(([relation]) => ({ relation })), dataset: 'counts' } });
}
export const examples = [
  example('introductory', 'A library book changes state', 'Trace what moves a book from the shelf to a borrower and then back.', {
    shelf: ['On shelf', 'A copy is available for checkout.'], loan: ['On loan', 'A borrower has the copy.'], desk: ['At return desk', 'The library has received the copy but has not shelved it.'],
  }, [['checkout','shelf','loan','Checkout changes the copy to on loan.'], ['return','loan','desk','Returning the copy puts it at the return desk.'],
    ['reshelve','desk','shelf','Reshelving makes the copy available again.']], [[0,0],[2,0],[1,1]]),
  example('advanced', 'State control in a batch furnace', 'Distinguish normal phase changes from the interruption and recovery paths in this simplified controller.', {
    idle: ['Idle', 'The furnace waits with the heater off.'], ramp: ['Ramping', 'The controller increases temperature toward the setpoint.'],
    soak: ['Soaking', 'The controller holds the setpoint for a fixed dwell.'], cool: ['Cooling', 'The heater is off while the load cools.'],
    hold: ['Fault hold', 'An interlock keeps the heater off until the fault is cleared.'],
  }, [['start','idle','ramp','Start is accepted when the interlocks permit heating.'], ['setpoint','ramp','soak','Reaching the setpoint begins the dwell.'],
    ['dwell','soak','cool','The dwell timer ends the heating phase.'], ['safe','cool','idle','A safe unload temperature permits a return to idle.'],
    ['overtemp','soak','hold','An over-temperature alarm interrupts the soak.'], ['probe','ramp','hold','A missing probe signal interrupts the ramp.'],
    ['reset','hold','cool','A cleared fault and manual reset release the load into cooling.']], [[0,0],[1,0],[2,0],[0,1],[2,1]]),
];
