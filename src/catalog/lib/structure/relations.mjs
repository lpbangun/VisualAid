import { identifier, items, list, requireAt } from '../../contracts.mjs';
import { specimen } from '../../reference/examples.mjs';
import { badge, observation, scoped } from './presentation.mjs';

export const relationships = { ...list(identifier, 1, 24), description: 'Checked brief relationship IDs; endpoints are bound automatically.' };
export const entities = { ...list(identifier, 1, 24), description: 'Optional ordered brief entity IDs, including any isolated parts to show.' };

export function bindRelations(fields, ctx) {
  const nodes = new Map();
  for (const [i, id] of (fields.entities ?? []).entries()) nodes.set(id, ctx.entity(id, `/fields/entities/${i}`));
  const edges = fields.relationships.map((id, i) => {
    const { fromEntity, toEntity, from, to, kind, text } = ctx.relation(id, `/fields/relationships/${i}`);
    nodes.set(from, fromEntity);
    nodes.set(to, toEntity);
    return { from, to, kind, text };
  });
  const labels = new Set();
  for (const { label } of nodes.values()) {
    requireAt(!labels.has(label), '/fields', 'The bound entities need distinct labels to identify relationship endpoints.', { code: 'ambiguous-label' });
    labels.add(label);
  }
  return { nodes: [...nodes.values()], edges };
}

export const relationSymbol = kind => kind === 'flow' ? '→' : '·';
export const relationType = { flow: 'Flow', linked: 'Link', inside: 'Inside', above: 'Above', separate: 'Separate' };
export function relationAlt({ nodes, edges }, numbered = false) {
  const ids = new Map(nodes.map(({ id, label }, i) => [id, `${numbered ? `${i + 1}. ` : ''}${label}`]));
  return [items(nodes.map(({ id, description }) => `${ids.get(id)}: ${description}`), false),
    items(edges.map(({ from, to, kind, text }) => `${ids.get(from)} ${relationSymbol(kind)} ${ids.get(to)} (${relationType[kind]}): ${text}`), false)];
}

export function nodeKey(nodes) {
  return `<ol class="st-node-key" aria-label="Parts">${nodes.map(({ label, description }, i) =>
    `<li>${observation(label, description, { prefix: badge(i + 1) })}</li>`).join('')}</ol>`;
}
export const keyStyles = id => scoped(id, `
$ .st-node-key { list-style: none; padding: 0; margin: .5rem 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); gap: .2rem .6rem; }
$ .st-node-key li { min-inline-size: 0; }
`);

export function relationExample(kind, level, { caption, prompt, parts, links, fields: layout = {} }) {
  const claims = {};
  const entities = parts.map(([id, name, description]) => {
    claims[`${id}-name`] = name;
    claims[`${id}-note`] = description;
    return { id, label: `${id}-name`, description: `${id}-note` };
  });
  const relationships = links.map(([from, to, kind, text], i) => {
    const id = `connection-${i + 1}`;
    claims[id] = text;
    return { id, from, to, kind, claim: id };
  });
  const fields = { relationships: relationships.map(r => r.id), ...layout };
  const passage = `${parts.map(([, name, note]) => `${name}: ${note}`).join(' ')} ${links.map(([, , , text]) => text).join(' ')}`;
  return specimen(kind, level, { caption, prompt, passage, claims, entities, relationships, fields,
    keep: { entities: entities.map(e => e.id), relationships: fields.relationships } });
}
