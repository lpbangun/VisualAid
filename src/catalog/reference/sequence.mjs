import { identifier, items, list, object, requireAt } from '../contracts.mjs';
import { escape } from '../drawing.mjs';
import { renderBlock } from '../frame.mjs';

export const sequenceSchema = object({ sequence: list(identifier, 2, 12), links: list(identifier, 1, 11) });
export function bindSequence({ sequence, links }, ctx, kinds) {
  requireAt(links.length === sequence.length - 1, '/fields/links', 'Supply evidence for each adjacent pair.', { code: 'sequence-mismatch' });
  const steps = sequence.map((id, i) => ctx.entity(id, `/fields/sequence/${i}`));
  requireAt(new Set(steps.map(step => step.label)).size === steps.length, '/fields/sequence', 'Use steps with distinct labels.', { code: 'sequence-mismatch' });
  const edges = links.map((id, i) => {
    const at = `/fields/links/${i}`;
    const r = ctx.relation(id, at);
    requireAt(kinds.includes(r.kind) && r.from === sequence[i] && r.to === sequence[i + 1], at, 'Choose the relation that supports this direction and adjacent pair.', { code: 'sequence-mismatch' });
    return r.text;
  });
  const alt = [items(steps.map((step, i) => `${step.label} — ${step.description}${i < edges.length ? ` ${edges[i]}` : ''}`))];
  return { spec: { steps, edges, alt }, alt, diagnostics: [] };
}
export function renderSequence(spec, stack = false) {
  return `<ol role="list" class="${stack ? 'va-stack' : 'va-flow'}">${spec.steps.map(({ label, description }, i) => `<li>
    <div class="va-step"><span class="va-step-index">${i + 1}.</span><div><strong><bdi>${escape(label)}</bdi></strong><br><bdi>${escape(description)}</bdi></div></div>${i < spec.edges.length ? `
    <div class="va-connector">${stack ? '' : '<span class="va-connector-arrow" aria-hidden="true">↓</span>'}<bdi>${escape(spec.edges[i])}</bdi></div>` : ''}
  </li>`).join('')}</ol>`;
}
export const renderOrdered = spec => spec.alt.map(renderBlock).join('');
