import { freeze, get } from '../explainer/v2/validate.mjs';
import { requireAt } from './contracts.mjs';

export function bindingContext({ b, sources, claims, entities, relationships, datasets, media = new Map() }) {
  const used = { claims: new Set(), entities: new Set(), relationships: new Set(), datasets: new Set(), assets: new Set() };
  const raster = new Map(), missingMedia = [];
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
    asset(id, at, { kind, basis, adapt = false } = {}) {
      // The evidence and alt still compile if this visual is never selected.
      used.assets.add(id);
      const a = media.get(id);
      const unavailable = (code, path, message) => { missingMedia.push({ code, path, message }); return null; };
      if (!a) return unavailable('asset-unavailable', at, 'The host has not supplied the selected raster.');
      for (const right of adapt ? ['display', 'adaptation'] : ['display']) {
        const { status } = a.rights[right];
        if (status !== 'allow') return unavailable(`rights-${status}`, at, `The host has not allowed ${right}.`);
      }
      if (a.status !== 'admitted' || (kind && a.kind !== kind)) return unavailable('asset-unavailable', at, 'No matching raster was admitted.');
      if (adapt && !basis) return unavailable('asset-basis-mismatch', at, 'Adaptation requires the exact raster basis.');
      for (const key of basis ? ['sha256', 'width', 'height'] : []) {
        if (basis[key] !== a.basis[key]) return unavailable('asset-basis-mismatch', at, 'The selected raster basis has changed.');
      }
      const ref = freeze({ id, kind: a.kind, basis: structuredClone(a.basis), provenance: structuredClone(a.provenance) });
      raster.set(id, ref);
      return ref;
    },
  });
  const checkKeep = () => {
    if (dataset !== undefined) requireAt(used.datasets.has(dataset), '/task/dataset', 'Use the primary dataset for this task.', { code: 'task-form-mismatch' });
    if (asset !== undefined && used.assets.size) requireAt(used.assets.has(asset), '/task/asset', 'Use the primary asset for this task.', { code: 'task-form-mismatch' });
    for (const [key, ids] of Object.entries(keep)) ids.forEach((id, i) => {
      requireAt(used[key].has(id), `/task/keep/${key}/${i}`, `Required binding ${id} was not used.`, { code: 'obligation-missing' });
    });
  };
  const bindings = () => Object.fromEntries(Object.entries(used).map(([k, ids]) => [k, [...ids].sort()]));
  const refs = () => [...new Set([...used.claims].flatMap(id => claims.get(id).sources))].sort().map(id => sources.get(id));
  const checkAssets = () => {
    const first = missingMedia[0];
    if (first) requireAt(false, first.path, first.message, { code: first.code, severity: 'withheld', repair: 'Supply an admitted local raster with display rights and the required adaptation permission and basis, or choose words.' });
  };
  return { ctx, checkKeep, checkAssets, bindings, refs, rasterRefs: () => [...raster.values()] };
}
