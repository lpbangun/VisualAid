import { exampleCandidate } from '../../../src/catalog/lib/image/examples.mjs';

export function exampleAdapters({ imageFixture }, { failSearch = false, failGenerations = 0, replacement = 'lever', missing = [] } = {}) {
  const { image, regions } = imageFixture;
  const requests = [], verdicts = [], stored = [];
  let generations = 0;
  return {
    requests, verdicts, stored,
    async search(query) {
      requests.push(['search', query]);
      return exampleCandidate(image, 'sourced');
    },
    async generate(prompt) {
      generations++;
      requests.push(['generate', prompt]);
      return exampleCandidate(['scope', 'lever'].includes(image) ? image : replacement, 'generated');
    },
    async evaluate(request) {
      requests.push(['evaluate', { lane: request.lane, subject: request.subject, locate: request.locate }]);
      const ok = { pass: true, reason: 'Matches this original offline fixture.' };
      const failed = request.lane === 'sourced' ? failSearch : generations <= failGenerations;
      const subject = failed ? { pass: false, reason: 'Rejected by the fake fixture judge.' } : ok;
      return JSON.stringify({ subject, suitable: ok,
        ...(request.lane === 'generated' && { noText: ok, style: ok }),
        parts: request.subject.parts.map(({ id }) => ({ id, visible: true,
          location: request.locate.includes(id) && !missing.includes(id) ? regions[id] : null })) });
    },
    async recordVerdict(verdict) { verdicts.push(verdict); },
    async storeImage(image, { asset }) { stored.push(image); return asset; },
  };
}