import { identifier, items, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape, lineStyle, marker, seriesHues } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { checkedIndex, checkedTextRows, exampleIndex, indexFallback } from '../../lib/language/evidence.mjs';
import { withTextTable } from '../../lib/table-evidence.mjs';
import { reading, plate, inspectionStyles } from './inspection.mjs';
export { mount } from './inspection.mjs';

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
  const hues = seriesHues('blue', types.length);
  const key = types.map(({ label, description }, i) => `<li data-va-link="type-${i}" data-va-hue="${hues[i].id}"><strong>${marker(hues[i])}<bdi>${escape(label)}</bdi></strong><p>${escape(description)}</p></li>`).join('');
  const strip = pieces.map(({ display, start, end, type }, i) => {
    const h = hues[type], space = display === '␠';
    return `<li data-va-hue="${h.id}" class="token-piece${space ? ' token-space' : ''}" ${reading(`piece-${i}`,`Piece ${i+1} · ${space ? 'Space' : display}`, [['Type',types[type].label],['Positions',`${start}–${end}`]],h.id,`type-${type}`)}>
      <svg class="token-rule" width="100%" height="4" aria-hidden="true" focusable="false"><path d="M0 2H1200" fill="none" stroke="var(--va-hue-mark)" stroke-width="2" stroke-dasharray="${lineStyle(h)}"/></svg>
      <bdi>${space ? 'Space' : /^0x[\da-f]+$/i.test(display) ? `<code>${escape(display)}</code>` : escape(display)}</bdi><span class="token-offset">${start}–${end}</span>
    </li>`;
  }).join('');
  return plate('Inspect text pieces',`<ol class="token-strip" role="list" aria-label="String pieces in order">${strip}</ol><ul class="token-key" role="list" aria-label="Segment type key">${key}</ul>${pieces.some(p => p.display.includes('\\u{')) ? '<p class="token-notation">\\u{…} marks a Unicode code point.</p>' : ''}`);
}

const scope = '[data-va-kind="token-strip"]';
export const styles = inspectionStyles(scope) + `
${scope} :is(.token-strip,.token-key) { margin:0; padding:0; list-style:none; }
${scope} .token-strip { display:flex; flex-wrap:wrap; gap:5px; }
${scope} .token-piece { position:relative; display:grid; padding:9px 9px 5px; gap:4px; min-inline-size:48px; max-inline-size:100%; border:1px solid var(--va-hue-mark); border-radius:4px; background:var(--va-hue-tint); }
${scope} .token-rule { position:absolute; inset:0 0 auto; pointer-events:none; }
${scope} .token-space { background:var(--va-paper-3); }
${scope} .token-piece bdi { font:650 17px var(--va-sans); }
${scope} .token-piece code { font-variant-ligatures:none; font-feature-settings:'calt' 0; }
${scope} .token-offset { font:14px var(--va-sans); color:var(--va-ink-3); }
${scope} .token-key { margin-block-start:12px; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr)); gap:8px 12px; }
${scope} .token-key > li { border-top:1px solid var(--va-grid); padding:8px 4px; }
${scope} .token-key strong { display:flex; align-items:center; gap:6px; }
${scope} .token-key p { margin:4px 0; }
@media (forced-colors:active) { ${scope} .token-rule path { stroke:currentColor; } }
`;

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
