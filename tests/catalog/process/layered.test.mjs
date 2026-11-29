import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, registeredKinds, render } from '@visualaid/core/catalog';
import { layoutGraph, rankGraph } from '../../../src/catalog/lib/process/layered.mjs';

const nodes = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
const edge = (from, to) => ({ from, to, kind: 'flow' });

test('layering reduces crossings in a fixed rank and honours a cycle spine', () => {
  const edges = [edge('a', 'd'), edge('b', 'c'), edge('d', 'e'), edge('c', 'e')];
  const { ranks, crossings } = rankGraph(nodes, edges, [['a', 'b'], ['c', 'd'], ['e']]);
  assert.equal(crossings, 0);
  assert.deepEqual(ranks[1], ['d', 'c']);
  const loop = edge('e', 'a');
  const ranked = rankGraph(nodes, [loop, edge('d', 'e'), edge('a', 'd')], undefined, ['a', 'd', 'e']);
  assert.ok(ranked.feedback.has(loop));
  assert.equal(ranked.rankOf.get('e'), 2);
});

test('branch, merge, and return paths have orthogonal legs and meet node boundaries', () => {
  const edges = [edge('a', 'b'), edge('a', 'c'), edge('b', 'd'), edge('c', 'd'), edge('d', 'e'), edge('e', 'a')];
  const spec = layoutGraph(nodes, edges, undefined, ['a', 'b', 'd', 'e']);
  assert.deepEqual(spec, layoutGraph(nodes, edges, undefined, ['a', 'b', 'd', 'e']));
  assert.equal(spec.connections.length, edges.length);
  for (const { edge, points } of spec.connections) {
    const from = spec.placed.get(edge.from), to = spec.placed.get(edge.to);
    assert.equal(points[0][1], from.y + from.h);
    assert.equal(points.at(-1)[1], to.y);
    for (const [i, [x, y]] of points.slice(1).entries()) {
      const [a, b] = points[i];
      assert.ok(x === a || y === b);
      for (const p of spec.placed.values()) {
        const hit = x === a ? x > p.x && x < p.x + p.w && Math.min(y, b) < p.y + p.h && Math.max(y, b) > p.y :
          y > p.y && y < p.y + p.h && Math.min(x, a) < p.x + p.w && Math.max(x, a) > p.x;
        assert.equal(hit, false);
      }
    }
  }
});

test('wide and compact graphs keep every target and share one labelled trunk', () => {
  const splits = ['b', 'c', 'd'].map(to => ({ ...edge('a', to), label: 'One shared payload' }));
  const edges = [...splits, edge('b', 'e'), edge('d', 'e'), edge('e', 'a')];
  for (const compact of [false, true]) {
    const graph = layoutGraph(nodes, edges, [['a'], ['b', 'c', 'd'], ['e']], undefined, compact);
    assert.equal(graph.fans.length, 1);
    const [fan] = graph.fans;
    assert.deepEqual(fan.peers, splits);
    assert.equal(fan.points[0][1], graph.placed.get('a').y + graph.placed.get('a').h);
    assert.equal(graph.connections.length, edges.length);
    for (const { edge: branch, points } of graph.connections.filter(c => c.fan)) {
      assert.equal(points[0][1], fan.bus[0][1]);
      assert.equal(points.at(-1)[1], graph.placed.get(branch.to).y);
    }
    assert.equal(graph.sheetWidth, compact ? 336 : 960);
  }
});

test('container headings only render when backed by a stage-name claim', () => {
  const module = registeredKinds.find(k=>k.id==='block-diagram');
  const {brief,proposal} = structuredClone(module.examples[0]);
  assert.doesNotMatch(render(compile(brief,proposal)), /<text class="dg-meta"/);
  const names = ['Capture','Boost','Play'];
  proposal.fields.stageNames = names.map((name,i)=> {
    const id=`heading-${i}`;
    brief.claims.push({...brief.claims[0],id,text:name});
    return id;
  });
  const result = compile(brief,proposal);
  assert.ok(result.ok, JSON.stringify(result.diagnostics));
  assert.match(render(result), /class="dg-meta"[^>]*>Capture</);
  assert.match(JSON.stringify(result.alt), /Capture: Microphone/);
});

test('direct route labels are bound claims, not free writer text', () => {
  const pipeline = registeredKinds.find(k => k.id === 'pipeline');
  const example = structuredClone(pipeline.examples[0]);
  const result = compile(example.brief, example.proposal);
  assert.ok(result.ok);
  assert.match(render(result), /dg-edge-label[^>]*><bdi>Mixed feed/);
  assert.match(result.alt[1].items[0], /Mixed feed/);
  example.proposal.fields.routes[0].label = 'unknown-claim';
  assert.equal(compile(example.brief, example.proposal).diagnostics.at(-1).path, '/fields/routes/0/label');
});
