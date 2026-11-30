import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { bindEntities, checkSequence, describe, directed, edgeText, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { arrow, bdi } from '../../lib/process/visual.mjs';
import { escape, lineStyle } from '../../drawing.mjs';
import { chip, diagram, link, palette, part, stylesFor, svgPlot } from '../../lib/process/inspection.mjs';
export { mount } from '../../lib/process/inspection.mjs';

export const id = 'exchange';
export const schema = object({ actors: list(identifier, 2, 4), messages: list(identifier, 2, 12),
  order: { ...sequenceSchema, description: 'Optional ordered-list adapter: one step per message, with the same source text as the message.' } }, ['actors', 'messages']);
export function compile({ actors, messages, order }, ctx) {
  const people = bindEntities(actors, ctx, '/fields/actors'), ids = new Set(actors);
  const exchanges = messages.map((r, i) => directed(r, ctx, `/fields/messages/${i}`, ids));
  requireAt(actors.every(id => exchanges.some(e => e.from === id || e.to === id)), '/fields/actors', 'Each actor must send or receive at least one message.');
  const sequence = order && checkSequence(order, ctx, '/fields/order');
  if (sequence) {
    requireAt(order.sequence.length === messages.length, '/fields/order/sequence', 'Provide one fallback step per message.');
    sequence.spec.steps.forEach((step, i) => requireAt(step.description === exchanges[i].text, `/fields/order/sequence/${i}`,
      'Bind the fallback step to the same text as its message, in the same order.', { code: 'exchange-order' }));
  }
  return { spec: { people, exchanges: exchanges.map((edge, i) => ({ ...edge, message: sequence?.spec.steps[i].label ?? null })) }, alt: [items(people.map(describe), false), items(exchanges.map(edgeText)), ...(sequence?.alt ?? [])], diagnostics: [] };
}
export const fallback = ({ order }) => order ?? null;
export function render({ people, exchanges }) {
  const width=332, step=width/people.length, row=60, height=70+exchanges.length*row;
  const get=new Map(people.map((p,i)=>[p.id,{x:step*(i+.5),hue:palette(i,people.length)}]));
  const actors=people.map(p=>{
    const {x,hue}=get.get(p.id), key=`actor-${p.id}`, w=step-8;
    return `<path class="ex-life" d="M${x} 58V${height-8}"/>`+part(`<rect class="ex-actor" data-va-hue="${hue.id}" x="${x-w/2}" y="8" width="${w}" height="50" rx="6"/>`,key,p.label,[['Role',p.description]],{x,y:33,order:people.indexOf(p),hue:hue.id})+
      `<foreignObject x="${x-w/2+4}" y="9" width="${w-8}" height="48"><div class="ex-label" ${link(key)}>${bdi(p.label)}</div></foreignObject>`;
  }).join('');
  const arrows=exchanges.map((m,i)=>{
    const {x:start,hue}=get.get(m.from), end=get.get(m.to).x, y=78+row*i, key=`msg-${i}`, x=(start+end)/2;
    const route=[[start,y],[end,y]], title=m.message||`Message ${i+1}`;
    const label=people.length>2 ? String(i+1) : `${i+1} · ${title}`;
    const labelWidth=Math.min(step-14,Math.max(24,label.length*7.3+8));
    const labelX=Math.max(4,Math.min(width-labelWidth-4,Math.min(start,end)+step/2-labelWidth/2));
    // Use a separate reading lane even on the widest specimen: this keeps
    // lifeline-to-lifeline direction readable as the labels grow.
    return `<g data-va-hue="${hue.id}">${part(`<path class="ex-line" stroke-dasharray="${lineStyle(hue)}" d="M${start} ${y}H${end}"/>`,key,title,[['From',m.fromEntity.label],['To',m.toEntity.label],['Message',m.text]],{x,y,route,order:people.length+i,hue:hue.id,readoutOnly:true})}<g ${link(key)}>${arrow(end,y,Math.sign(end-start),0,'ex-tip')}</g><circle class="ex-tip" ${link(key)} cx="${start}" cy="${y}" r="3"/>
      <foreignObject x="${labelX}" y="${y+8}" width="${labelWidth}" height="32"><div class="ex-number" ${link(key)}>${bdi(label)}</div></foreignObject></g>`;
  }).join('');
  const key=exchanges.map((m,i)=>`<li class="diagram-key-row" ${link(`msg-${i}`)}>${chip(get.get(m.from).hue,i+1)}<div><strong>${bdi(m.message || `${m.fromEntity.label} → ${m.toEntity.label}`)}</strong><div>${bdi(m.text)}</div></div></li>`).join('');
  return diagram(`<div class="ex-sequence"><svg ${svgPlot} class="p-figure" viewBox="0 0 ${width} ${height}" aria-hidden="true">${actors}${arrows}</svg><div data-va-tip-lane></div><ol class="diagram-key" aria-label="Messages in order">${key}</ol></div>`, 'Inspect actors and messages');
}
export const styles = stylesFor(id)+`
[data-va-kind="exchange"] .diagram-inspection { max-inline-size:760px; }
[data-va-kind="exchange"] .ex-sequence { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); gap:12px; align-items:start; }
[data-va-kind="exchange"] .ex-sequence > [data-va-tip-lane] { grid-column:1 / -1; grid-row:2; }
@media(max-width:675px) { [data-va-kind="exchange"] .ex-sequence > [data-va-tip-lane] { grid-row: auto; } }
[data-va-kind="exchange"] .ex-sequence > svg { width:100%; height:auto; max-inline-size:410px; margin-inline:auto; }
[data-va-kind="exchange"] .ex-sequence ol { grid-template-columns:1fr; margin:0; }
[data-va-kind="exchange"] .ex-life { fill:none; stroke:var(--va-rule); stroke-width:1; stroke-dasharray:5 4; }
[data-va-kind="exchange"] .ex-line { fill:none; stroke:var(--va-hue-ink); stroke-width:2; pointer-events:stroke; }
[data-va-kind="exchange"] .ex-tip { fill:var(--va-hue-ink); }
[data-va-kind="exchange"] .ex-actor { fill:var(--va-hue-tint); stroke:var(--va-hue-mark); stroke-width:1.4; }
[data-va-kind="exchange"] :is(.ex-label,.ex-number) { display:flex; align-items:center; justify-content:center; gap:4px; block-size:100%; font:650 15px/1.15 var(--va-sans); text-align:center; overflow-wrap:anywhere; }
[data-va-kind="exchange"] .ex-number { border:1px solid var(--va-rule); border-radius:5px; background:var(--va-paper); }
@media (forced-colors:active) { [data-va-kind="exchange"] :is(.ex-life,.ex-line,.ex-actor) { stroke:currentColor; } [data-va-kind="exchange"] .ex-tip { fill:currentColor; } }
`;

function example(level, caption, prompt, actors, messages) {
  const steps = Object.fromEntries(messages.map(([id, , , note, label]) => [`step-${id}`, [label, note]]));
  const ids = Object.keys(steps), links = orderedLesson(ids, messages.slice(1).map(([, , , , label]) => `${label} comes next in the exchange.`));
  return lesson(id, level, { caption, prompt, parts: { ...actors, ...steps }, links: [...messages.map(m => m.slice(0, 4)), ...links],
    fields: { actors: Object.keys(actors), messages: messages.map(([id]) => id), order: sequenceOf(ids, links) } });
}
export const examples = [
  example('introductory', 'Ordering tea at a café', 'Read who speaks next and notice that the direction alternates.', {
    guest: ['Guest', 'The guest wants a cup of tea.'], server: ['Server', 'The server asks for the missing choice.'],
  }, [['order','guest','server','The guest asks for tea.','Order'], ['choice','server','guest','The server asks whether the guest wants milk.','Question'],
    ['reply','guest','server','The guest asks for it without milk.','Reply']]),
  example('advanced', 'Borrowing a book from another library', 'Trace the handoff between three actors and distinguish a confirmation from the original request.', {
    reader: ['Reader', 'A student wants a book not held locally.'], home: ['Home library', 'The local library manages the reader’s request.'],
    lender: ['Lending library', 'The partner library can lend its copy.'],
  }, [['need','reader','home','The reader submits a request for the unavailable title.','Reader request'], ['ask','home','lender','The home library asks the lender for a copy.','Loan request'],
    ['approve','lender','home','The lender confirms the loan and sends the copy.','Confirmation'], ['ready','home','reader','The home library tells the reader it is ready.','Pickup notice'],
    ['receipt','reader','home','The reader collects the copy and acknowledges receipt.','Receipt'], ['arrived','home','lender','The home library confirms that the copy arrived.','Arrival notice']]),
];
