import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createExplainerHost, createExplainerSurface, guidedCatalogId, renderExplainer } from '@visualaid/core/catalog/explainer';
import { catalogIds } from '../../../src/catalog/a2ui/index.mjs';
import { wireJSON } from '../../../src/catalog/a2ui/wire.mjs';

const slugs = ['how-a-language-model-reads', 'slopes-and-surfaces', 'reactions-and-rates'];
const root = new URL('../../../examples/catalog-explainers/', import.meta.url);
const json = (slug, file) => JSON.parse(readFileSync(new URL(`${slug}/${file}.json`, root)));
const capabilities = ['render.interact', 'render.motion'];
const load = (slug = slugs[0]) => [json(slug, 'brief'), json(slug, 'proposal')];
const seal = batch => createHash('sha256').update(wireJSON(batch)).digest('hex');

for (const slug of slugs) test(`${slug}: evidence, deterministic compile, static alternative and sealed A2UI`, () => {
  const [brief, proposal] = load(slug);
  const host = createExplainerHost(brief, { capabilities });
  assert.ok(host.discover().stages.length >= 15);
  const compiled = host.compile(proposal);
  assert.equal(compiled.ok, true, JSON.stringify(compiled.diagnostics));
  assert.equal(compiled.spec.steps.length, 7);
  if (slug === slugs[0]) assert.equal(compiled.spec.models.lexicon.length,36);
  assert.equal(compiled.bindings.relationships.length, 2);
  assert.deepEqual(compiled, host.compile(proposal));
  assert.ok(Object.isFrozen(compiled.spec.defaults));
  const markup = renderExplainer(compiled);
  assert.equal((markup.match(/Text alternative|Figure data &amp; text alternative/g) ?? []).length, 7);
  assert.doesNotMatch(markup, /<script/);
  const surface = createExplainerSurface(compiled, { advertisedCatalogs: new Set([guidedCatalogId, catalogIds.core]) });
  assert.equal(surface.seal, seal(surface.batch));
  assert.equal(surface.slots.route.seal, seal(surface.slots.route.batch));
  assert.equal(surface.slots.route.batch.messages[1].updateComponents.components[0].revision, compiled.spec.steps[0].revision);
  assert.deepEqual(surface, json(slug, 'a2ui'));
  assert.throws(() => renderExplainer({ ...compiled }), /host-compiled/);
  assert.throws(() => createExplainerSurface(compiled, { advertisedCatalogs: [catalogIds.core] }), /guided catalog/);
  assert.throws(() => createExplainerSurface(compiled, { advertisedCatalogs: [guidedCatalogId] }), /not advertised/);
});

test('closed proposal, delegated kind schema and all source refs are enforced', () => {
  const [brief, proposal] = load();
  const host = createExplainerHost(brief, { capabilities });
  function invalid(edit, path, code = 'invalid-field') {
    const p = structuredClone(proposal); edit(p);
    const result = host.compile(p);
    assert.equal(result.ok, false);
    assert.deepEqual([result.diagnostics.at(-1).path, result.diagnostics.at(-1).code], [path, code]);
  }
  invalid(p => { p.steps[1].prompt = '<script>alert(1)</script>'; }, '/steps/1/prompt', 'invalid-proposal');
  invalid(p => { p.steps[1].markup = 'plain'; }, '/steps/1/markup', 'invalid-proposal');
  invalid(p => { p.steps[0].fields.svg = 'not permitted'; }, '/steps/0/fields/svg', 'invalid-proposal');
  invalid(p => { p.steps[1].stage = 'unknown'; }, '/steps/1/stage', 'unknown-stage');
  invalid(p => { p.steps[1].parameters = []; }, '/steps/1/parameters');
  invalid(p => { p.steps[3].links[0].target = 'not-addressable'; }, '/steps/3/links/0/target');
  invalid(p => { p.steps[3].links[0].claim = p.steps[1].links[0].claim; }, '/steps/3/links/0/claim');
  invalid(p => { p.steps[3].prose[0] = 'other'; }, '/steps/3/prose/0', 'unknown-reference');
  invalid(p => { p.steps[3].prose[0] = p.steps[2].prose[0]; p.steps[3].links = []; }, '/task/keep/claims/3', 'obligation-missing');
  invalid(p => { p.steps[1].id = p.steps[0].id; }, '/steps/1/id');
  invalid(p => { p.models.decoder = p.steps[1].prompt; }, '/models/decoder');
  const poisoned = structuredClone(brief);
  poisoned.sources.find(s => s.id === 'model').status = 'unverified';
  assert.equal(createExplainerHost(poisoned).compile(proposal).diagnostics.at(-1).code, 'source-unverified');
});

test('policy fallback preserves flow bindings, checked prose and stage data without controls', () => {
  const [brief, proposal] = load();
  brief.policy.visuals = false;
  const host = createExplainerHost(brief, { capabilities });
  const result = host.compile(proposal);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.spec.interactive, false);
  assert.equal(result.spec.visual, false);
  assert.equal(result.spec.steps[0].kind, 'words');
  assert.match(renderExplainer(result), /class="gx-alt" open/);
  assert.deepEqual(createExplainerSurface(result, { advertisedCatalogs: [guidedCatalogId] }).slots, {});
});

test('no declared motion and denied interaction cannot be enabled by writer parameters', () => {
  const [brief, proposal] = load(slugs[2]);
  const r = createExplainerHost(brief, { capabilities, reducedMotion: true }).compile(proposal);
  assert.equal(r.spec.motion, false);
  brief.policy.interaction = false;
  const declined = createExplainerHost(brief, { capabilities }).compile(proposal);
  assert.equal(declined.spec.interactive, false);
  assert.equal(declined.spec.motion, false);
});
