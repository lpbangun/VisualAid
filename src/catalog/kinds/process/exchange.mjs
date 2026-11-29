import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { bindEntities, checkSequence, describe, directed, edgeText, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { arrow, bdi, block, dash, dot, key, line, svg, text, title, visualStyles } from '../../lib/process/visual.mjs';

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
  return { spec: { people, exchanges }, alt: [items(people.map(describe), false), items(exchanges.map(edgeText)), ...(sequence?.alt ?? [])], diagnostics: [] };
}
export const fallback = ({ order }) => order ?? null;
export function render({ people, exchanges }, { hue }) {
  const width = 390, h = 40 + 29 * exchanges.length, step = width / people.length;
  const x = new Map(people.map((p, i) => [p.id, step * (i + .5)]));
  const lifelines = people.map(p => `<g ${dash(hue)}>${line(x.get(p.id), 2, x.get(p.id), h - 8, 'p-quiet')}</g>`).join('');
  const arrows = exchanges.map((m, i) => {
    const start = x.get(m.from), end = x.get(m.to), y = 20 + i * 29, direction = Math.sign(end - start), mid = (start + end) / 2;
    return `<g>${title(edgeText(m))}${line(start, y, end, y)}${dot(start, y, 3, 'p-tip')}${arrow(end, y, direction, 0)}${block(mid - 12, y - 10, 24, 20, 'p-paper', 4)}${text(mid, y, i + 1, 'p-ordinal')}</g>`;
  }).join('');
  return `<div class="p-sequence"><div class="p-actors">${people.map(p => `<div class="p-key-item" tabindex="0"><strong>${bdi(p.label)}</strong><span class="p-detail">${bdi(p.description)}</span></div>`).join('')}</div>${svg(width, h, lifelines + arrows)}</div>` +
    key(exchanges.map((m, i) => ({ tag: i + 1, label: `${m.fromEntity.label} → ${m.toEntity.label}`, note: m.text })), 'Messages in order');
}
export const styles = visualStyles(id, `
& .p-sequence { max-inline-size: 27rem; margin-inline: auto; }
& .p-actors { display: flex; border-block-end: 1px solid var(--va-rule); }
& .p-actors .p-key-item { display: block; flex: 1 1 0; min-inline-size: 0; text-align: center; align-content: end; padding: 0 .2rem .2rem; }
& .p-key { grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); }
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
