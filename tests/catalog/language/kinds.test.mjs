import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, compileFallback, discover, registeredKinds, render } from '@visualaid/core/catalog';

const math = { capabilities: ['render.math'] };
const example = (kind, i = 0) => structuredClone(registeredKinds.find(m => m.id === kind).examples[i]);
const claim = (brief, id) => brief.claims.find(c => c.id === id);
function passes({ brief, proposal, evidence }, options) {
  const r = compile(brief, proposal, { evidence, ...options });
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(r.kind, proposal.kind);
  return r;
}
function rejects({ brief, proposal, evidence }, code, path, options = math) {
  const r = compile(brief, proposal, { evidence, ...options });
  assert.equal(r.ok, false);
  assert.ok(r.diagnostics.some(d => d.code === code && d.path === path), JSON.stringify(r.diagnostics));
}

test('token strip preserves segments, offsets and reusable non-colour identities', () => {
  const ex = example('token-strip', 1);
  const result = passes(ex);
  assert.deepEqual(result.spec.pieces.slice(0, 3), [
    { start: 0, end: 2, display: 'r2', type: 0 }, { start: 2, end: 3, display: '␠', type: 1 }, { start: 3, end: 5, display: ':=', type: 2 },
  ]);
  assert.equal(result.alt[0].text, 'r2 := r1 + 0x10');
  assert.deepEqual(result.alt[2].rows.at(-1), ['9', '0x10', 'Literal', '11–15']);
  const html = render(result);
  assert.deepEqual([...html.matchAll(/data-va-link="type-\d" data-va-hue="(\w+)"/g)].map(m => m[1]), ['blue', 'green', 'violet', 'amber']);
  assert.match(html, /stroke-dasharray="9 5"/);
  assert.match(html, /class="token-piece token-space"[^>]+>\s*<svg[^]*?<bdi>Space<\/bdi>/);
  ex.proposal.fields.segments.pop();
  rejects(ex, 'segment-coverage', '/fields/segments');
});

test('token offsets count code points and respect extended grapheme boundaries', () => {
  const ex = example('token-strip');
  delete ex.proposal.fields.indexDataset;
  delete ex.proposal.fields.textTable;
  claim(ex.brief, ex.proposal.fields.passage).text = 'A👩‍🔬e\u0301';
  const segments = ex.proposal.fields.segments;
  segments.forEach((segment, i) => { segment.end = [1, 4, 6][i]; });
  const result = passes(ex);
  assert.deepEqual(result.spec.pieces.map(p => p.display), ['A', '👩\\u{200D}🔬', 'e\u0301']);
  segments[1].end = 3;
  rejects(ex, 'segment-boundary', '/fields/segments/1/end');
});

test('math is source-bound and lays out fractions, indices, powers and roots without evaluation', () => {
  const ex = example('equation-breakdown', 1);
  assert.deepEqual(discover().kinds.find(k => k.id === ex.proposal.kind).missing, ['render.math']);
  const primary = passes(ex, math);
  const fallback = compile(ex.brief, ex.proposal, { evidence: ex.evidence });
  assert.equal(fallback.kind, 'value-table');
  assert.deepEqual(fallback.alt, primary.alt);
  assert.deepEqual(fallback.bindings, primary.bindings);
  assert.deepEqual(fallback.refs, primary.refs);
  const html = render(primary);
  for (const selector of ['<mfrac>', '<msqrt>', '<msub>', '<msup>']) assert.ok(html.includes(selector), selector);
  assert.deepEqual(primary.spec.terms.map(t => t.label), ['Δt', 'Δt_0', '1', 'v', 'c']);
  assert.equal(primary.alt[0].text, 'Δt = Δt_0 / sqrt(1 - v^2/c^2)');
  ex.proposal.fields.annotations.reverse();
  assert.deepEqual(passes(ex, math).spec, primary.spec);
  ex.proposal.fields.annotations.pop();
  rejects(ex, 'term-mismatch', '/fields/annotations');
});

test('equations reject unsupported syntax and deep nesting at the formula field', () => {
  const ex = example('equation-breakdown');
  const formula = claim(ex.brief, 'formula');
  for (const invalid of ['A = b(h)', 'A = b*h//2', 'A = sqrt(b, h)', 'A = b = h', 'A = (((((((b)))))))', 'A = alert("run")']) {
    formula.text = invalid;
    rejects(ex, 'formula-notation', '/fields/formula');
  }
});

test('a checked fallback index cannot replace the visual entries; it is optional', () => {
  for (const kind of ['token-strip', 'equation-breakdown', 'analogy-map']) {
    const ex = example(kind);
    const ds = ex.brief.datasets[0];
    const options = kind === 'equation-breakdown' ? math : {};
    ds.rows[0].y++;
    rejects(ex, 'index-mismatch', '/fields/indexDataset');
    delete ex.proposal.fields.indexDataset;
    delete ex.proposal.fields.textTable;
    const primary = passes(ex, options);
    const fallback = compileFallback(ex.brief, ex.proposal, options);
    assert.equal(fallback.kind, 'words');
    assert.deepEqual(fallback.alt, primary.alt);
    assert.deepEqual(fallback.bindings, primary.bindings);
    assert.ok(fallback.diagnostics.some(d => d.code === 'fallback-incompatible'));
  }
});

test('worked solutions keep the reason beside the destination line and check the adjacency', () => {
  const ex = example('worked-solution', 1);
  const r = passes(ex);
  assert.deepEqual(r.spec.rows[3].equality, ['ΔQ/Q̄', '−40/100 = −0.4']);
  assert.match(r.spec.rows[3].reason, /40-unit drop/);
  assert.match(r.alt[0].items[3], /−40\/100 = −0.4.*40-unit drop/);
  ex.proposal.fields.links.reverse();
  rejects(ex, 'sequence-mismatch', '/fields/links/0');
});

test('code trace reads exact values from aligned rows and marks each changed cell', () => {
  const ex = example('code-trace', 1);
  const r = passes(ex);
  assert.deepEqual(r.spec.lines[1].cells, [
    { text: '2', changed: false }, { text: '4', changed: false }, { text: '8', changed: false }, { text: '6', changed: true },
  ]);
  assert.match(render(r), /trace-change[^>]+&quot;Before&quot;,&quot;8&quot;[^>]+&quot;After&quot;,&quot;32&quot;[^>]+>.*<bdi>32<\/bdi>/);
  assert.match(JSON.stringify(r.alt), /M2 \+= delta \* \(10 - mean\).*32/);
  ex.brief.datasets[1].rows.pop();
  rejects(ex, 'dataset-mismatch', '/fields/datasets');
});

test('analogy matches bind checked relationships and keep their boundary in text', () => {
  const ex = example('analogy-map', 1);
  const r = passes(ex);
  assert.deepEqual(r.alt[0].headers, ['Hydraulic loop', 'Series circuit', 'How they match']);
  assert.match(r.alt[1].text, /signal speed/);
  ex.brief.relationships[0].kind = 'flow';
  rejects(ex, 'analogy-mismatch', '/fields/links/0');
});

test('definition cards preserve reasons and reject an example also listed as a non-example', () => {
  const ex = example('definition-card', 1);
  const r = passes(ex);
  assert.deepEqual(r.alt[1].rows.map(row => row[1]), ['Example', 'Example', 'Non-example', 'Non-example']);
  assert.match(r.alt[1].rows[1][2], /−1.*−2.*0/);
  ex.proposal.fields.nonExamples[0] = ex.proposal.fields.examples[0];
  rejects(ex, 'case-mismatch', '/fields/nonExamples/0');
});

test('language proposals contain references and bounded data, not author markup or A2UI', () => {
  for (const kind of ['token-strip', 'equation-breakdown', 'worked-solution', 'code-trace', 'analogy-map', 'definition-card']) {
    const ex = example(kind);
    ex.proposal.fields.data = '<svg onload="alert(1)">';
    rejects(ex, 'invalid-proposal', '/fields/data');
    ex.proposal.fields.data = { surfaceUpdate: [] };
    rejects(ex, 'invalid-proposal', '/fields/data');
  }
  const ex = example('equation-breakdown');
  const unchecked = { ...ex.brief.sources[0], id: 'unchecked', status: 'unverified' };
  ex.brief.sources.push(unchecked);
  claim(ex.brief, 'formula').sources = [unchecked.id];
  rejects(ex, 'source-unverified', '/fields/formula');
});
