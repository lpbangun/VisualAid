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
import { segments } from '../../lib/presentation.mjs';

export function render(spec) {
  return `<div class="sm-desk" data-sm-desk hidden><div class="sm-controls"><form data-sm-state>${segments('Inspect a state', spec.nodes.map(({id,label}) => [id,label]))}</form><form data-sm-route><div class="va-segmented" role="group" aria-label="Available transition"></div></form><button type="button" class="va-primary">Follow transition →</button></div><p data-sm-status aria-live="polite"></p></div>` + layeredDiagram({ ...spec, label: 'Rank' });
}
export function mount(root, spec) {
  const desk = root.querySelector('[data-sm-desk]');
  const state = desk.querySelector('[data-sm-state]'), route = desk.querySelector('[data-sm-route]');
  const next = desk.querySelector('button'), status = desk.querySelector('[data-sm-status]');
  const names = new Map(spec.nodes.map(n => [n.id, n.label]));
  const chosen = () => state.querySelector(':checked').value;
  const selectedRoute = () => Number(route.querySelector(':checked')?.value);
  const routeGroup = route.firstElementChild;
  const show = (prefix = '') => {
    const current = spec.nodes.find(n => n.id === chosen());
    const edges = spec.edges.filter(e => e.from === current.id);
    routeGroup.replaceChildren(...edges.map((edge, i) => {
      const label = desk.ownerDocument.createElement('label'), option = desk.ownerDocument.createElement('input');
      label.className = 'va-option'; option.type = 'radio'; option.name = 'route'; option.value = i; option.checked = i === 0;
      label.append(option, edge.label ? `${edge.label} → ${names.get(edge.to)}` : names.get(edge.to));
      return label;
    }));
    next.disabled = route.hidden = edges.length === 0;
    root.querySelectorAll('[data-dg-node]').forEach(node => node.classList.toggle('dg-current', node.dataset.dgNode === current.id));
    status.textContent = `${prefix}Current state: ${current.label}. ${current.description}${edges.length ? ` Trigger: ${edges[0].text}` : ' No listed outgoing transition.'}`;
  };
  const change = () => show();
  const trigger = () => {
    const current = spec.nodes.find(n => n.id === chosen());
    const edge = spec.edges.filter(e => e.from === current.id)[selectedRoute()];
    if (edge) status.textContent = `Current state: ${current.label}. ${current.description} Trigger: ${edge.text}`;
  };
  const advance = () => {
    const e = spec.edges.filter(e => e.from === chosen())[selectedRoute()];
    if (!e) return;
    const choice = [...state.querySelectorAll('input')].find(input => input.value === e.to);
    choice.checked = true;
    show(`${e.text} `);
    choice.focus();
  };
  state.reset(); show(); desk.hidden = false;
  state.addEventListener('change', change);
  route.addEventListener('change', trigger);
  next.addEventListener('click', advance);
  return () => {
    state.removeEventListener('change', change);
    route.removeEventListener('change', trigger);
    next.removeEventListener('click', advance);
    desk.hidden = true; state.reset(); routeGroup.replaceChildren(); status.textContent = '';
    root.querySelectorAll('.dg-current').forEach(node => node.classList.remove('dg-current'));
  };
}
export const styles = layeredStyles(id) + `
[data-va-kind="state-machine"] .sm-desk { max-inline-size: 960px; margin: 0 auto 12px; padding: 12px; border: 1px solid var(--va-grid); border-inline-start: 3px solid var(--va-hue-mark); background: var(--va-paper-2); border-radius: 8px; }
[data-va-kind="state-machine"] .sm-controls { display: flex; align-items: end; flex-wrap: wrap; gap: 8px 12px; }
[data-va-kind="state-machine"] .sm-controls label { min-inline-size: 0; display: grid; gap: 4px; font: 500 12px/1.4 'JetBrains Mono', monospace; }
[data-va-kind="state-machine"] .sm-controls :is(select, button) { min-block-size: 40px; min-inline-size: 24px; max-inline-size: min(100%, 27rem); color: var(--va-ink); background: var(--va-paper); border: 1px solid var(--va-rule); border-radius: 4px; padding-inline: 8px; font: 14px/1.4 'Inter Tight', system-ui, sans-serif; }
[data-va-kind="state-machine"] select:focus-visible { outline: 2px solid var(--va-ink); outline-offset: 2px; }
[data-va-kind="state-machine"] [data-sm-status] { font: 16px/1.45 'Source Serif 4', Georgia, serif; margin: 8px 0 0; }`;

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
