import { tokenize } from '../../kinds/probe/live-input.mjs';

// Offline notebook adapter. Neither the learner string nor the mode can supply executable code.
export function computeExampleLive(input, { kind, mode }) {
  if (kind !== 'live-input' || !['words', 'characters'].includes(mode)) throw new TypeError('Unsupported offline live computation.');
  return tokenize(input, mode);
}
