import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, compileFallback, discover, registeredKinds, render } from '../../../src/catalog/index.mjs';

const example = (id, index = 0) => structuredClone(registeredKinds.find(k => k.id === id).examples[index]);
const run = ({ brief, proposal, evidence }) => compile(brief, proposal, { evidence });
const ok = sample => {
  const result = run(sample);
  assert.ok(result.ok, JSON.stringify(result.diagnostics));
  return result;
};
function rejects(sample, code, path) {
  const result = run(sample);
  assert.equal(result.ok, false, JSON.stringify(result));
  assert.ok(result.diagnostics.some(d => d.code === code && d.path === path), JSON.stringify(result.diagnostics));
}

test('structure is complete and all first fallbacks preserve alternatives and bindings', () => {
  const entries = discover().kinds.filter(entry => entry.family === 'structure');
  assert.equal(entries.length, 11);
  for (const entry of entries) {
    assert.ok(entry.available, entry.id);
    for (const index of [0, 1]) {
      const sample = example(entry.id, index), result = ok(sample);
      const fallback = compileFallback(sample.brief, sample.proposal, { evidence: sample.evidence });
      assert.equal(fallback.kind, entry.fallback, JSON.stringify(fallback.diagnostics));
      assert.deepEqual(fallback.alt, result.alt);
      assert.deepEqual(fallback.bindings, result.bindings);
      assert.deepEqual(fallback.refs, result.refs);
    }
  }
});

test('grid expands checked row masks with leading zeroes, preserves orientation and fits a dense matrix', () => {
  const patch = ok(example('cell-grid'));
  assert.equal(patch.spec.mode, 'patch');
  assert.deepEqual(patch.spec.rows[1], { row: 2, bits: '011000', mask: 24 });
  assert.deepEqual(patch.alt[1].rows[1], ['2', '011000', '2, 3', '24']);
  const bitmap = example('cell-grid', 1);
  const dots = ok(bitmap);
  assert.equal(dots.spec.mode, 'dot');
  assert.equal(dots.spec.columns * dots.spec.rows.length, 144);
  assert.equal(dots.spec.rows[0].bits, '000000000000');
  assert.equal(dots.alt[1].rows[1][4], '1: Lit');
  assert.equal(dots.alt[1].rows[1][3], '0: Unlit');
  const fallback = compileFallback(bitmap.brief, bitmap.proposal, { evidence: bitmap.evidence });
  assert.deepEqual(fallback.bindings.matrices, ['bitmap']);
  assert.equal(fallback.spec.blocks[1].rows.flatMap(row => row.slice(1)).length, 144);
  bitmap.evidence.matrices[0].values[0][0] = 2;
  rejects(bitmap, 'grid-states', '/fields/matrix');
  const badMask = example('cell-grid');
  badMask.brief.datasets[0].rows[0].y = 64;
  rejects(badMask, 'grid-mask', '/fields/dataset');
  const gap = example('cell-grid');
  gap.brief.datasets[0].rows.at(-1).x += 1;
  rejects(gap, 'grid-rows', '/fields/dataset');
  const bare = example('cell-grid');
  bare.proposal.fields.columns = 6;
  rejects(bare, 'invalid-proposal', '/fields/columns');
  const unproved = example('cell-grid');
  unproved.brief.claims.find(c => c.id === 'state-one').scope = 'illustrative';
  rejects(unproved, 'source-unverified', '/fields/states/1');
});

test('split covers the block exactly and preserves decimal and very small sizes', () => {
  const exampleSplit = ok(example('split-diagram', 1));
  const { portions, total } = exampleSplit.spec;
  assert.equal(total, '128 KiB');
  assert.equal(portions[0].start, 0);
  assert.equal(portions.at(-1).end, 1);
  assert.equal(portions.at(-1).end - portions.at(-1).start, 0.5 / 128);
  const html = render(exampleSplit);
  assert.match(html, /class="st-leader"[^>]*>5/);
  assert.match(html, /Status registers<\/bdi><\/strong> · <span class="st-amount">0\.5 KiB/);
  assert.match(html, /slice widened for visibility/);
  const precise = example('split-diagram');
  [0.1, 0.2, 0.000001].forEach((value, i) => { precise.brief.datasets[0].rows[i].y = value; });
  assert.equal(ok(precise).spec.total, '0.300001 cm');
  precise.brief.datasets[0].rows[0].y = 0;
  rejects(precise, 'split-size', '/fields/dataset');
});

test('lookup selects a real row and does not interpolate or guess missing keys', () => {
  const numeric = ok(example('lookup', 1));
  assert.deepEqual(numeric.spec.rows[numeric.spec.selected], { key: '128', output: '1.03125 µmol/L', detail: null });
  const categorical = ok(example('lookup'));
  assert.match(categorical.alt[0].text, /Exact key B selects row 2\. Output: 3 points/);
  assert.equal((render(categorical).match(/class="st-match"/g) ?? []).length, 1);
  const absent = example('lookup');
  absent.proposal.fields.row = 5;
  rejects(absent, 'lookup-row', '/fields/row');
  const markup = example('lookup');
  markup.proposal.fields.dataset = '<svg onload="bad">';
  rejects(markup, 'invalid-proposal', '/fields/dataset');
});

test('set memberships align by key, place each item once and reject nonbinary values', () => {
  const sample = example('set-diagram', 1);
  sample.brief.datasets[1].rows.reverse();
  const { spec } = ok(sample);
  assert.equal(spec.regions.length, 8);
  assert.deepEqual(spec.regions[0].members, ['Hugo']);
  assert.deepEqual(spec.regions[7].members, ['Amal', 'Kim']);
  assert.equal(new Set(spec.regions.flatMap(r => r.members)).size, 12);
  sample.brief.datasets[1].rows[0].y = 2;
  rejects(sample, 'set-membership', '/fields/datasets');
});

test('tree distinguishes containment, descent, cycles and multiple parents', () => {
  const { layout } = ok(example('tree')).spec;
  assert.deepEqual(layout.map(({ label, depth }) => [label, depth]),
    [['Library', 0], ['Fiction shelves', 1], ['Fairy-tale book', 2], ['Poetry shelves', 1]]);
  assert.equal(ok(example('tree', 1)).spec.layout.at(-1).depth, 4);
  const cycle = example('tree');
  addRelation(cycle, { kind: 'inside', from: 'library', to: 'tales' });
  rejects(cycle, 'tree-cycle', '/fields/relationships/2');
  const twoParents = example('tree');
  addRelation(twoParents, { kind: 'inside', from: 'tales', to: 'library' });
  rejects(twoParents, 'tree-multiple-parents', '/fields/relationships/3');
});

function addRelation(sample, relation) {
  sample.brief.relationships.push({ id: 'extra-edge', claim: 'connection-1', ...relation });
  sample.proposal.fields.relationships.push('extra-edge');
}

test('concept graph and system routes bind only checked, unambiguous edges', () => {
  const concept = example('concept-graph');
  addRelation(concept, { kind: 'linked', from: 'lamp', to: 'shadow' });
  rejects(concept, 'graph-parallel-edge', '/fields/relationships/3');
  const system = example('block-diagram');
  [system.proposal.fields.stages[1], system.proposal.fields.stages[2]] = [system.proposal.fields.stages[2], system.proposal.fields.stages[1]];
  rejects(system, 'block-route', '/fields/relationships/0');
  const relations = example('relation-list');
  relations.brief.claims.find(c => c.id === 'connection-1').scope = 'illustrative';
  rejects(relations, 'source-unverified', '/fields/relationships/0');
});
