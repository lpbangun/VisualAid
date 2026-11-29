import { specimen } from '../../reference/examples.mjs';

// Tuples are checked, hand-authored lesson data, never copied into proposals.
export function spaceExample(kind, level, { caption, prompt, passage, claims = {}, names = [], components, unit = '1', category = 'Point', measure = 'Component', numeric = [], extra = [], relations = [], fields }) {
  const entities = [], datasets = [];
  const pointIds = names.map(([label, text], i) => {
    const id = `point-${i + 1}`;
    claims[`${id}-name`] = label;
    claims[`${id}-note`] = text;
    entities.push({ id, label: `${id}-name`, description: `${id}-note` });
    return id;
  });
  for (const [i, [label, text]] of extra.entries()) {
    const id = `group-${i + 1}`;
    claims[`${id}-name`] = label;
    claims[`${id}-note`] = text;
    entities.push({ id, label: `${id}-name`, description: `${id}-note` });
  }
  for (const [id, name, values] of components ?? []) {
    claims[id] = name;
    datasets.push({ id, claim: id, kind: 'category', x: { label: category }, y: { label: measure, unit }, rows: values.map((y, i) => ({ entity: pointIds[i], y })) });
  }
  for (const [id, name, x, y, rows] of numeric) {
    claims[id] = name;
    datasets.push({ id, claim: id, kind: 'numeric', x, y, rows: rows.map(([x, y, i]) => ({ x, y, ...(i === undefined ? {} : { entity: pointIds[i] }) })) });
  }
  const relationships = relations.map(([id, from, to, text]) => {
    claims[id] = text;
    return { id, kind: 'linked', from, to, claim: id };
  });
  return specimen(kind, level, { caption, prompt, passage, claims, entities, datasets, relationships, fields });
}