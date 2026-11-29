import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activation, attention, concentrationAt, descend, distribution, drawToken, energyAt, gradientAt, heightAt, particleBox, rateConstant, slopeAt, successChance, tickBox, tokenize } from '../../../src/catalog/explainer/stages/models.mjs';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} ≈ ${expected}`);
const lexicon = [{ w: 'cat', x: 2, y: 0 }, { w: 'dog', x: 1, y: 0 }, { w: 'oak', x: -2, y: 0 }, { w: 'leaf', x: -1, y: 1 }];
const decoder = { heads: [[1,.2],[.8,.05],[-.55,.27],[1.5,.02]], outputs: lexicon.map(t => t.w), bias: [1.3, 1.05, .85, .35] };

test('token IDs preserve order, case and whitespace; attention masks future keys', () => {
  const ts = tokenize('CAT  dog!', lexicon);
  assert.deepEqual(ts.map(t => [t.raw, t.id, t.type]), [['CAT',1,'word'],['  ',5,'space'],['dog',2,'word'],['!',0,'symbol']]);
  assert.deepEqual(attention(ts, 0, decoder.heads[0]), [1, 0, 0, 0]);
  const row = attention(ts, 2, decoder.heads[0]);
  near(row.reduce((a,b) => a+b), 1);
  assert.notDeepEqual(row, attention(ts, 2, decoder.heads[2]));
  assert.equal(row[3], 0);
});

test('temperature reshapes surviving probabilities and seed replays the continuation', () => {
  const cold = distribution('cat dog', lexicon, decoder, .4, 2);
  const warm = distribution('cat dog', lexicon, decoder, 2, 2);
  assert.ok(cold[0].probability > warm[0].probability);
  assert.deepEqual(cold.map(r => r.word), warm.map(r => r.word));
  assert.deepEqual(warm.slice(2).map(r => r.probability), [0, 0]);
  near(warm.reduce((total, r) => total + r.probability, 0), 1);
  const sampled = drawToken(warm, 137);
  assert.deepEqual(sampled, drawToken(warm, 137));
  assert.ok(sampled.word === warm[0].word || sampled.word === warm[1].word);
  const grounded = distribution(`cat dog ${sampled.word}`, lexicon, decoder, 2, 2);
  assert.notDeepEqual(warm.map(r => r.score), grounded.map(r => r.score));
});

test('secant and tangent values come from the same quadratic as the gradient and descent', () => {
  const m = { a: .5, b: 1 };
  const x = 1.6, y = 1.35, offset = .7;
  near(slopeAt(m, x, 0), 1.6);
  near(slopeAt(m, x, offset), (heightAt(m, x + offset, 0) - heightAt(m, x, 0)) / offset);
  assert.deepEqual(gradientAt(m, x, y), [1.6, 2.7]);
  near(heightAt(m, x, y), 3.1025);
  const path = [[x,y]];
  for (let i = 0; i < 5; i++) path.push(descend(m, path.at(-1), .25));
  path.forEach(([a,b], i) => { near(a, x * .75 ** i); near(b, y * .5 ** i); });
});

test('particle encounters count once while overlapping and kinetic controls move the half-life', () => {
  const m = { seed: 1638, barrier: 6, lowered: 2.5, product: 1.4, coefficient: .32 };
  const a = particleBox(m, 3, 3), b = particleBox(m, 3, 3);
  for (let i = 0; i < 240; i++) { tickBox(a); tickBox(b); }
  assert.deepEqual(a, b);
  assert.ok(a.hits > 0);
  const pair = { particles: [{ x: 20, y: 20, vx: 0, vy: 0 }, { x: 30, y: 20, vx: 0, vy: 0 }], hits: 0, ticks: 0, contacts: new Set() };
  tickBox(pair); tickBox(pair); assert.equal(pair.hits, 1);
  pair.particles[1].x = 100; tickBox(pair); pair.particles[1].x = 30; tickBox(pair); assert.equal(pair.hits, 2);
  for (const catalyst of [false, true]) {
    near(energyAt(m, 0, catalyst), 0); near(energyAt(m, .5, catalyst), activation(m, catalyst)); near(energyAt(m, 1, catalyst), m.product);
    const k = rateConstant(m, 3, catalyst), half = 1 / (3 * k);
    near(concentrationAt(3, k, half), 1.5);
  }
  const weak = particleBox(m,4,5), strong = particleBox(m,4,5);
  for (let i=0; i<300; i++) { tickBox(weak,successChance(m,5,0)); tickBox(strong,successChance(m,5,1)); }
  assert.ok(strong.products>weak.products);
  assert.equal(strong.particles.filter(p=>p.alive).length,strong.particles.length-strong.products);
  assert.equal(strong.particles.filter(p=>p.alive&&p.species==='P').length,strong.products+1);
  assert.ok(successChance(m,5,.5)>successChance(m,5,0));
  assert.ok(rateConstant(m, 3, true) > rateConstant(m, 3, false));
  assert.ok(rateConstant(m, 5, false) > rateConstant(m, 1, false));
});
