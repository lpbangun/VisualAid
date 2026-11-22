import { ingestRaster } from './media.mjs';
import { exact, isId, isText, validateSpec } from './spec.mjs';

/** @typedef {{id:string, route:'simulated'|'provider', request:(request:SceneRequest)=>Promise<ImageReply>}} ImageAdapter */
/** @typedef {{sceneId:string, purpose:'fictional-illustration', prompt:string, aspectRatio:'16:9'}} SceneRequest */
/** @typedef {{bytes:Uint8Array, mime:'image/png'|'image/jpeg', provenance:{requestId:string, model:string}, usage?:{imageCount:number}}} ImageReply */
/** @typedef {{route:'disabled'|'simulated'|'provider', capability:{status:'verified'|'unverified'|'unavailable', adapterId:string}, authorization?:{route:'simulated'|'provider', adapterId:string, sceneId:string}, adapter?:ImageAdapter}} ImageHost */

const scenes = new Map([['hill-observatory', Object.freeze({
  sceneId: 'hill-observatory', purpose: 'fictional-illustration', aspectRatio: '16:9',
  prompt: 'Illustrate a fictional small hilltop observatory at dusk, with a winding light path broad in the foreground and narrowing as it approaches the observatory. Silhouetted foreground grasses, distant layered hills. No labels, writing, numbers, or photorealistic evidence.',
})]]);

/** A scene request is constructed by code only for a supported teaching objective. */
export function prepareScene(input) {
  const result = validateSpec(input);
  if (result.validation !== 'valid' || result.route !== 'generated') return { status: 'not-eligible' };
  const request = scenes.get(result.spec.sceneId);
  return request ? { status: 'ready', request } : { status: 'unsupported-scene' };
}

/** The simulated and provider routes consume the same bytes and provenance contract. */
export function ingestScene(reply) {
  if (!reply || !exact(reply.provenance, ['requestId', 'model']) || !isText(reply.provenance.requestId) || !isText(reply.provenance.model)) throw new Error('Missing image response provenance.');
  if (reply.usage !== undefined && (!exact(reply.usage, ['imageCount']) || !Number.isSafeInteger(reply.usage.imageCount) || reply.usage.imageCount < 1)) throw new Error('Invalid reported usage.');
  return { artifact: ingestRaster(reply.bytes, reply.mime), response: { ...reply.provenance }, usage: reply.usage ? { ...reply.usage } : null, review: 'unreviewed' };
}

/** No provider discovery, retries or fallback. Only a trusted host may supply these controls. */
export async function generateScene(input, host) {
  const scene = prepareScene(input);
  if (scene.status !== 'ready') return { status: scene.status, called: false, review: 'not-applicable' };
  return dispatchScene(scene.request, host);
}

// Shared gate for requests already constructed and validated by trusted library code.
export async function dispatchScene(request, host) {
  const stop = (status, fields = {}) => ({ status, called: false, review: 'not-applicable', ...fields });
  const { sceneId } = request;
  const route = host?.route ?? 'disabled';
  if (!['simulated', 'provider'].includes(route)) return stop('disabled', { route: 'disabled', sceneId, capability: 'not-checked' });
  const capability = host.capability?.status;
  const adapter = host.adapter;
  if (capability === 'unavailable' || !adapter) return stop('unavailable', { route, sceneId, capability: 'unavailable' });
  if (capability !== 'verified' || !isId(adapter.id) || host.capability.adapterId !== adapter.id || adapter.route !== route || typeof adapter.request !== 'function') return stop('unverified', { route, sceneId, capability: 'unverified' });
  const details = { route, sceneId, capability: 'verified' };
  const authorization = host.authorization;
  if (authorization?.route !== route || authorization?.adapterId !== adapter.id || authorization?.sceneId !== sceneId) return stop('consent-missing', details);
  const provenance = { ...details, adapterId: adapter.id, simulation: route === 'simulated', authorization: 'granted' };
  try {
    const reply = await adapter.request(request);
    return { status: 'ingested', called: true, provenance, ...ingestScene(reply) };
  } catch {
    // Provider errors can carry private data. Keep this portable receipt deliberately generic.
    return { status: 'failed', called: true, provenance, review: 'not-applicable', issue: 'Adapter failed or returned inadmissible bytes, provenance, or usage.' };
  }
}
