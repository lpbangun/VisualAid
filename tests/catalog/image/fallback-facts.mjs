import assert from 'node:assert/strict';
import { imagePresentation } from '../../../src/catalog/lib/image/media.mjs';

export function assertEquivalentFacts(primary, fallback, message) {
  const facts = result => {
    const presentation = result.kind === 'words' ? [] : imagePresentation(result.kind, result.spec);
    if (!presentation.length) return result.alt;
    assert.deepEqual(result.alt.slice(-presentation.length), presentation, message);
    return result.alt.slice(0, -presentation.length);
  };
  assert.deepEqual(facts(fallback), facts(primary), message);
}
