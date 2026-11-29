// Offline notebook host adapter. The mode selects a closed tokenizer; no
// host tool or learner text is evaluated as a pattern or other executable code.
export function computeExampleLive(input, { kind, mode = 'words' }) {
  if (kind !== 'live-input' || !['words', 'characters'].includes(mode)) throw new TypeError('Unsupported offline live computation.');
  const pattern = mode === 'words' ? /\p{L}[\p{L}\p{M}]*(?:['’]\p{L}[\p{L}\p{M}]*)*|\p{N}+(?:\.\p{N}+)?|\s+|[\s\S]/gu : /\P{M}\p{M}*|\p{M}+/gu;
  const whitespace = { ' ': '␠', '\n': '↵', '\t': '⇥', '\r': '␍' };
  return (input.slice(0, 160).match(pattern) ?? []).map(raw => {
    const [code, name] = /^\p{L}/u.test(raw) ? ['W', 'Word'] : /^\p{N}/u.test(raw) ? ['N', 'Number'] : /^\s/u.test(raw) ? ['S', 'Space'] : ['P', 'Symbol'];
    const display = [...raw].map(c => whitespace[c] ?? (code === 'S' || /[\p{Cc}\p{Cf}]/u.test(c) ? `U+${c.codePointAt(0).toString(16).toUpperCase()}` : c)).join('');
    return { code, name, display };
  });
}
