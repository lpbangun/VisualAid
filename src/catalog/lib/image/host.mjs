import { readJSON } from '../../../explainer/v2/validate.mjs';
import { acquireGeneratedImage, acquireSourcedPhoto } from '../../images/evaluate.mjs';
import { imageLane } from '../../images/admission.mjs';
import { createCatalogHost, render } from '../../index.mjs';

const attempts = new WeakMap();
export const acquisitionDiagnostics = result => attempts.get(result) ?? result.diagnostics;
export const renderImage = render;

// Legacy convenience name. Both paths use exactly the same registry and renderer.
export function createImageCatalogHost(brief, options) {
  const host = createCatalogHost(brief, options);
  return Object.freeze({ discover: host.discover, compile: host.compileImage, render, acquisitionDiagnostics });
}

/** Host-cleared adapter inputs never become proposal fields. Validate the
 * complete bound proposal before making any adapter calls. */
export async function acquireForProposal(raw, request = {}, adapters = {}, { compile, bind, select, capabilities, allowVisuals }) {
  const original = compile(raw);
  const lane = imageLane(original.requestedKind);
  if (!lane || !allowVisuals || (original.ok && original.media.length) ||
      (!original.ok && original.diagnostics.at(-1)?.code !== 'asset-unavailable')) return original;

  const proposal = readJSON(raw), primary = bind(proposal), admissions = [], diagnostics = [];
  const finish = () => {
    const result = select(proposal, admissions);
    attempts.set(result, Object.freeze([...diagnostics, ...result.diagnostics]));
    return result;
  };
  const failed = (code, message, path = '/kind') => Object.freeze({ code, path, severity: 'warning', message,
    repair: 'Use the source-bound fallback or check the host-cleared adapter input.' });
  const sharedReady = capabilities.has('image.display') && capabilities.has('image.evaluate');
  if (!sharedReady || !request.subject) return finish();
  const byId = new Map(primary.parts.map(part => [part.id, part]));
  if (!Array.isArray(request.subject.parts) || request.subject.parts.length !== byId.size ||
      new Set(request.subject.parts.map(part => part?.id)).size !== byId.size || !request.subject.parts.every(part => byId.has(part?.id))) {
    return Object.freeze({ ok: false, version: original.version, audience: 'host-only', requestedKind: original.requestedKind,
      kind: null, spec: null, alt: null, diagnostics: Object.freeze([{ ...failed('subject-parts-mismatch', 'The host request must name exactly the selected source parts.', '/fields/parts'), severity: 'error' }]) });
  }
  const storage = Object.fromEntries(['search', 'generate', 'evaluate', 'verifyOverlay', 'recordVerdict'].filter(key => typeof adapters[key] === 'function')
    .map(key => [key, adapters[key].bind(adapters)]));
  if (adapters.generationSize) storage.generationSize = adapters.generationSize;
  if (typeof adapters.storeImage === 'function') storage.storeImage = async image => {
    const id = await adapters.storeImage(image, { asset: proposal.fields.asset });
    if (id !== proposal.fields.asset) throw new Error('Storage must return the task’s local asset ID.');
    return id;
  };
  for (const next of lane === 'sourced' ? ['sourced', 'generated'] : ['generated']) {
    const sourced = next === 'sourced';
    if (!capabilities.has(sourced ? 'image.search' : 'image.generate') || !(sourced ? request.query : request.style)) continue;
    const shared = { subject: request.subject, annotations: lane === next ? (proposal.fields.annotations ?? []) : [], bindEntity: id => byId.get(id) };
    const result = sourced ? await acquireSourcedPhoto({ ...shared, query: request.query }, storage) :
      await acquireGeneratedImage({ ...shared, style: request.style }, storage);
    if (result.status === 'show') { admissions.push({ evaluated: result }); break; }
    diagnostics.push(failed('image-acquisition-failed', result.reason));
  }
  return finish();
}
