import { createHash } from 'node:crypto';
import { catalog, discover, mountPolicy, render } from '../index.mjs';
import { catalogGroup, idPattern, wireJSON } from './wire.mjs';

// catalogId in v1 identifies the core catalog, not the common parent.
export const catalogIds = Object.freeze(Object.fromEntries(['core', 'media', 'spatial'].map(group => [group,
  new URL(`../${group}/v${catalog.version}`, catalog.catalogId).href,
])));
export const protocol = catalog.a2ui.protocol;

export const catalogs = Object.freeze(Object.entries(catalogIds).map(([group, id]) => Object.freeze({ group, id, protocol,
  components: Object.freeze(discover().kinds.filter(kind => kind.built && catalogGroup(kind.requires) === group).map(kind => Object.freeze({
    kind: kind.id, name: catalog.a2ui.componentPrefix + kind.id.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join(''),
    title: kind.name, tagName: `va-catalog-${kind.id}`, family: kind.family, requires: Object.freeze([...kind.requires]),
  }))),
})));
const byKind = new Map(catalogs.flatMap(({ id, components }) => components.map(component => [component.kind, { ...component, catalogId: id }])));
const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};

// Call only from trusted host code with live compile results, not with author input.
// first is a kind ID, not a learner profile. Catalog IDs are the client's advertisement.
export function createSlot(surfaceId, compiled, { advertisedCatalogs, first } = {}) {
  if (typeof surfaceId !== 'string' || !idPattern.test(surfaceId)) throw new TypeError('Use a stable author-side slot ID.');
  if (!Array.isArray(advertisedCatalogs) && !(advertisedCatalogs instanceof Set)) throw new TypeError('Declare the client’s advertised catalog IDs.');
  const results = Array.isArray(compiled) ? compiled : [compiled];
  if (!results.length || results.length > 3) throw new TypeError('A slot takes one to three compiled results.');
  const advertised = new Set(advertisedCatalogs);
  const seen = new Set();
  const variants = results.map(result => {
    // render() is the registry's public live-result check. Its HTML is discarded;
    // the learner client renders only from the compiled data in the messages.
    render(result);
    const entry = byKind.get(result.kind);
    if (!entry) throw new TypeError('No Va component for a words result; use the registry’s text alternative directly.');
    if (!advertised.has(entry.catalogId)) throw new TypeError(`Client has not advertised ${entry.catalogId} for ${entry.kind}.`);
    if (seen.has(entry.kind)) throw new TypeError(`Duplicate alternate kind: ${entry.kind}.`);
    const { capabilities, required } = mountPolicy(result);
    for (const need of required.filter(need => !entry.requires.includes(need))) {
      const group = catalogGroup([need]);
      if (group !== 'core' && !advertised.has(catalogIds[group])) throw new TypeError(`Client has not advertised ${catalogIds[group]} for nested ${entry.kind}.`);
    }
    const optionalMount = capabilities.includes('render.interact') && !entry.requires.includes('render.interact');
    const extra = [...new Set([...required.filter(need => !entry.requires.includes(need)), ...(optionalMount ? ['render.interact'] : [])])];
    seen.add(entry.kind);
    if (wireJSON(result.refs) !== wireJSON(results[0].refs)) throw new TypeError('Slot alternates must cite the same source evidence.');
    return { entry, result, extra };
  });
  if (first !== undefined) {
    const index = variants.findIndex(({ entry }) => entry.kind === first);
    if (index < 0) throw new TypeError('The preferred kind must be a compiled alternate.');
    variants.unshift(...variants.splice(index, 1));
  }
  const defaultId = variants[0].entry.catalogId;
  const visuals = variants.map(({ entry, result, extra }, i) => ({
    id: variants.length === 1 ? 'root' : `visual${i + 1}`, component: entry.name,
    ...(entry.catalogId === defaultId ? {} : { '@catalogId': entry.catalogId }),
    revision: result.revision, spec: { caption: result.caption, data: result.spec, assets: result.media.map(asset => asset.id),
      ...(extra.length && { capabilities: extra }) }, alt: result.alt,
  }));
  const components = visuals.length === 1 ? visuals : [{ id: 'root', component: 'Tabs',
    tabs: visuals.map((visual, i) => ({ title: variants[i].entry.title, child: visual.id })),
    '@accessibility': { label: 'Visual alternatives' },
  }, ...visuals];
  const messages = [
    { version: protocol, createSurface: { surfaceId, catalogId: defaultId } },
    { version: protocol, updateComponents: { surfaceId, components } },
  ];
  const deletion = { version: protocol, deleteSurface: { surfaceId } };
  // Keep the seal in trusted host code, not in the A2UI batch. This binds a
  // component's revision to its payload and slot without shipping registry receipts.
  const seal = createHash('sha256').update(wireJSON({ messages, deletion })).digest('hex');
  return freeze({ messages, deletion, seal });
}
