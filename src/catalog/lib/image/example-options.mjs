import { acquireGeneratedImage, acquireSourcedPhoto } from '../../images/evaluate.mjs';
import { exampleCandidate } from './examples.mjs';

// Offline evaluator exercises, not real search or vision judgments. The second
// lane for sourced examples is used solely for first-edge conformance.
export async function exampleAssets(example, { includeFallback = false } = {}) {
  const assets = [...(example.assets ?? [])];
  if (!example.imageFixture) return assets;
  const { image, request, regions } = example.imageFixture;
  const { asset, annotations = [] } = example.proposal.fields;
  const bindEntity = id => {
    const entity = example.brief.entities.find(part => part.id === id);
    const text = key => example.brief.claims.find(claim => claim.id === key).text;
    return { id, label: text(entity.label), description: text(entity.description) };
  };
  const adapter = {
    search: async () => exampleCandidate(image, 'sourced'),
    generate: async () => exampleCandidate(['scope', 'lever'].includes(image) ? image : 'lever', 'generated'),
    evaluate: async ({ lane, subject, locate }) => {
      const pass = { pass: true, reason: 'Simulated offline fixture verdict.' };
      return JSON.stringify({ subject: pass, suitable: pass, ...(lane === 'generated' && { noText: pass, style: pass }),
        parts: subject.parts.map(({ id }) => ({ id, visible: true, location: locate.includes(id) ? regions[id] : null })) });
    },
    recordVerdict: async () => {},
    storeImage: async () => asset,
  };
  const sourced = example.proposal.kind === 'sourced-photo';
  const common = { subject: request.subject, annotations, bindEntity };
  const result = sourced ? await acquireSourcedPhoto({ ...common, query: request.query }, adapter) :
    await acquireGeneratedImage({ ...common, style: request.style }, adapter);
  if (result.status !== 'show') throw new Error(`Invalid offline image fixture: ${result.reason}`);
  assets.push({ evaluated: result });
  if (sourced && includeFallback) {
    const next = await acquireGeneratedImage({ ...common, style: request.style }, adapter);
    if (next.status !== 'show') throw new Error(`Invalid offline fallback fixture: ${next.reason}`);
    assets.push({ evaluated: next });
  }
  return assets;
}
