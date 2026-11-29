import { requireAt } from '../../contracts.mjs';
import { specimen } from '../../reference/examples.mjs';
import { bindSequence } from '../../reference/sequence.mjs';

export function distinctNames(entities, at) {
  const seen = new Set();
  entities.forEach(({ label }, i) => {
    const name = label.normalize('NFKC').replace(/[\s\p{Default_Ignorable_Code_Point}]/gu, '').toLowerCase();
    requireAt(name !== '' && !seen.has(name), `${at}/${i}`, 'Use distinct, readable names.', { code: 'ambiguous-name' });
    seen.add(name);
  });
  return entities;
}

export function bindEntities(ids, ctx, at) {
  return distinctNames(ids.map((id, i) => ctx.entity(id, `${at}/${i}`)), at);
}

export function checkSequence({ sequence, links }, ctx, at) {
  // The reference compiler reports /fields/sequence and /fields/links. Prefix
  // those paths when this same contract is embedded as a nested record.
  try { return bindSequence({ sequence, links }, ctx, ['flow']); }
  catch (error) {
    if (at && error.issue?.path.startsWith('/fields/')) error.issue.path = `${at}${error.issue.path.slice(7)}`;
    throw error;
  }
}

export function directed(id, ctx, at, allowed) {
  const edge = ctx.relation(id, at);
  requireAt(edge.kind === 'flow' && (!allowed || (allowed.has(edge.from) && allowed.has(edge.to))), at,
    'Use a directed flow between two of the declared entities.', { code: 'process-endpoint' });
  return edge;
}

export const describe = ({ label, description }) => `${label} — ${description}`;
export const edgeText = edge => `${edge.fromEntity.label} → ${edge.toEntity.label}: ${edge.text}`;

// Compact data for the offline lessons; proposal fields use only IDs and layout.
export function lesson(kind, level, { caption, prompt, parts, links = [], extra = {}, fields, datasets = [], need = 'process' }) {
  const claims = { ...extra };
  const entities = Object.entries(parts).map(([id, [label, description]]) => {
    claims[`${id}-label`] = label;
    claims[`${id}-description`] = description;
    return { id, label: `${id}-label`, description: `${id}-description` };
  });
  const relationships = links.map(([id, from, to, text, edgeKind = 'flow']) => {
    claims[`${id}-text`] = text;
    return { id, kind: edgeKind, from, to, claim: `${id}-text` };
  });
  const readings = datasets.map(d => `${claims[d.claim]}: ${d.rows.map(r => `${parts[r.entity]?.[0] ?? ''} (${[r.x === undefined ? null : `${r.x} ${d.x.unit}`, `${r.y} ${d.y.unit}`].filter(Boolean).join(', ')})`).join('; ')}.`);
  const passage = [...Object.values(parts).map(([label, description]) => `${label}: ${description}`), ...links.map(([, , , text]) => text), ...Object.values(extra), ...readings].join(' ');
  return specimen(kind, level, { caption, prompt, need, fields, entities, relationships, claims, datasets, passage,
    keep: { entities: entities.map(e => e.id), relationships: relationships.map(r => r.id), claims: Object.keys(extra) } });
}

export function orderedLesson(ids, notes, prefix = 'next') {
  return ids.slice(1).map((to, i) => [`${prefix}-${i + 1}`, ids[i], to, notes[i]]);
}
export const sequenceOf = (sequence, links) => ({ sequence, links: links.map(([id]) => id) });
