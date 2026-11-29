import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { bindEntities, checkSequence, describe, directed, edgeText, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { arrow, bdi, dot, line, svg, visualStyles } from '../../lib/process/visual.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';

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
  const width = 960, step = width / people.length;
  const x = new Map(people.map((p, i) => [p.id, step * (i + .5)]));
  const lifelines = people.map(p => line(x.get(p.id), 0, x.get(p.id), 40, 'ex-life')).join('');
  return `<div class="ex-sequence"><div class="ex-actors">${people.map(p => `<div><h3>${bdi(p.label)}</h3><p>${bdi(p.description)}</p></div>`).join('')}</div><ol aria-label="Messages in order">${exchanges.map((m, i) => {
    const start = x.get(m.from), end = x.get(m.to), direction = Math.sign(end - start);
    return `<li>${svg(width, 40, lifelines + line(start, 22, end, 22) + dot(start, 22, 4, 'p-tip') + `<g transform="translate(${end} 22) scale(2.2) translate(${-end} -22)">${arrow(end, 22, direction, 0)}</g>`, true)}<div class="ex-message"><span>${String(i + 1).padStart(2, '0')} · ${bdi(m.fromEntity.label)} → ${bdi(m.toEntity.label)}</span><p>${m.message ? `<strong>${bdi(m.message)}.</strong> ` : ''}${bdi(m.text)}</p></div></li>`;
  }).join('')}</ol></div>`;
}
export const styles = visualStyles(id, `
& .ex-sequence { max-inline-size: 960px; margin-inline: auto; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; }
& .ex-actors { display: flex; text-align: center; }
& .ex-actors > div { flex: 1 1 0; border-block-end: 1px solid var(--va-rule); padding: 8px; min-inline-size: 0; }
& .ex-actors > div + div { border-inline-start: 1px solid var(--va-grid); }
& .ex-actors h3 { margin: 0; font: ${titleFace(17)}; }
& .ex-actors p { margin: 4px 0; font: ${readingFace(14)}; }
& .ex-sequence ol { list-style: none; padding: 0; margin: 0; }
& .ex-message { margin: 0 8px; padding: 5px 10px; background: var(--va-paper); border: 1px solid var(--va-grid); border-radius: 4px; }
& .ex-message > span { color: var(--va-hue-ink); font: ${labelFace()}; }
& .ex-message p { margin: 2px 0; font: ${readingFace()}; }
& .ex-sequence li:last-child { padding-block-end: 8px; }
& .p-figure { max-inline-size: none; block-size: 29px; }
& .ex-life { stroke: var(--va-rule); stroke-dasharray: 3 4; fill: none; vector-effect: non-scaling-stroke; }
& .ex-sequence .p-line { vector-effect: non-scaling-stroke; }
@media (forced-colors: active) { & .ex-life { stroke: currentColor; } }
`);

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
