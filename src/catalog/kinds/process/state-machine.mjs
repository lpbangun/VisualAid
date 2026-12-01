import { identifier, items, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { describe, edgeText, lesson } from '../../lib/process/evidence.mjs';
import { escape } from '../../drawing.mjs';
import { bindNetwork, nodes, routes } from '../../lib/process/network.mjs';
import { layeredDiagram, layeredStyles } from '../../lib/process/layered.mjs';

export const id = 'state-machine';
export const schema = object({ nodes, routes, dataset: { ...identifier, description: 'Optional category dataset of outgoing transition counts, one per state, with unit 1.' } }, ['nodes', 'routes']);
export function compile(fields, ctx) {
  const spec = bindNetwork(fields.nodes, fields.routes, ctx);
  const alt = [items(spec.nodes.map(describe), false), items(spec.edges.map(e => `${e.label ? `${e.label} — ` : ''}${edgeText(e)}`), false)];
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
export function render(spec) {
  const options = spec.nodes.map(n=>`<option value="${escape(n.id)}">${escape(n.label)}</option>`).join('');
  return `<div class="sm-desk" data-sm-desk hidden><label>Current state<select data-sm-state>${options}</select></label><label>Available transition<select data-sm-route></select></label><button type="button">Follow transition →</button></div>` + layeredDiagram({ ...spec, states:true });
}
export function mount(root, spec, runtime) {
  const desk=root.querySelector('[data-sm-desk]'), state=desk.querySelector('[data-sm-state]'), route=desk.querySelector('[data-sm-route]'), next=desk.querySelector('button');
  const names=new Map(spec.nodes.map(n=>[n.id,n.label]));
  const wires=[...root.querySelectorAll('[data-dg-edge]')], nodes=[...root.querySelectorAll('[data-dg-node]')];
  let available=[];
  function highlight() {
    const edge=available[Number(route.value)];
    wires.forEach(w=>w.classList.toggle('sm-chosen',w.dataset.dgEdge===edge?.id));
    nodes.forEach(n=>n.classList.toggle('dg-current',n.dataset.dgNode===state.value));
  }
  function show() {
    available=spec.edges.filter(e=>e.from===state.value);
    route.replaceChildren(...(available.length?available:[null]).map((e,i)=>{
      const option=desk.ownerDocument.createElement('option'); option.value=String(i);
      option.textContent=e?`${e.label ? e.label+' → ' : ''}${names.get(e.to)}`:'No outgoing transition'; return option;
    }));
    route.disabled=next.disabled=!available.length; highlight();
  }
  function advance() {
    const edge=available[Number(route.value)]; if(!edge)return;
    state.value=edge.to; show();
    if (next.disabled) state.focus({preventScroll:true});
    nodes.find(n=>n.dataset.dgNode===edge.to && n.getClientRects().length)?.scrollIntoView({block:'center',behavior:'instant'});
  }
  state.selectedIndex=0; show(); desk.hidden=false;
  const dispose=runtime?.mountKind('flow',root,null);
  state.addEventListener('change',show); route.addEventListener('change',highlight); next.addEventListener('click',advance);
  return ()=>{dispose?.();state.removeEventListener('change',show);route.removeEventListener('change',highlight);next.removeEventListener('click',advance);desk.hidden=true;wires.forEach(w=>w.classList.remove('sm-chosen'));nodes.forEach(n=>n.classList.remove('dg-current'));};
}
export const styles = layeredStyles(id) + `
[data-va-kind="state-machine"] .sm-desk { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) auto; align-items:end; gap:8px; max-inline-size:43rem; margin:0 auto 12px; }
[data-va-kind="state-machine"] .sm-desk label { display:grid; gap:4px; font-weight:650; }
[data-va-kind="state-machine"] .sm-desk :is(select,button) { min-block-size:36px; min-inline-size:0; border-radius:6px; border:1px solid var(--va-rule); background:var(--va-paper); color:var(--va-ink); font:500 14px var(--va-sans); padding-inline:8px; }
[data-va-kind="state-machine"] .sm-chosen { stroke-width:3.5; }
[data-va-kind="state-machine"] .dg-current .dg-block { stroke-width:3; stroke:var(--va-blue-mark); }
[data-va-kind="state-machine"] .dg-current-dot { display:none; fill:var(--va-blue-mark); }
[data-va-kind="state-machine"] .dg-current .dg-current-dot { display:block; }
@media (max-width:540px) { [data-va-kind="state-machine"] .sm-desk { grid-template-columns:minmax(0,1fr) auto; } [data-va-kind="state-machine"] .sm-desk label:nth-child(2) { grid-column:1; } }
`;

function example(level, caption, prompt, parts, links, layout, labels) {
  const names = Object.fromEntries(links.map(([relation], i) => [`${relation}-label`, labels[i]]));
  return lesson(id, level, { caption, prompt, parts, links, extra: { tally: 'Number of distinct listed transitions out of each state', ...names }, datasets: [
    { id: 'counts', claim: 'tally', kind: 'category', x: { label: 'State' }, y: { label: 'Outgoing transitions', unit: '1' },
      rows: Object.keys(parts).map(entity => ({ entity, y: links.filter(([, from]) => from === entity).length })) },
  ], fields: { nodes: Object.keys(parts).map((entity, i) => ({ entity, column: layout[i][0], lane: layout[i][1] })),
    routes: links.map(([relation]) => ({ relation, label: `${relation}-label` })), dataset: 'counts' } });
}
export const examples = [
  example('introductory', 'A library book changes state', 'Trace what moves a book from the shelf to a borrower and then back.', {
    shelf: ['On shelf', 'A copy is available for checkout.'], loan: ['On loan', 'A borrower has the copy.'], desk: ['At return desk', 'The library has received the copy but has not shelved it.'],
  }, [['checkout','shelf','loan','Checkout changes the copy to on loan.'], ['return','loan','desk','Returning the copy puts it at the return desk.'],
    ['reshelve','desk','shelf','Reshelving makes the copy available again.']], [[0,0],[2,0],[1,1]], ['Checkout', 'Return the copy', 'Reshelve']),
  example('advanced', 'State control in a batch furnace', 'Distinguish normal phase changes from the interruption and recovery paths in this simplified controller.', {
    idle: ['Idle', 'The furnace waits with the heater off.'], ramp: ['Ramping', 'The controller increases temperature toward the setpoint.'],
    soak: ['Soaking', 'The controller holds the setpoint for a fixed dwell.'], cool: ['Cooling', 'The heater is off while the load cools.'],
    hold: ['Fault hold', 'An interlock keeps the heater off until the fault is cleared.'],
  }, [['start','idle','ramp','Start is accepted when the interlocks permit heating.'], ['setpoint','ramp','soak','Reaching the setpoint begins the dwell.'],
    ['dwell','soak','cool','The dwell timer ends the heating phase.'], ['safe','cool','idle','A safe unload temperature permits a return to idle.'],
    ['overtemp','soak','hold','An over-temperature alarm interrupts the soak.'], ['probe','ramp','hold','A missing probe signal interrupts the ramp.'],
    ['reset','hold','cool','A cleared fault and manual reset release the load into cooling.']], [[0,0],[1,0],[2,0],[0,1],[2,1]],
  ['Start allowed', 'Setpoint reached', 'Dwell elapsed', 'Safe to unload', 'Over-temperature alarm', 'Probe signal lost', 'Manual reset']),
];
