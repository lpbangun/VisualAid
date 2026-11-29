import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { catalog, compile, discover, registeredKinds } from '../../../src/catalog/index.mjs';
import { catalogIds, catalogs, createSlot, protocol } from '../../../src/catalog/a2ui/index.mjs';
import { catalogGroup, wireJSON } from '../../../src/catalog/a2ui/wire.mjs';

const catalogList = Object.values(catalogIds);
const options = { advertisedCatalogs: [catalogIds.core] };
const { brief, proposal } = registeredKinds.find(k => k.id === 'bar').examples[0];
const bar = compile(brief, proposal);
const table = compile(brief, { ...proposal, kind: 'value-table', fields: { datasets: [proposal.fields.dataset] } });
const toggle = compile(brief, { ...proposal, kind: 'view-toggle' }, { capabilities: ['render.interact'] });

test('catalog IDs and per-kind registrations come from the live registry', () => {
  assert.equal(protocol, '1.0');
  assert.equal(catalogIds.core, catalog.catalogId);
  assert.equal(catalogList.length, new Set(catalogList).size);
  const prefix = new URL('../', catalog.catalogId).href;
  assert.deepEqual(catalogList, ['core', 'media', 'spatial'].map(name => `${prefix}${name}/v1`));
  const byKind = new Map();
  for (const group of catalogs) {
    for (const entry of group.components) {
      assert.equal(byKind.has(entry.kind), false);
      byKind.set(entry.kind, [group.group, entry.name]);
    }
  }
  for (const kind of discover().kinds) {
    if (!kind.built) assert.equal(byKind.has(kind.id), false, kind.id);
    else assert.deepEqual(byKind.get(kind.id), [catalogGroup(kind.requires), `Va${kind.id.replace(/(^|-)(.)/g, (_, sep, c) => c.toUpperCase())}`]);
  }
  assert.equal(byKind.size, registeredKinds.length);
  assert.equal(catalogGroup(['image.display', 'image.generate']), 'media');
  assert.equal(catalogGroup(['render.webgl', 'image.display']), 'media');
  assert.equal(catalogGroup(['render.webgl', 'render.interact']), 'spatial');
  assert.equal(catalogGroup(['render.math', 'compute.expr']), 'core');
});

test('single-slot lifecycle carries exactly the compiled visual data and stable revision', () => {
  assert.ok(bar.ok);
  const { messages, deletion, seal } = createSlot('drawing-time', bar, options);
  assert.deepEqual(messages, [{ version: protocol, createSurface: { surfaceId: 'drawing-time', catalogId: catalogIds.core } },
    { version: protocol, updateComponents: { surfaceId: 'drawing-time', components: [{
      id: 'root', component: 'VaBar', revision: bar.revision, spec: { caption: bar.caption, data: bar.spec, assets: [] }, alt: bar.alt,
    }] } }]);
  assert.deepEqual(deletion, { version: protocol, deleteSurface: { surfaceId: 'drawing-time' } });
  assert.equal(seal, createHash('sha256').update(wireJSON({ messages, deletion })).digest('hex'));
  assert.deepEqual(createSlot('drawing-time', bar, options), { messages, deletion, seal });
  assert.throws(() => { messages[1].updateComponents.components[0].revision = 'fake'; }, TypeError);
});

test('Tabs emits distinct alternates, ordered by host choice without learner context', () => {
  assert.ok(bar.ok && table.ok && toggle.ok);
  const batch = createSlot('drawing', [bar, table, toggle], { ...options, first: 'view-toggle' });
  const components = batch.messages[1].updateComponents.components;
  assert.equal(components[0].component, 'Tabs');
  assert.deepEqual(components[0].tabs.map(tab => tab.child), components.slice(1).map(visual => visual.id));
  assert.deepEqual(components.slice(1).map(v => v.component), ['VaViewToggle', 'VaBar', 'VaValueTable']);
  const live = compile({ ...brief, selfReport: 'PRIVATE LEARNER DATA', observation: { task: brief.task.id,
    conditions: { help: 'none', setup: 'comparable' }, outcome: 'matched' }, policy: { ...brief.policy, observationConsent: true } }, proposal);
  assert.deepEqual(createSlot('drawing', bar, options), createSlot('drawing', live, options));
  assert.doesNotMatch(JSON.stringify(batch.messages), /"(?:learner|observation|profile|selfReport)"\s*:|PRIVATE LEARNER DATA/i);
});

test('rejects unadvertised, fabricated, unsuccessful or incompatible inputs before dispatch', () => {
  assert.throws(() => createSlot('drawing', bar, { advertisedCatalogs: [catalogIds.media] }), /not advertised/);
  assert.throws(() => createSlot('drawing', { ...bar }, options), /successful host-compiled/);
  const injected = compile(brief, { ...proposal, fields: { ...proposal.fields, script: '<script>alert(1)</script>' } });
  assert.equal(injected.ok, false);
  assert.throws(() => createSlot('drawing', injected, options), /successful host-compiled/);
  const words = compile({ ...brief, policy: { ...brief.policy, preferWords: true } }, proposal);
  assert.equal(words.kind, 'words');
  assert.throws(() => createSlot('drawing', words, options), /text alternative/);
  assert.throws(() => createSlot('drawing', [bar, bar], options), /Duplicate alternate/);
  assert.throws(() => createSlot('drawing', [], options), /one to three/);
  assert.throws(() => createSlot('drawing', [bar, bar, bar, bar], options), /one to three/);
  assert.throws(() => createSlot('drawing', bar, { ...options, first: 'value-table' }), /preferred kind/);
  const other = compile({ ...brief, sources: brief.sources.map(s => ({ ...s, revision: '2' })) },
    { ...proposal, kind: 'value-table', fields: { datasets: [proposal.fields.dataset] } });
  assert.throws(() => createSlot('drawing', [bar, other], options), /same source evidence/);
});

test('every built kind has an authorable slot, and only admitted asset IDs are added to the envelope', () => {
  for (const kind of registeredKinds) {
    const example = kind.examples.find(e => e.level === 'introductory');
    const result = compile(example.brief, example.proposal, { capabilities: catalog.capabilities.map(c => c.id), assets: example.assets, evidence: example.evidence });
    assert.equal(result.kind, kind.id, kind.id);
    const { messages } = createSlot(kind.id, result, { advertisedCatalogs: catalogList });
    const { updateComponents: { components: [v] } } = messages[1];
    assert.deepEqual(v.spec.assets, result.media.map(a => a.id));
    assert.doesNotMatch(wireJSON(v), /data:image\//i);
  }
});
