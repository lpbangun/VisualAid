import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, compile, compileFallback, discover, registeredKinds, render } from '@visualaid/core/catalog';
import { view } from '../../../src/catalog/lib/probe/inner.mjs';

const capabilities = catalog.capabilities.map(({ id }) => id);
const options = { capabilities };
const modules = new Map(registeredKinds.map(module => [module.id, module]));
const example = (id, i = 0) => structuredClone(modules.get(id).examples[i]);
const resultOf = (id, i) => {
  const { brief, proposal } = example(id, i);
  const result = compile(brief, proposal, options);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.kind, id);
  return result;
};

for (const [id, target] of [['sampler', 'threshold-bars'], ['playback', 'staged-scene'], ['live-input', 'token-strip']]) {
  test(`${id} → ${target} on both examples`, () => {
    for (const { brief, proposal } of modules.get(id).examples) {
      const main = compile(brief, proposal, options);
      const plain = compileFallback(brief, proposal, options);
      assert.equal(plain.kind, target, JSON.stringify(plain.diagnostics));
      assert.deepEqual(plain.alt, main.alt);
      assert.deepEqual(plain.bindings, main.bindings);
      assert.deepEqual(plain.refs, main.refs);
      assert.match(render(plain), new RegExp(`data-va-kind="${target}"`));
      if (id === 'sampler') assert.equal(plain.spec.cutoff, main.spec.cutoff);
      if (id === 'playback') assert.deepEqual(plain.spec.stages.map(s => s.label), main.spec.panels.map(p => p.label));
      if (id === 'live-input') assert.deepEqual(plain.spec.pieces.map(p => p.end), main.spec.tokens.map(p => p.end));
    }
  });
}

test('parameters bind each setting, compile all combinations, and select the right static fallback', () => {
  const one = resultOf('parameter-probe');
  assert.deepEqual(one.spec.panels.map(p => p.values), [[5], [10], [15]]);
  assert.equal(one.spec.panels[one.spec.initial].spec.rows[0].values[0], 20);
  assert.deepEqual(one.bindings.datasets, ['high', 'low', 'middle']);
  const three = resultOf('parameter-probe', 1);
  assert.equal(three.spec.panels.length, 8);
  assert.deepEqual(three.spec.panels.at(-1).spec.rows[0].values, [5, 10, 3]);
  const { brief, proposal } = example('parameter-probe', 1);
  const fallback = compile(brief, proposal);
  assert.equal(fallback.kind, 'small-multiples');
  assert.equal(fallback.spec.panels.length, 4);
  assert.deepEqual(fallback.alt, three.alt);
  assert.deepEqual(fallback.bindings, three.bindings);
});

test('a numeric parameter can bind a leaf field without a kind-specific adapter', () => {
  const { brief, proposal: source } = example('sampler');
  brief.claims.push({ ...brief.claims[0], id: 'ref', text: 'Reference cutoff (%)' });
  const proposal = { ...source, kind: 'parameter-probe', fields: { view: view('sampler', source.fields),
    parameters: [{ label: 'ref', min: 20, max: 30, initial: 25, step: 5, pointer: '/cutoff' }] } };
  const result = compile(brief, proposal, options);
  assert.equal(result.kind, 'parameter-probe', JSON.stringify(result.diagnostics));
  assert.deepEqual(result.spec.panels.map(panel => panel.spec.cutoff), [20, 25, 30]);
  assert.deepEqual(result.spec.panels[0].spec.example, result.spec.panels[2].spec.example);
  assert.match(render(result), /data-va-kind="sampler"/);
});

test('nested readers use each available reference kind schema, compiler, renderer and source ledger', () => {
  const leaves = ['bar', 'grouped-bar', 'value-table', 'flow', 'ordered-list', 'layer-stack', 'side-by-side', 'comparison-matrix', 'annotated-text', 'view-toggle'];
  for (const kind of leaves) {
    const { brief, proposal: leaf } = example(kind);
    const direct = compile(brief, leaf, options);
    const add = (id, text) => brief.claims.push({ ...brief.claims[0], id, text });
    add('question', 'Which interpretation fits?'); add('first-choice', 'First'); add('second-choice', 'Second'); add('explanation', 'Read the details.');
    const wrapped = compile(brief, { ...leaf, kind: 'predict-reveal', fields: { question: 'question', choices: ['first-choice', 'second-choice'],
      explanation: 'explanation', view: view(kind, leaf.fields) } }, options);
    assert.equal(wrapped.ok, true, JSON.stringify(wrapped.diagnostics));
    assert.deepEqual(wrapped.spec.view.spec, direct.spec, kind);
    assert.deepEqual(wrapped.alt.slice(3), direct.alt, kind);
    for (const [key, ids] of Object.entries(direct.bindings)) assert.ok(ids.every(id => wrapped.bindings[key].includes(id)), kind);
    assert.ok(render(wrapped).includes(`data-va-kind="${kind}"`), kind);
  }
});

test('inner schemas, malformed and encoded markup, and unverified evidence fail at the nested path', () => {
  const { brief, proposal } = example('predict-reveal');
  function reject(fields, code, path) {
    proposal.fields.view = { kind: 'bar', fieldsJson: fields };
    const result = compile(brief, proposal, options);
    assert.equal(result.ok, false);
    const issue = result.diagnostics.at(-1);
    assert.equal(issue.code, code); assert.equal(issue.path, path);
  }
  reject('{', 'invalid-proposal', '/fields/view/fieldsJson');
  reject('{"dataset":"trial","other":true}', 'invalid-proposal', '/fields/view/fieldsJson/other');
  reject(String.raw`{"dataset":"\u003csvg\u003e"}`, 'invalid-proposal', '/fields/view/fieldsJson/dataset');
  reject('{"dataset":"missing"}', 'unknown-reference', '/fields/view/fieldsJson/dataset');
  brief.sources.push({ ...brief.sources[0], id: 'unverified', status: 'unverified' });
  brief.claims.find(claim => claim.id === 'trial').sources = ['unverified'];
  reject('{"dataset":"trial"}', 'source-unverified', '/fields/view/fieldsJson/dataset');
});

test('slider validation rejects invalid grids, unresolved pointers and mismatched initial values', () => {
  for (const [changes, path] of [[{ step: 0 }, ''], [{ initial: 8 }, '/initial'], [{ pointer: '/absent' }, '/pointer'],
    [{ initial: 5 }, '/pointer'], [{ choices: ['low', 'middle'] }, '/choices']]) {
    const { brief, proposal } = example('parameter-probe');
    Object.assign(proposal.fields.parameters[0], changes);
    assert.equal(compile(brief, proposal, options).diagnostics.at(-1).path, `/fields/parameters/0${path}`);
  }
});

test('sampler validates a discrete percent distribution and cannot draw a zero probability outcome', () => {
  const main = resultOf('sampler');
  assert.deepEqual(main.spec.example, [0, 0, 1, 0, 0, 0, 1, 0]);
  assert.match(JSON.stringify(main.alt), /Reference cutoff: 25%/);
  const { brief, proposal } = example('sampler');
  const [a, b, c, d] = brief.datasets[0].rows;
  [a.y, b.y, c.y, d.y] = [0, 0, 100, 0];
  assert.deepEqual(compile(brief, proposal, options).spec.example, Array(8).fill(2));
  c.y = 99;
  assert.equal(compile(brief, proposal, options).diagnostics.at(-1).path, '/fields/dataset');
});

test('capability checks select named fallbacks and preserve their alternatives', () => {
  const { brief, proposal } = example('playback');
  const result = compile(brief, proposal, { capabilities, reducedMotion: true });
  assert.equal(result.kind, 'staged-scene');
  const staticResult = compile(brief, proposal);
  assert.equal(staticResult.kind, 'flow');
  assert.deepEqual(staticResult.alt, result.alt);
  assert.deepEqual(result.alt, resultOf('playback').alt);
  assert.match(result.diagnostics.find(d => d.code === 'kind-fallback').message, /render\.motion/);
  const live = example('live-input');
  const result2 = compile(live.brief, live.proposal, { capabilities: ['render.interact'] });
  assert.equal(result2.kind, 'token-strip');
  assert.match(result2.diagnostics.find(d => d.code === 'kind-fallback').message, /compute\.live/);
  const prediction = example('predict-reveal');
  assert.equal(compile(prediction.brief, prediction.proposal).kind, 'words');
  assert.equal(discover().kinds.find(kind => kind.id === 'small-multiples').available, true);
});

test('Unicode segmentation preserves combined accents and exposes separators in the alternative', () => {
  const words = resultOf('live-input');
  assert.deepEqual(words.spec.tokens.map(t => t.display), ['Wait', ',', '␠', 'don’t', '␠', 'run', '!']);
  const chars = resultOf('live-input', 1);
  assert.ok(chars.spec.tokens.some(t => t.display === 'e\u0301' && t.name === 'Word'));
  assert.ok(chars.alt.at(-1).rows.some(row => row.includes('␠') && row.includes('Space')));
});
