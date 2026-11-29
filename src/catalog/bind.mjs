import { freeze, get } from '../explainer/v2/validate.mjs';
import { requireAt } from './contracts.mjs';

export function bindingContext({ b, sources, claims, entities, relationships, datasets }) {
  const used = { claims: new Set(), entities: new Set(), relationships: new Set(), datasets: new Set() };
  const { id, need, dataset, asset, keep } = b.task;
  const ctx = Object.freeze({
    task: freeze({ id, need, dataset, asset, keep }),
    claim(id, at) {
      const c = get(claims, id, at, 'claim');
      requireAt(c.scope === 'source-backed' && c.sources.length && c.sources.every(s => sources.get(s).status === 'checked'),
        at, 'A factual binding needs checked source evidence.', { code: 'source-unverified', severity: 'withheld' });
      used.claims.add(id);
      return c.text;
    },
    entity(id, at) {
      const e = get(entities, id, at, 'entity');
      used.entities.add(id);
      return freeze({ id, label: ctx.claim(e.label, at), description: ctx.claim(e.description, at) });
    },
    relation(id, at) {
      const r = get(relationships, id, at, 'relationship');
      used.relationships.add(id);
      return freeze({ ...r, text: ctx.claim(r.claim, at), fromEntity: ctx.entity(r.from, at), toEntity: ctx.entity(r.to, at) });
    },
    dataset(id, at) {
      const d = get(datasets, id, at, 'dataset');
      used.datasets.add(id);
      return freeze({ ...d, title: ctx.claim(d.claim, at), rows: d.rows.map(r => ({ ...r, object: r.entity ? ctx.entity(r.entity, at) : null })) });
    },
  });
  const checkKeep = () => {
    if (dataset !== undefined) requireAt(used.datasets.has(dataset), '/task/dataset', 'Use the primary dataset for this task.', { code: 'task-form-mismatch' });
    for (const [key, ids] of Object.entries(keep)) ids.forEach((id, i) => {
      requireAt(used[key].has(id), `/task/keep/${key}/${i}`, `Required binding ${id} was not used.`, { code: 'obligation-missing' });
    });
  };
  const bindings = () => Object.fromEntries(Object.entries(used).map(([k, ids]) => [k, [...ids].sort()]));
  const refs = () => [...new Set([...used.claims].flatMap(id => claims.get(id).sources))].sort().map(id => sources.get(id));
  return { ctx, checkKeep, bindings, refs };
}
