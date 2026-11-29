import { attention, distribution, drawToken, fixed, fmt, tokenize } from './models.mjs';
import { button, chips, circle, describe, e, hueTag, line, link, panel, part, path, plot, readout, slider, slot, sync, text, update, values, wire } from './ui.mjs';

const display = t => t.type === 'space' ? '␣'.repeat(t.raw.length) : t.raw;
const pct = v => `${fixed(v * 100, 1)}%`;
const barScale = '<div class="gx-bar-row gx-bar-scale" aria-hidden="true"><span></span><div><span>0%</span><span>50%</span><span>100%</span></div></div>';
const current = (m, s) => tokenize(s.sentence, m.lexicon).filter(t => t.type !== 'space').slice(-16);
const promptChoices = m => chips('Example sentences', m.decoder.samples.map((str, i) => button(e(str), `example:${i}`)).join(''));
function tokenFigure(m, s) {
  const ts = tokenize(s.sentence, m.lexicon);
  const cards = ts.length ? ts.map(t => `<li data-link="pieces" class="gx-token gx-${t.type}"><bdi>${e(display(t))}</bdi><small>${t.type === 'space' ? 'space' : t.type} · ${t.id}</small></li>`).join('') : '<li>Type a sentence to see its pieces.</li>';
  return [`<ol class="gx-tokens">${cards}</ol>`, `${ts.length} tokens · spaces shown as ␣`, ts.length ?
    [describe(`${ts.length} tokens. Spaces are shown as ␣.`), values(['#', 'Piece', 'Type', 'ID'], ts.map((t, i) => [i + 1, display(t), t.type, t.id]))] : [describe('No tokens.')]];
}
export const tokensStage = {
  hue: 'magenta', family: 'Language and notation', glyph: '▮', model: ['lexicon', 'decoder'], params: ['sentence'], targets: ['pieces'],
  render(m, s) {
    const [chart, status, alt] = tokenFigure(m, s);
    return panel(`<label class="gx-field">Sentence <input type="text" data-input="sentence" maxlength="96" value="${e(s.sentence)}" autocomplete="off" spellcheck="false" dir="auto"></label>${promptChoices(m)}`,
      chart, status, alt, `<div class="gx-keys">${link('pieces', '▮ Token pieces')}</div>`);
  },
  mount(root, m, ctx) {
    const set = sentence => ctx.set({ sentence: sentence.slice(0, 96), trail: [], query: -1, neighbor: '' });
    return wire(root, ctx, () => {
      const [chart, status, alt] = tokenFigure(m, ctx.state);
      sync(root, 'sentence', ctx.state.sentence); update(root, 'chart', chart); readout(root, 'status', status); update(root, 'alt', alt);
    }, { actions: { example: i => set(m.decoder.samples[+i]) }, input: { sentence: set } });
  },
};
const embKinds = { plant: ['blue', '■'], animal: ['magenta', '▮'], other: ['orange', '⬡'] };
function embedClass(t) { return t.x < -1 ? 'plant' : t.x > 1 ? 'animal' : 'other'; }
function embeddingFigure(m, s) {
  const unique = [...new Map(current(m, s).filter(t => t.id).map(t => [t.id, m.lexicon[t.id - 1]])).values()];
  const fromSentence = unique.length > 0;
  const chosen = unique.find(t => t.w === s.neighbor) ?? unique.find(t => Math.abs(t.x) > 1) ?? unique[0] ?? m.lexicon[0];
  const distance = t => Math.hypot(t.x - chosen.x, t.y - chosen.y);
  const near = m.lexicon.filter(t => t !== chosen).map(t => ({ ...t, distance: distance(t) })).sort((a, b) => a.distance - b.distance).slice(0, 3);
  const px = v => 220 + v * 53, py = v => 130 - v * 32;
  const grid = [-3, -2, -1, 0, 1, 2, 3].map(v => line(px(v), py(-3), px(v), py(3), v ? 'grid' : 'axis') + line(px(-3), py(v), px(3), py(v), v ? 'grid' : 'axis')).join('');
  const dots = m.lexicon.map(t => {
    const x = px(t.x), y = py(t.y), c = embedClass(t), cls = `node ${c}`;
    const point = c === 'plant' ? path([[x-4,y-4],[x+4,y-4],[x+4,y+4],[x-4,y+4]], cls, true) : c === 'animal' ?
      path([[x-3,y-5],[x+3,y-5],[x+3,y+5],[x-3,y+5]], cls, true) : path([[x-5,y],[x-2.5,y-4],[x+2.5,y-4],[x+5,y],[x+2.5,y+4],[x-2.5,y+4]], cls, true);
    const labelX = x + (t.x > 1.7 ? -9 : 9), anchor = t.x > 1.7 ? 'end' : 'start';
    return (chosen === t ? circle(x, y, 10, 'selected') : '') + point + text(labelX, y + 4, t.w, 'node-label', `text-anchor="${anchor}"`);
  }).join('');
  const rays = near.map(t => line(px(chosen.x), py(chosen.y), px(t.x), py(t.y), 'guide')).join('');
  return [plot(grid + part('neighbors', rays) + dots + text(385, 230, 'x₁') + text(225, 25, 'x₂'), 249),
    `${fromSentence ? '' : 'No known word in input. Example: '}${chosen.w} = (${fmt(chosen.x)}, ${fmt(chosen.y)}) · nearest: ${near.map(t => t.w).join(', ')}`,
    [describe(`Euclidean distances from ${chosen.w}. The three nearest are ${near.map(t => t.w).join(', ')}.`),
      values(['Word', 'Group', 'x₁', 'x₂', 'Distance'], m.lexicon.map(t => [t.w, embedClass(t), t.x, t.y, fmt(distance(t), 4)]))],
    chips('Probe an input token', (unique.length ? unique : [chosen]).map(t => button(e(t.w), `pick:${t.w}`, `aria-pressed="${t === chosen}"`)).join(''))];
}
export const embeddingStage = {
  hue: 'teal', family: 'Space and function', glyph: '●', model: ['lexicon', 'decoder'], params: ['sentence', 'neighbor'], targets: ['neighbors'],
  render(m, s) {
    const [chart, status, alt, picks] = embeddingFigure(m, s);
    return panel(slot('picks', picks), chart, status, alt, `<div class="gx-keys">${Object.entries(embKinds).map(([key, [hue]]) => hueTag(hue, key === 'other' ? 'Context words' : `${key}s`)).join('')}${link('neighbors', 'Nearest links')}</div>`);
  },
  mount(root, m, ctx) {
    return wire(root, ctx, () => {
      const [chart, status, alt, picks] = embeddingFigure(m, ctx.state);
      update(root, 'chart', chart); update(root, 'picks', picks); readout(root, 'status', status); update(root, 'alt', alt);
    }, { actions: { pick: neighbor => ctx.set({ neighbor }) } });
  },
};
function attentionFigure(m, s) {
  const ts = current(m, s), i = s.query < 0 ? ts.length - 1 : Math.min(s.query, ts.length - 1);
  const weights = attention(ts, i, m.decoder.heads[s.head]);
  const qs = chips('Choose the query token', ts.map((t, j) => button(`${j + 1} · <bdi>${e(t.raw)}</bdi>`, `query:${j}`, `aria-pressed="${j === i}"`)).join(''));
  const bars = ts.map((t, j) => `<div class="gx-bar-row" data-link="weights"><span><bdi>${j + 1} · ${e(t.raw)}</bdi></span><span class="gx-bar-track"><i style="--amount:${weights[j] * 100}%"></i></span><strong>${j > i ? 'Masked' : pct(weights[j])}</strong></div>`).join('');
  const status = ts.length ? `Query: ${i + 1} · ${ts[i].raw} · layer ${1 + Math.floor(s.head / 2)}, head ${1 + s.head % 2}` : 'No query';
  const alt = ts.length ? [describe(status), values(['Key token', 'Attention'], ts.map((t, j) => [`${j + 1} · ${t.raw}`, j > i ? 'Masked (0%)' : pct(weights[j])]))] : [describe('No query or keys. Enter text in the tokenizer.')];
  return [bars ? barScale + bars : '<p>Enter text in the tokenizer.</p>', status, alt, qs];
}
export const attentionStage = {
  hue: 'violet', family: 'Structure', glyph: '◆', model: ['lexicon', 'decoder'], params: ['sentence', 'query', 'head'], targets: ['weights'],
  render(m, s) {
    const [chart, status, alt, qs] = attentionFigure(m, s);
    return panel(`<label class="gx-field">Layer and head <select data-input="head">${m.decoder.heads.map((_, i) => `<option value="${i}" ${i === s.head ? 'selected' : ''}>Layer ${1 + Math.floor(i / 2)} / Head ${1 + i % 2}</option>`).join('')}</select></label>${slot('queries', qs)}`,
      chart, status, alt, `<div class="gx-keys">${link('weights', '◆ Attention weights')}</div>`);
  },
  mount(root, m, ctx) {
    return wire(root, ctx, () => {
      const [chart, status, alt, qs] = attentionFigure(m, ctx.state);
      update(root, 'chart', chart); update(root, 'queries', qs); readout(root, 'status', status); update(root, 'alt', alt); sync(root, 'head', ctx.state.head);
    }, { actions: { query: i => ctx.set({ query: +i }) }, change: { head: v => ctx.set({ head: +v }) } });
  },
};
const contextSentence = s => [s.sentence.trim(), ...s.trail.map(t => t.word)].filter(Boolean).join(' ');
function probabilityFigure(m, s, sampling) {
  const rows = distribution(sampling ? contextSentence(s) : s.sentence, m.lexicon, m.decoder, s.temperature, s.topK);
  const bars = rows.map(r => `<div class="gx-bar-row ${r.kept ? '' : 'gx-excluded'}" data-link="${r.kept ? 'probability' : 'cutoff'}"><span>${e(r.word)}</span><span class="gx-bar-track"><i style="--amount:${r.probability * 100}%"></i></span><strong>${r.kept ? pct(r.probability) : 'Excluded'}</strong></div>`).join('');
  const last = s.trail.at(-1);
  const status = sampling && last ? `Draw ${s.trail.length}: ${last.word} (u = ${fixed(last.draw, 4)}; chance ${pct(last.probability)})` :
    `${s.topK} of ${rows.length} candidates retained · T = ${fmt(s.temperature)}`;
  const alt = [describe(`Temperature ${fmt(s.temperature)}; top-k ${s.topK}.${sampling ? ` Current context: ${contextSentence(s) || '(empty)'}.` : ''}`),
    values(['Token', 'Logit', 'Probability'], rows.map(r => [r.word, fmt(r.score, 5), r.kept ? pct(r.probability) : 'Excluded (0%)']))];
  if (sampling && last) alt.push(values(['Draw', 'Token', 'u', 'Chance'], s.trail.map((t, i) => [i + 1, t.word, fixed(t.draw, 6), pct(t.probability)])));
  const trail = `<p class="gx-continuation"><bdi>${e(s.sentence.trim() || '(empty prompt)')}</bdi>${s.trail.map(t => ` <strong>${e(t.word)}</strong>`).join('')}</p>`;
  return [barScale + bars, status, alt, trail, rows];
}
function probabilityStage(sampling) {
  return {
    hue: sampling ? 'red' : 'blue', family: sampling ? 'Probe' : 'Quantity', glyph: sampling ? '▲' : '■', model: ['lexicon', 'decoder'],
    params: ['sentence', 'temperature', 'topK', ...(sampling ? ['trail'] : [])], targets: ['probability', 'cutoff'],
    render(m, s) {
      const [chart, status, alt, trail] = probabilityFigure(m, s, sampling);
      const controls = sampling ? '<span class="gx-control-label">Prompt and continuation</span>' + slot('trail', trail) + chips('Continuation', button('Draw one token →', 'draw') + button('Reset draws', 'reset')) :
        `<div class="gx-controls-grid">${slider('temperature', 'Temperature', .4, 2, .05, s.temperature)}${slider('topK', 'Top-k', 1, m.decoder.outputs.length, 1, s.topK)}</div>`;
      return panel(controls, `<div class="gx-bars">${chart}</div>`, status, alt,
        `<div class="gx-keys">${link('probability', 'Retained probability')}${link('cutoff', 'Top-k cutoff')}</div>`);
    },
    mount(root, m, ctx) {
      const redraw = () => {
        const [chart, status, alt, trail] = probabilityFigure(m, ctx.state, sampling);
        sync(root, 'temperature', ctx.state.temperature); sync(root, 'topK', ctx.state.topK);
        update(root, 'chart', `<div class="gx-bars">${chart}</div>`); readout(root, 'status', status); update(root, 'alt', alt); update(root, 'trail', trail);
        const draw = root.querySelector('[data-action="draw"]');
        if (draw) draw.setAttribute('aria-disabled', String(ctx.state.trail.length >= 12));
      };
      return wire(root, ctx, redraw, { input: { temperature: v => ctx.set({ temperature: +v }), topK: v => ctx.set({ topK: +v }) },
        actions: { reset: () => ctx.set({ trail: [] }), draw: () => {
          const { trail } = ctx.state;
          if (trail.length >= 12) return;
          const [, , , , rows] = probabilityFigure(m, ctx.state, true);
          ctx.set({ trail: [...trail, drawToken(rows, trail.at(-1)?.next ?? m.decoder.seed)] });
        } } });
    },
  };
}
export const probabilitiesStage = probabilityStage(false);
export const samplingStage = probabilityStage(true);