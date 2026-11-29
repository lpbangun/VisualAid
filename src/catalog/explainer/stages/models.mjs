import { identifier, list, object } from '../../contracts.mjs';

const num = (minimum, maximum) => ({ type: 'number', minimum, maximum });
const int = (minimum, maximum) => ({ ...num(minimum, maximum), type: 'integer' });
const sentence = { type: 'string', minLength: 1, maxLength: 96 };
const word = { type: 'string', pattern: '^[a-z]{1,12}$' };
export const modelSchemas = {
  lexicon: list(object({ w: word, x: num(-3, 3), y: num(-3, 3) }), 4, 12),
  lexiconExtra: list({ type: 'string', pattern: '^[a-z]{1,12}:-?[0-3](\\.[0-9]{1,2})?:-?[0-3](\\.[0-9]{1,2})?$' }, 1, 28),
  decoder: object({ samples: list(sentence, 2, 4), heads: list(list(num(-4, 4), 2, 2, false), 4, 4, false),
    outputs: list(word, 4, 6), bias: list(num(-4, 4), 4, 6, false), seed: int(1, 65535), temperature: num(.4, 2), topK: int(1, 6) }),
  calculus: object({ a: num(.3, .6), b: num(.8, 1.2), x: num(-2, 2), y: num(-2, 2), offset: num(0, 1), rate: num(.05, .95) }),
  kinetics: object({ temperature: int(1, 5), concentration: int(1, 4), catalyst: { type: 'boolean' }, barrier: num(4, 7),
    lowered: num(2, 3), product: num(1, 2), coefficient: num(.05, .4), seed: int(1, 65535) }),
};
export const names = identifier;
export const fmt = (x, n = 2) => String(Number(x.toFixed(n)));
export const fixed = (x, n = 2) => x.toFixed(n);
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const nextRandom = seed => (Math.imul(1664525, seed) + 1013904223) >>> 0;
export const uniform = seed => seed / 4294967296;

export function tokenize(text, lexicon) {
  const entries = new Map(lexicon.map((v, i) => [v.w, { ...v, id: i + 1 }]));
  return [...text.matchAll(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)].map(([raw]) => {
    const entry = entries.get(raw.toLowerCase());
    return { raw, id: entry?.id ?? (/^\s/u.test(raw) ? lexicon.length + 1 : 0), x: entry?.x ?? 0, y: entry?.y ?? 0,
      type: entry ? 'word' : /^\s/u.test(raw) ? 'space' : /^[\p{L}\p{N}]/u.test(raw) ? 'unknown' : 'symbol' };
  });
}
export function softmax(scores, temperature = 1) {
  const max = Math.max(...scores);
  const e = scores.map(v => Math.exp((v - max) / temperature));
  const total = e.reduce((sum, v) => sum + v, 0);
  return e.map(v => v / total);
}
export function attention(tokens, i, head) {
  if (i < 0 || i >= tokens.length) return [];
  const q = tokens[i];
  const weights = softmax(tokens.slice(0, i + 1).map((k, j) => head[0] * (q.x * k.x + q.y * k.y) / 9 - head[1] * (i - j)));
  return tokens.map((_, j) => weights[j] ?? 0);
}
export function distribution(text, lexicon, decoder, temperature, k) {
  const tokens = tokenize(text, lexicon).filter(t => t.type !== 'space').slice(-16);
  const context = [0, 0];
  for (const head of decoder.heads) attention(tokens, tokens.length - 1, head).forEach((p, j) => {
    context[0] += p * tokens[j].x / decoder.heads.length;
    context[1] += p * tokens[j].y / decoder.heads.length;
  });
  const ranked = decoder.outputs.map((word, i) => {
    const { x, y } = lexicon.find(t => t.w === word);
    return { word, score: decoder.bias[i] + (context[0] * x + context[1] * y) / 9, index: i };
  }).sort((a, b) => b.score - a.score || a.index - b.index);
  const probs = softmax(ranked.slice(0, k).map(r => r.score), temperature);
  return ranked.map((r, i) => ({ ...r, kept: i < k, probability: probs[i] ?? 0 }));
}
export function drawToken(rows, seed) {
  const next = nextRandom(seed), draw = uniform(next);
  let cumulative = 0;
  const eligible = rows.filter(row => row.kept);
  for (const row of eligible) {
    cumulative += row.probability;
    if (draw < cumulative) return { word: row.word, draw, next, probability: row.probability };
  }
  const row = eligible.at(-1);
  return { word: row.word, draw, next, probability: row.probability };
}

export const heightAt = (m, x, y) => m.a * x * x + m.b * y * y;
export const gradientAt = (m, x, y) => [2 * m.a * x, 2 * m.b * y];
export const slopeAt = (m, x, dx) => m.a * (2 * x + dx);
export function descend(m, [x, y], rate) {
  const [gx, gy] = gradientAt(m, x, y);
  return [x - rate * gx, y - rate * gy];
}

export const activation = (m, catalyst) => m.barrier - Number(catalyst) * (m.barrier - m.lowered);
export const successChance = (m, temperature, catalyst) => Math.exp(-activation(m, catalyst) / temperature);
export const rateConstant = (m, temperature, catalyst) => m.coefficient * Math.exp(-activation(m, catalyst) / temperature);
export const concentrationAt = (c, k, t) => c / (1 + c * k * t);
// Cubic easing joins each side of the peak with zero derivative at the join.
export function energyAt(m, progress, catalyst) {
  const peak = activation(m, catalyst), ease = t => t * t * (3 - 2 * t);
  return progress <= .5 ? peak * ease(progress * 2) : peak + (m.product - peak) * ease(progress * 2 - 1);
}

export function particleBox(m, concentration, temperature) {
  let seed = m.seed;
  const roll = () => uniform(seed = nextRandom(seed));
  const particles = Array.from({ length: 4 + concentration * 4 }, (_, i) => {
    // Jittered cells start apart while preserving repeatability across settings.
    const angle = roll() * 2 * Math.PI, speed = (28 + roll() * 16) * Math.sqrt(temperature);
    return { x: 18 + (i % 5) * 74 + roll() * 48, y: 13 + Math.floor(i / 5) * 44 + roll() * 25,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, species: i === 0 ? 'P' : i % 2 ? 'A' : 'B', alive: true };
  });
  return { particles, contacts: new Set(), hits: 0, ticks: 0, mixed: 0, products: 0, seed, flash: null };
}
export function tickBox(box, chance = 0) {
  const radius = 7, diameter = radius * 2;
  box.ticks++;
  for (const p of box.particles) for (const [axis, velocity, bound] of [['x', 'vx', 380], ['y', 'vy', 190]]) {
    p[axis] += p[velocity] / 60;
    if (p[axis] < radius || p[axis] > bound - radius) {
      const wall = clamp(p[axis], radius, bound - radius);
      p[axis] = 2 * wall - p[axis];
      p[velocity] *= -1;
    }
  }
  const contacts = new Set();
  for (let i = 0; i < box.particles.length; i++) for (let j = i + 1; j < box.particles.length; j++) {
    const a = box.particles[i], b = box.particles[j];
    if (a.alive !== false && b.alive !== false && (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= diameter ** 2) {
      const id = i * box.particles.length + j;
      contacts.add(id);
      if (box.contacts.has(id)) continue;
      box.hits++;
      if ((a.species === 'A' && b.species === 'B') || (a.species === 'B' && b.species === 'A')) {
        box.mixed++;
        box.seed = nextRandom(box.seed);
        if (uniform(box.seed) < chance) {
          a.species = 'P'; b.alive = false;
          box.products++;
          box.flash = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, tick: box.ticks };
        }
      }
    }
  }
  box.contacts = contacts;
}
