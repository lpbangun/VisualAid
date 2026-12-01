import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { reading, plate, inspectionStyles } from '../language/inspection.mjs';
import { specimen } from '../../reference/examples.mjs';

export const id = 'live-input';
const maxLength = 160;
const tokenTypes = ['word', 'number', 'space', 'symbol'];
export const schema = object({ passage: identifier, mode: { enum: ['words', 'characters'] },
  types: object(Object.fromEntries(tokenTypes.map(type => [type, identifier]))),
}, ['passage', 'mode']);

// Patterns are chosen by this module, never supplied by the proposal. The
// same table drives plain JS in the offline atlas and compile-time examples.
const classes = [
  { name: 'Word', code: 'W', pattern: String.raw`^\p{L}` },
  { name: 'Number', code: 'N', pattern: String.raw`^\p{N}` },
  { name: 'Space', code: 'S', pattern: String.raw`^\s` },
  { name: 'Symbol', code: 'P', pattern: '.' },
];
const patterns = {
  words: String.raw`\p{L}[\p{L}\p{M}]*(?:['’]\p{L}[\p{L}\p{M}]*)*|\p{N}+(?:\.\p{N}+)?|\s+|[\s\S]`,
};
const rules = {
  words: 'Groups letters into words, decimal digits into numbers, and consecutive spaces together. Other symbols are separate.',
  characters: 'Separates complete characters, keeping combining marks and joined emoji sequences together.',
};
const whitespace = { ' ': '␠', '\n': '↵', '\t': '⇥', '\r': '␍' };
const invisible = String.raw`[\p{Cc}\p{Cf}]`;
function describe(raw, type) {
  const hidden = new RegExp(invisible, 'u');
  const joined = /\p{Extended_Pictographic}/u.test(raw);
  return { display: [...raw].map(c => whitespace[c] ?? (type.code === 'S' || (!joined && hidden.test(c)) ? `U+${c.codePointAt(0).toString(16).toUpperCase()}` : c)).join(''),
    code: type.code, name: type.name, bytes: [...new TextEncoder().encode(raw)].map(n=>n.toString(16).padStart(2,'0').toUpperCase()).join(' ') };
}
// Shared verbatim with the browser mount. A word-rule boundary may fall inside
// a grapheme (e.g. a joined emoji); snap it forward before splitting.
function split(text, pattern) {
  const graphemes = Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), ({ segment }) => segment);
  if (!pattern) return graphemes;
  const stops = [];
  let end = 0;
  for (const raw of text.match(new RegExp(pattern, 'gu')) ?? []) stops.push(end += raw.length);
  const result = [];
  let start = 0;
  end = 0;
  let i = 0;
  for (const grapheme of graphemes) {
    end += grapheme.length;
    if (end < stops[i]) continue;
    result.push(text.slice(start, end));
    start = end;
    while (stops[i] <= end) i++;
  }
  return result;
}
const countLabel = count => `${count} ${count === 1 ? 'segment' : 'segments'}`;
const tokenOf = raw => describe(raw, classes.find(type => new RegExp(type.pattern, 'u').test(raw)) ?? classes.at(-1));
export const tokenize = (text, mode) => split(text.slice(0, maxLength), patterns[mode]).map(tokenOf);

export function compile({ passage, mode, types }, ctx) {
  const text = ctx.claim(passage, '/fields/passage');
  requireAt(text.length <= maxLength, '/fields/passage', `Use a source example no longer than ${maxLength} characters.`);
  const pattern = patterns[mode] ?? null, rule = rules[mode];
  let end = 0;
  const tokens = split(text, pattern).map(raw => ({ ...tokenOf(raw), end: end += Array.from(raw).length }));
  const typeNames = [...new Set(tokens.map(({ name }) => name.toLowerCase()))];
  const definitions = types ? typeNames.map(key => {
    const type = ctx.entity(types[key], `/fields/types/${key}`);
    requireAt(type.label.toLowerCase() === key, `/fields/types/${key}`, `Bind the checked ${key} label.`);
    return type;
  }) : [];
  return { spec: { text, tokens, maxLength, mode, pattern, rule, classes, whitespace, invisible }, diagnostics: [], alt: [paragraph(rule), paragraph(text),
    ...(definitions.length ? [paragraph(definitions.map(({ label, description }) => `${label}: ${description}`).join(' '))] : []),
    paragraph(countLabel(tokens.length)), ...Array.from({ length: Math.ceil(tokens.length / 32) }, (_, group) =>
      table(['Position', 'Segment', 'Type', ...(mode==='characters' ? ['UTF-8 bytes (hex)'] : [])], tokens.slice(32 * group, 32 * (group + 1)).map(({ display, name, bytes }, i) => [String(32 * group + i + 1), display, name, ...(mode==='characters' ? [bytes] : [])])))] };
}
export const fallback = ({ passage, types }, spec) => types && spec.tokens.length <= 16 ? {
  passage, segments: spec.tokens.map(({ end, name }) => ({ end, type: types[name.toLowerCase()] })),
} : null;

const paintHue = { W:'blue', N:'green', S:'violet', P:'amber' };
const displayType = (name,mode) => mode==='characters' && name==='Word' ? 'Letter' : name;
export function render({ text, tokens, maxLength, rule, mode }) {
  return `<div class="va-live-editor va-control-panel" data-va-live-editor hidden><label>Try your own text<textarea rows="2" maxlength="${maxLength}" spellcheck="false">${escape(text)}</textarea></label>
    <button type="button" data-va-live-reset>Reset text</button></div>
    <p class="va-live-rule">${escape(rule)}${mode==='characters' ? ' Bytes shown in hexadecimal.' : ''}</p><p class="va-live-count" role="status" aria-atomic="true">${countLabel(tokens.length)}</p>
    ${plate('Inspect segments', `<dl class="va-token-tally" aria-label="Segments by category">${classes.map(({code,name}) => `<div data-type="${code}" data-va-link="type-${code}"><dt>${displayType(name,mode)}</dt><dd>${tokens.filter(t=>t.code===code).length}</dd></div>`).join('')}</dl>
    <ol class="va-live-strip" aria-label="Segments in order" tabindex="0">${tokens.map(({ display, code, name, bytes },i) => `<li data-type="${code}" ${reading(`token-${i}`,`Segment ${i+1}`,[['Type',displayType(name,mode)],['Text',display.replaceAll('␠','⎵')],...(mode==='characters' ? [['UTF-8',bytes]] : [])],paintHue[code],`type-${code}`)}>
      <span class="va-live-type">${displayType(name,mode)}</span><bdi>${escape(display.replaceAll('␠','⎵'))}</bdi>${mode==='characters' ? `<span class="va-live-bytes">${escape(bytes)}</span>` : ''}</li>`).join('')}</ol><p class="va-live-more" hidden>Scroll the segment list to see the remaining chips.</p>`)}
    `;
}

export function mount(root, spec, runtime) {
  const controls = root.querySelector('[data-va-live-editor]');
  const input = controls.querySelector('textarea');
  const reset = controls.querySelector('button');
  const count = root.querySelector('.va-live-count');
  const strip = root.querySelector('.va-live-strip');
  const initial = [...strip.childNodes], initialCount = count.textContent;
  const totals = [...root.querySelectorAll('.va-token-tally dd')];
  const inspect = strip.closest('[data-va-inspection]');
  let dispose;
  function mountInspection() { dispose = runtime?.mountKind?.('bar',inspect,spec); }
  const more=inspect.querySelector('.va-live-more');
  const observer = new root.ownerDocument.defaultView.ResizeObserver(() => {
    const overflow=strip.scrollHeight>strip.clientHeight+1;
    strip.toggleAttribute('data-overflow',overflow);
    more.hidden=!overflow;
    strip.setAttribute('aria-label',overflow?'Segments in order. Scroll to read all segments.':'Segments in order');
  });
  observer.observe(strip);
  mountInspection();
  function tally(tokens = []) {
    totals.forEach((node,i) => { node.textContent = String(tokens.filter(t=>t.code===spec.classes[i].code).length); });
  }
  const hostCompute = runtime?.computeLive;
  const segmenter = hostCompute ? null : new Intl.Segmenter('en', { granularity: 'grapheme' });
  const pieces = text => {
    const graphemes = [...segmenter.segment(text)];
    if (!spec.pattern) return graphemes.map(({ segment }) => segment);
    let end = 0;
    const stops = (text.match(new RegExp(spec.pattern, 'gu')) ?? []).map(raw => end += raw.length);
    const result = [];
    let start = 0, i = 0;
    for (const { index, segment } of graphemes) {
      end = index + segment.length;
      if (end < stops[i]) continue;
      result.push(text.slice(start, end));
      start = end;
      while (stops[i] <= end) i++;
    }
    return result;
  };
  const hidden = new RegExp(spec.invisible, 'u');
  const classes = spec.classes.map(rule => ({ ...rule, test: new RegExp(rule.pattern, 'u') }));
  const local = text => pieces(text).map(raw => {
    const { code, name } = classes.find(type => type.test.test(raw)) ?? classes.at(-1);
    const display = [...raw].map(c => spec.whitespace[c] ?? (code === 'S' || hidden.test(c) ? `U+${c.codePointAt(0).toString(16).toUpperCase()}` : c)).join('');
    return { code, name, display };
  });
  const valid = tokens => Array.isArray(tokens) && tokens.length <= spec.maxLength && tokens.every(token =>
    token && typeof token === 'object' && !Array.isArray(token) && Object.keys(token).every(key=>['display','code','name','bytes'].includes(key)) &&
    (token.bytes === undefined || typeof token.bytes === 'string' && /^(?:[0-9A-F]{2})(?: [0-9A-F]{2}){0,639}$/.test(token.bytes)) &&
    classes.some(type => type.code === token.code && type.name === token.name) &&
    typeof token.display === 'string' && token.display.length > 0 && token.display.length <= spec.maxLength * 8);
  function paint(tokens) {
    dispose?.();
    const hues = {W:'blue',N:'green',S:'violet',P:'amber'};
    const nodes = tokens.map(({ code, name, display, bytes },i) => {
      const li = root.ownerDocument.createElement('li');
      li.dataset.type = code;
      const label = display.replaceAll('␠','⎵');
      const type = spec.mode==='characters' && name==='Word' ? 'Letter' : name;
      li.dataset.vaPartDatum = JSON.stringify({key:`token-${i}`, name:`Segment ${i+1}`, group:`type-${code}`, hue:hues[code], readoutOnly:true, rows:[['Type',type],['Text',label],...(spec.mode==='characters' && bytes ? [['UTF-8',bytes]] : [])]});
      const badge = root.ownerDocument.createElement('span');
      badge.className = 'va-live-type'; badge.textContent = type;
      const value = root.ownerDocument.createElement('bdi'); value.textContent = label;
      li.append(badge, value);
      if (spec.mode==='characters' && bytes) {
        const byteLabel = root.ownerDocument.createElement('span');
        byteLabel.className = 'va-live-bytes'; byteLabel.textContent = bytes; li.append(byteLabel);
      }
      return li;
    });
    strip.replaceChildren(...nodes); tally(tokens); mountInspection();
    count.textContent = tokens.length ? `${tokens.length} ${tokens.length === 1 ? 'segment' : 'segments'}` : 'No segments';
  }
  let version = 0;
  function show() {
    const changed = ++version;
    const text = input.value.slice(0, spec.maxLength);
    const fail = () => {
      if (changed !== version) return;
      dispose?.(); strip.replaceChildren(); tally();
      count.textContent = 'Could not segment this text. Edit it or reset to the example.';
    };
    const receive = tokens => {
      if (changed !== version) return;
      if (valid(tokens)) paint(tokens); else fail();
    };
    try {
      const answer = hostCompute ? hostCompute(text, { mode: spec.mode }) : local(text);
      if (answer instanceof Promise) {
        dispose?.(); strip.replaceChildren(); count.textContent = 'Segmenting text…';
        answer.then(receive, fail);
      } else receive(answer);
    } catch { fail(); }
  }
  function restore() {
    version++;
    input.value = spec.text;
    dispose?.(); strip.replaceChildren(...initial); count.textContent = initialCount; tally(spec.tokens);
  }
  input.addEventListener('input', show);
  const resetExample = () => { restore(); mountInspection(); };
  reset.addEventListener('click', resetExample);
  controls.hidden = false;
  return () => {
    input.removeEventListener('input', show);
    reset.removeEventListener('click', resetExample);
    controls.hidden = true; observer.disconnect(); more.hidden=true; strip.removeAttribute('data-overflow'); strip.setAttribute('aria-label','Segments in order'); restore();
  };
}

const scope = '[data-va-kind="live-input"]';
export const styles = inspectionStyles(scope) + `
${scope} .va-live-editor { display:flex; align-items:end; flex-wrap:wrap; gap:.6rem; }
${scope} label { display: grid; gap: .25rem; flex: 1 1 13rem; min-inline-size: 0; font-size: .9rem; font-weight: 650; }
${scope} textarea { inline-size: 100%; resize: vertical; }
${scope} .va-token-tally { display:flex; flex-wrap:wrap; gap:.4rem 1rem; margin-block:.4rem 1rem; }
${scope} .va-token-tally div { display:flex; gap:.4rem; }
${scope} .va-token-tally dd { margin:0; font-variant-numeric:tabular-nums; font-weight:600; }
${scope} [data-type="W"] .va-live-type { color:var(--va-blue-ink); }
${scope} [data-type="N"] .va-live-type { color:var(--va-green-ink); }
${scope} [data-type="S"] .va-live-type { color:var(--va-violet-ink); }
${scope} [data-type="P"] .va-live-type { color:var(--va-amber-ink); }
${scope} .va-live-rule, ${scope} .va-live-legend { font-size: .85rem; color: var(--va-ink-3); }
${scope} .va-live-count { font-size: .86rem; font-weight: 700; }
${scope} .va-live-strip { display:flex; flex-wrap:wrap; align-content:start; padding:2px; list-style:none; gap:.35rem; }
${scope}:has(.va-live-editor:not([hidden])) .va-live-strip { max-block-size:13rem; overflow:auto; scrollbar-width:auto; overscroll-behavior:contain; padding:6px; border:1px solid var(--va-grid); border-radius:6px; }
@media(max-width:560px) { ${scope}:has(.va-live-editor:not([hidden])) .va-live-strip { block-size:16rem; } }
${scope} .va-live-strip li { scroll-margin:6px; }
${scope} .va-live-strip[data-overflow] { border:1px solid var(--va-rule); border-radius:6px; }
${scope} .va-live-more { font-size:14px; color:var(--va-ink-3); margin:4px 0 0; }
${scope}:has(.va-live-editor:not([hidden])) .va-live-more[hidden] { display:block !important; visibility:hidden; }
${scope} .va-token-tally div { padding-inline:4px; }

${scope} .va-live-strip li { display:grid; grid-template-rows: auto 1fr; align-items:center; justify-items:start; min-block-size:59px; min-inline-size:68px; max-inline-size:100%; padding:.28rem .45rem; background:var(--va-blue-tint); border:1px solid var(--va-blue-mark); border-radius:.35rem; }
${scope} .va-live-strip li[data-type="N"] { background:var(--va-green-tint); border-color:var(--va-green-mark); }
${scope} .va-live-strip li[data-type="S"] { background:var(--va-paper); border-color:var(--va-violet-mark); border-style:dashed; }
${scope} .va-live-strip li[data-type="P"] { background:var(--va-amber-tint); border-color:var(--va-amber-mark); border-style:solid; }
${scope} .va-live-type, ${scope} .va-live-bytes { font:500 14px/1.3 var(--va-sans); }
${scope} .va-live-strip bdi { font:650 19px/1.45 var(--va-sans); overflow-wrap:anywhere; }
${scope} .va-live-strip li[data-type="S"] { min-inline-size:47px; }
${scope} .va-token-tally [data-type="W"] dt { color:var(--va-blue-ink); }
${scope} .va-token-tally [data-type="N"] dt { color:var(--va-green-ink); }
${scope} .va-token-tally [data-type="S"] dt { color:var(--va-violet-ink); }
${scope} .va-token-tally [data-type="P"] dt { color:var(--va-amber-ink); }
${scope} .va-live-sr { position: absolute; inline-size: 1px; block-size: 1px; clip-path: inset(50%); overflow: hidden; }
`;

function example(level, caption, prompt, passage, mode) {
  const notes = ['A letter or a group of letters.', 'A digit or a group of digits.', 'A separator between visible pieces.', 'Punctuation or another non-letter symbol.'];
  const claims = { passage }, types = {};
  const entities = tokenTypes.map((key, i) => {
    const type = `token-${key}`, note = `${type}-note`;
    claims[type] = classes[i].name; claims[note] = notes[i]; types[key] = type;
    return { id: type, label: type, description: note };
  });
  return specimen(id, level, { caption, prompt, claims, entities, passage: `${passage}\n${classes.map(({ name }, i) => `${name}: ${notes[i]}`).join(' ')}`,
    fields: { passage: 'passage', mode, types }, keep: { claims: ['passage'] } });
}
export const examples = [
  example('introductory', 'Where a reader sees word boundaries', 'In an English lesson, compare contractions, words and punctuation. Change an apostrophe or a space and watch where the pieces split.', 'Wait, don’t run!', 'words'),
  example('advanced', 'Character boundaries are not byte boundaries', 'In a text-encoding lab, compare the decomposed accent in café with the precomposed accent in café. Try a multi-character emoji sequence next.', 'cafe\u0301 / café · 👩🏽‍🎨', 'characters'),
];
