import { identifier, items, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape, lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { checkedIndex, checkedTextRows, exampleIndex, indexFallback } from '../../lib/language/evidence.mjs';
import { withTextTable } from '../../lib/table-evidence.mjs';
import { labelFace, readingFace } from '../../lib/process/figure-type.mjs';

export const id = 'token-strip';
export const schema = object({
  passage: { ...identifier, description: 'Claim containing the exact string.' },
  segments: list(object({
    end: { type: 'integer', minimum: 1, maximum: 600, description: 'Exclusive Unicode code-point offset. Starts where the previous segment ends (or at 0).' },
    type: { ...identifier, description: 'Entity naming and explaining this segment’s type.' },
  }), 1, 16),
  textTable: identifier,
  indexDataset: { ...identifier, description: 'Optional categorical index: labels “1 · ‹piece›”, “2 · ‹piece›”, etc. (without the brackets; spaces as ␠); dimensionless values are exclusive end offsets.' },
}, ['passage', 'segments']);

// Make otherwise invisible boundaries legible without changing the bound string.
const visible = raw => raw.replace(/[\p{White_Space}\p{Cf}␠\\]/gu, ch => ch === ' ' ? '␠' : `\\u{${ch.codePointAt(0).toString(16).toUpperCase()}}`);
const indexRows = pieces => pieces.map(({ display, end }, i) => [`${i + 1} · ${display}`, end]);
const notation = '␠ = space; \\u{…} = Unicode code point. Positions count code points from 0; end positions are exclusive.';

export function compile({ passage, segments, indexDataset, textTable }, ctx) {
  const text = ctx.claim(passage, '/fields/passage');
  const chars = Array.from(text);
  const boundaries = new Set();
  let count = 0;
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)) {
    count += Array.from(segment).length;
    boundaries.add(count);
  }
  const types = [], typeIds = new Map();
  let start = 0;
  const pieces = segments.map(({ end, type }, i) => {
    const at = `/fields/segments/${i}`;
    requireAt(end > start && boundaries.has(end), `${at}/end`, 'End each piece at a later complete character boundary in the checked string.', { code: 'segment-boundary' });
    if (!typeIds.has(type)) {
      const entity = ctx.entity(type, `${at}/type`);
      requireAt(types.length < 4 && !types.some(t => t.label === entity.label), `${at}/type`, 'Use at most four distinctly named segment types.', { code: 'segment-type' });
      typeIds.set(type, types.length);
      types.push(entity);
    }
    const piece = { start, end, display: visible(chars.slice(start, end).join('')), type: typeIds.get(type) };
    start = end;
    return piece;
  });
  requireAt(start === chars.length, '/fields/segments', 'Cover the whole checked string, including any spaces.', { code: 'segment-coverage' });
  checkedIndex(ctx, indexDataset, indexRows(pieces));
  const alt = [paragraph(text), paragraph(notation), table(['Piece', 'Text', 'Type', 'Positions'], pieces.map((p, i) =>
    [String(i + 1), p.display, types[p.type].label, `${p.start}–${p.end}`])), items(types.map(t => `${t.label} — ${t.description}`), false)];
  checkedTextRows(ctx, textTable, alt[2]);
  return { spec: { pieces, types }, alt, diagnostics: [] };
}
export const fallback = indexFallback;

export function render({ pieces, types }, { hue }) {
  const hues = seriesHues(hue.id, types.length);
  const key = types.map(({ label, description }, i) => `<li data-token-type="${i}" data-va-hue="${hues[i].id}"><details><summary>${marker(hues[i])}<bdi>${escape(label)}</bdi></summary><p>${escape(description)}</p></details></li>`).join('');
  const strip = pieces.map(({ display, start, end, type }, i) => {
    const h = hues[type];
    const note = `${types[type].label}; positions ${start}–${end}`;
    return `<li data-token-type="${type}" data-va-hue="${h.id}"><div class="token-piece" data-token-piece="${i}" role="group" tabindex="0" aria-label="Piece ${i + 1}: ${escape(display)}. ${escape(note)}.">
      <svg class="token-rule" width="100%" height="4" aria-hidden="true" focusable="false"><path d="M0 2H1200" fill="none" stroke="var(--va-hue-mark)" stroke-width="2" stroke-dasharray="${lineStyle(h)}"/></svg>
      <span class="token-id" aria-hidden="true">${String(i + 1).padStart(2, '0')}${marker(h, { size: 13 })}</span><bdi aria-hidden="true">${escape(display)}</bdi><span class="token-offset" aria-hidden="true">${start}–${end}</span>
    </div></li>`;
  }).join('');
  return `<ol class="token-strip" role="list" aria-label="String pieces in order">${strip}</ol><ul class="token-key" role="list" aria-label="Segment type key">${key}</ul>
    ${pieces.some(p => p.display.includes('␠')) ? '<p class="token-notation">␠ marks a space.</p>' : ''}${pieces.some(p => p.display.includes('\\u{')) ? '<p class="token-notation">\\u{…} marks a Unicode code point.</p>' : ''}<div class="token-inspect" aria-hidden="true">${pieces.map(({ start, end, type }, i) => `<p data-token-note="${i}">Piece ${i + 1} · ${escape(types[type].label)} · positions ${start}–${end}</p>`).join('')}</div>`;
}

const scope = '[data-va-kind="token-strip"]';
export const styles = `
${scope} :is(.token-strip, .token-key) { padding: 0; margin: 0; list-style: none; display: flex; flex-wrap: wrap; gap: .35rem; }
${scope} .token-strip { background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; padding: 10px; gap: 5px; }
${scope} .token-strip > li { min-inline-size: 0; max-inline-size: 100%; }
${scope} .token-offset { font: ${labelFace()}; border-block-start: 1px solid var(--va-rule); color: var(--va-ink-3); }
${scope} .token-piece { position: relative; display: grid; gap: .14rem; min-inline-size: 5.8ch; padding: .42rem .52rem .3rem; border: 1px solid var(--va-hue-mark); background: var(--va-hue-tint); }
${scope} .token-rule { position: absolute; inset: 0 0 auto; pointer-events: none; }
${scope} .token-rule path { stroke: var(--va-hue-mark); }
${scope} .token-piece > bdi { font: ${labelFace(17)}; }
${scope} .token-id { display: flex; gap: .3rem; justify-content: space-between; align-items: center; font: ${labelFace()}; color: var(--va-ink-3); }
${scope} .token-key { margin-block-start: .8rem; gap: .25rem .75rem; }
${scope} .token-key > li { flex: 0 1 auto; max-inline-size: 100%; }
${scope} .token-key summary { cursor: pointer; padding: .15rem .25rem; font-size: .85rem; }
${scope} .token-key summary svg { vertical-align: -.18em; margin-inline: .12em .33em; }
${scope} .token-key p { font: ${readingFace(14)}; margin: .2rem .25rem .35rem; }
${scope} :is(.token-notation, .token-inspect p) { color: var(--va-ink-3); font-size: .8rem; margin-block-end: 0; }
${scope} .token-inspect p { display: none; }
${Array.from({ length: 16 }, (_, i) => `${scope}:has(.token-piece[data-token-piece="${i}"]:is(:hover, :focus-visible)) .token-inspect [data-token-note="${i}"] { display: block; }`).join('\n')}
${Array.from({ length: 4 }, (_, i) => `${scope}:has(.token-strip [data-token-type="${i}"] .token-piece:is(:hover, :focus-visible)) .token-key [data-token-type="${i}"] summary,
${scope}:has(.token-key [data-token-type="${i}"] summary:is(:hover, :focus-visible)) .token-strip [data-token-type="${i}"] bdi { text-decoration: underline; text-underline-offset: .18em; }`).join('\n')}
@media (forced-colors: active) {
  ${scope} .token-piece { border-color: currentColor; }
  ${scope} .token-rule path { stroke: currentColor; }
}`;

function example(level, caption, prompt, pieces, types) {
  const claims = { string: pieces.map(([text]) => text).join('') };
  const entities = Object.entries(types).map(([id, [label, note]]) => {
    claims[`${id}-label`] = label;
    claims[`${id}-note`] = note;
    return { id, label: `${id}-label`, description: `${id}-note` };
  });
  let end = 0;
  const segments = pieces.map(([text, type]) => ({ end: end += Array.from(text).length, type }));
  const rows = indexRows(pieces.map(([text], i) => ({ display: visible(text), end: segments[i].end })));
  const dataset = exampleIndex({ claims, entities }, { title: 'Segment boundaries', category: 'Piece · exact text', measure: 'End position (exclusive)', rows });
  const source = `String: “${claims.string}”.\nSegments: ${pieces.map(([text, type]) => `“${visible(text)}” (${types[type][0]})`).join(' | ')}.\n${Object.values(types).map(([label, note]) => `${label}: ${note}`).join(' ')} ${notation}`;
  const example = specimen(id, level, { caption, prompt, passage: source, claims, entities, datasets: [dataset],
    fields: { passage: 'string', segments, indexDataset: dataset.id }, keep: { claims: ['string'], entities: Object.keys(types) } });
  let start = 0;
  return withTextTable(example, 'Segment boundaries', ['Piece', 'Text', 'Type', 'Positions'], pieces.map(([raw, type], i) => {
    const { end } = segments[i];
    const row = [String(i + 1), visible(raw), { claim: `${type}-label` }, `${start}–${end}`];
    start = end;
    return row;
  }));
}
export const examples = [
  example('introductory', 'Where the suffix begins', 'English morphology: show what changes when “replay” becomes “replayed”. Keep the smallest meaningful pieces separate.',
    [['re', 'prefix'], ['play', 'stem'], ['ed', 'suffix']], {
      prefix: ['Prefix', '“re” adds the sense “again”.'], stem: ['Stem', '“play” carries the core meaning.'], suffix: ['Suffix', '“ed” marks the past tense here.'],
    }),
  example('advanced', 'Lexing a register assignment', 'Compiler design: show what the lexer returns before parsing; preserve the spaces in the source but distinguish trivia from syntax tokens.',
    [['r2', 'name'], [' ', 'space'], [':=', 'operator'], [' ', 'space'], ['r1', 'name'], [' ', 'space'], ['+', 'operator'], [' ', 'space'], ['0x10', 'literal']], {
      name: ['Identifier', 'A register name in this notation.'], space: ['Trivia', 'A space is preserved in the strip but ignored by the parser.'],
      operator: ['Operator', '“:=” and “+” are each a single operator token.'], literal: ['Literal', '“0x10” is one hexadecimal integer literal, representing sixteen.'],
    }),
];
