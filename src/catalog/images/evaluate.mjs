import { sourceLicence } from './licences.mjs';
import { isId, sha256 } from '../../spec.mjs';
import { copyJSON, requireThat } from '../../library/schema.mjs';
import {
  GENERATED_SIZE, buildGenerationRequest, isAttribution, isImageBytes, isImageSize,
  rasterEnvelope, sha256String, validateEvaluateRequest, validateEvaluateResponse,
  validateGenerateResponse, validateHouseStyle, validateSearchRequest, validateSearchResponse, validateSubjectBrief,
} from './contracts.mjs';
import { bindAnnotations, locateAnnotations, numberedTextKey, validateAnnotationIntents } from './annotations.mjs';
import { verifyAnnotations } from './verify-overlay.mjs';
import { inspectPng } from './png.mjs';
import { inspectJpeg, jpegFailureReason } from './jpeg.mjs';

/** @typedef {{status:'pass'|'fail'|'skipped'|'not-applicable',reason:string}} CheckResult */
/** @typedef {{lane:'generated'|'sourced',sha256:string|null,format:'png'|'jpeg'|null,width?:number,height?:number,pass:boolean,checks:Record<string,CheckResult>}} ImageVerdict */
/** @typedef {{recordVerdict:(verdict:ImageVerdict)=>Promise<void>,storeImage:(asset:object)=>Promise<string>}} ImageStorage */

const pass = reason => ({status:'pass', reason});
const fail = reason => ({status:'fail', reason});
const skip = reason => ({status:'skipped', reason});
const na = {status:'not-applicable', reason:'Not applicable to this image.'};
const resultOf = ({pass:ok, reason}) => ok ? pass(reason) : fail(reason);
const pending = (lane, hash, annotated) => ({lane, sha256:hash, format:null, pass:false, checks:{
  response:skip('No response was available.'), hash:skip('No bounded raster was available.'),
  decode:skip('No supported image response was available.'), size:skip('No decoded image and expected dimensions were available.'),
  nonUniform:skip('No decoded pixels were available.'), rights:lane === 'sourced' ? skip('No source metadata was available.') : {...na},
  judge:skip('Vision checks require a deterministically admitted image.'),
  noText:lane === 'generated' ? skip('No valid vision verdict was available.') : {...na},
  subject:skip('No valid vision verdict was available.'), style:lane === 'generated' ? skip('No valid vision verdict was available.') : {...na},
  suitable:skip('No valid vision verdict was available.'), locations:annotated ? skip('No valid vision verdict was available.') : {...na},
}});

function sourceAdmission(a) {
  if (/\b(?:unknown|unverified|unclear|ambiguous|unsourced|unidentified)\b/iu.test(`${a.title} ${a.creator}`)) return null;
  return sourceLicence(a.licence, a.licenceUrl);
}

function prepare({lane, subject, style, annotations, bindEntity}) {
  requireThat(lane === 'generated' || lane === 'sourced', 'Unknown image lane.');
  const brief = validateSubjectBrief(subject);
  requireThat(lane === 'generated' || style == null, 'Sourced photos do not use a house style.');
  const intents = validateAnnotationIntents(annotations ?? []);
  requireThat(intents.every(a => brief.parts.some(p => p.id === a.entity)), 'Every annotation must resolve to a named subject part.');
  return {lane, subject:brief, style:lane === 'generated' ? validateHouseStyle(style) : null, bound:bindAnnotations(intents, bindEntity)};
}

async function assess(candidate, {lane, subject, style, bound}, judge, {size: generatedSize = GENERATED_SIZE, verifyOverlay} = {}) {
  // Capture bytes even for a malformed response, so a rejection can be audited
  // against the returned image. Never attempt to hash unbounded/non-binary data.
  let envelope = {};
  try { envelope = rasterEnvelope(candidate); } catch { /* invalid reply */ }
  const bounded = isImageBytes(envelope.bytes) ? Uint8Array.from(envelope.bytes) : null;
  const hash = bounded && sha256(bounded), sourced = lane === 'sourced';
  const verdict = pending(lane, hash, bound.length > 0), c = verdict.checks;
  if (bounded) c.hash = sourced && (!sha256String(envelope.sha256) || envelope.sha256 !== hash) ?
    fail('The source hash does not match the fetched bytes.') : pass('SHA-256 recorded for the exact image bytes.');
  let response = null;
  try {
    const input = {...envelope, bytes:bounded};
    response = sourced ? validateSearchResponse(input) : validateGenerateResponse(input);
    c.response = pass('Adapter returned the expected data fields.');
  } catch {
    c.response = fail('Adapter failed or returned an invalid image response.');
  }
  let raster;
  if (bounded) {
    const mime = envelope.mime;
    try {
      if (mime === 'image/jpeg') {
        raster = inspectJpeg(bounded);
        verdict.format = 'jpeg';
        c.decode = pass('Decoded a complete JPEG raster.');
      } else if (mime === 'image/png') {
        raster = inspectPng(bounded);
        verdict.format = 'png';
        c.decode = pass('Decoded every row of a supported static PNG.');
      } else c.decode = fail('Expected PNG or JPEG image data.');
    } catch (error) {
      c.decode = fail(mime === 'image/jpeg' ? jpegFailureReason(error) : 'Image did not decode as a supported static PNG.');
    }
  }
  if (raster) {
    const {width, height, contrast} = raster;
    Object.assign(verdict, {width, height});
    const size = sourced ? response?.size : generatedSize;
    if (isImageSize(size)) c.size = size.width === width && size.height === height && width * size.aspect[1] === height * size.aspect[0] ?
      pass('The exact expected pixel dimensions and aspect ratio match.') : fail('The pixel dimensions or aspect ratio do not match the request.');
    c.nonUniform = contrast >= 4 ? pass('Decoded pixels exceed the minimum visible variation.') : fail('Decoded pixels are blank or near-uniform.');
  }
  let attribution;
  if (sourced) {
    if (!response) {
      let credit;
      try { credit = copyJSON(envelope.attribution); } catch { /* incomplete or invalid */ }
      if (!isAttribution(credit)) c.rights = fail('Complete attribution and licence evidence are required.');
    } else if (c.hash.status === 'pass' && c.decode.status === 'pass') {
      const licence = sourceAdmission(response.attribution);
      c.rights = licence ? pass('Licence and attribution meet the source admission rules.') : fail('Known identity, creator and allowlisted rights are required.');
      if (licence) attribution = {...response.attribution, licenceLabel:licence.label};
    }
  }
  if ([c.response, c.hash, c.decode, c.size, c.nonUniform, ...(sourced ? [c.rights] : [])].some(x => x.status !== 'pass')) return {verdict};

  const locate = bound.map(m => m.entity.id);
  const request = validateEvaluateRequest({bytes:bounded, mime:response.mime, lane, subject, style, locate});
  let v;
  try {
    // The adapter cannot mutate the requested checks, the byte snapshot or the
    // matching rules used to validate its reply.
    v = validateEvaluateResponse(await judge(structuredClone(request)), request);
    c.judge = pass('The judge returned a valid verdict.');
  } catch {
    c.judge = fail('The vision judge was unavailable or returned a malformed verdict.');
    return {verdict};
  }
  if (!sourced) {
    c.noText = resultOf(v.noText);
    c.style = resultOf(v.style);
  }
  const unseen = v.parts.filter(p => !p.visible).length;
  c.subject = unseen ? fail(`${unseen} requested part(s) were not visible.`) : resultOf(v.subject);
  c.suitable = resultOf(v.suitable);
  let {annotations} = locateAnnotations(bound, v.parts);
  if (locate.length) {
    const reason = `${annotations.length} of ${locate.length} requested annotations have usable locations.`;
    c.locations = annotations.length * 2 >= locate.length ? pass(reason) : fail(reason);
    if (verifyOverlay) {
      const checked = c.locations.status === 'pass' && c.subject.status === 'pass' && c.suitable.status === 'pass' &&
        (sourced || (c.noText.status === 'pass' && c.style.status === 'pass'));
      if (checked) {
        const verified = await verifyAnnotations(annotations, {bytes:bounded, mime:response.mime, subject, width:raster.width, height:raster.height}, verifyOverlay);
        annotations = verified.annotations;
        verdict.overlayRounds = verified.rounds;
        const message = `${annotations.length} of ${locate.length} requested marks passed visual overlay verification.`;
        c.overlay = annotations.length * 2 >= locate.length ? pass(message) : fail(message);
      } else c.overlay = skip('Overlay verification requires a passing image and usable locations.');
    }
  }
  const dropped = bound.filter(m => !annotations.some(a => a.entity.id === m.entity.id));
  verdict.pass = Object.values(c).every(x => x.status === 'pass' || x.status === 'not-applicable');
  if (!verdict.pass) return {verdict};
  return {verdict, image:{
    bytes:bounded, mime:response.mime, width:raster.width, height:raster.height, sha256:hash, lane,
    label:sourced ? 'Found for this passage' : 'Generated illustration', ...(sourced ? {attribution} : {}),
  }, annotations, key:numberedTextKey(annotations), dropped};
}

/** Evaluate one image without storage. Host acquisition wrappers below persist every verdict. */
export async function evaluateImage(candidate, opts) {
  const {verdict, annotations, key, dropped} = await assess(candidate, prepare(opts), opts.evaluate, opts);
  return verdict.pass ? {verdict, annotations, key, dropped} : {verdict};
}

const fallback = (reason, verdicts = []) => ({status:'fallback', reason, verdicts});
const canStore = host => typeof host?.recordVerdict === 'function' && typeof host.storeImage === 'function';
async function record(host, verdicts, verdict) {
  verdicts.push(verdict);
  try { await host.recordVerdict(structuredClone(verdict)); return true; } catch { return false; }
}
// A live passing result is an admission handle; copying its public metadata
// cannot mint one. Bytes and verdict metadata are detached from host adapters.
const admissions = new WeakMap();
export function readImageAdmission(handle) {
  const admission = admissions.get(handle);
  if (!admission) throw new TypeError('Expected a live passing image acquisition result.');
  return structuredClone(admission);
}

async function store(host, verdicts, {image, annotations, key, dropped}, prepared) {
  try {
    const assetId = await host.storeImage(structuredClone(image));
    requireThat(isId(assetId), 'Expected an opaque local asset ID.');
    const {bytes, ...basis} = image;
    const result = {status:'show', asset:{id:assetId, ...basis}, annotations, key, dropped, verdicts};
    const located = new Map(annotations.map(a => [a.entity.id, a.geometry]));
    const marks = prepared.bound.map(({ entity, type }) => ({ entity: entity.id, type, geometry: located.get(entity.id) ?? null }));
    admissions.set(result, structuredClone({ ...image, id: assetId, marks, subject: prepared.subject, verdict: verdicts.at(-1) }));
    return result;
  } catch { return fallback('Local image storage failed.', verdicts); }
}

/** Host-only API. On visual failure make at most one revised request; no
 * generator is picked or called implicitly by a missing capability. */
export async function acquireGeneratedImage(input, host) {
  if (typeof host?.generate !== 'function' || typeof host.evaluate !== 'function' || !canStore(host)) return fallback('Required generation, evaluation or storage capability is absent.');
  const options = rasterEnvelope(input);
  requireThat(Object.keys(options).every(k => ['subject','style','annotations','bindEntity'].includes(k)), 'Unexpected generation input fields.');
  const prepared = prepare({...options, lane:'generated'}), verdicts = [];
  let failed = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const request = buildGenerationRequest(prepared.subject, prepared.style, failed, host.generationSize);
    let candidate;
    try { candidate = await host.generate(request); } catch { /* generic failure, no provider error retained */ }
    const assessed = await assess(candidate, prepared, host.evaluate, {size:request.size, verifyOverlay:host.verifyOverlay});
    if (!await record(host, verdicts, assessed.verdict)) return fallback('Image verdict could not be recorded.', verdicts);
    if (assessed.verdict.pass) return store(host, verdicts, assessed, prepared);
    failed = Object.keys(assessed.verdict.checks).filter(k => assessed.verdict.checks[k].status === 'fail');
  }
  return fallback('Generated image failed evaluation twice.', verdicts);
}

/** The host search implementation fetches the selected photo bytes. A failed
 * candidate returns to the kind's fallback, not to a paid provider here. */
export async function acquireSourcedPhoto(input, host) {
  if (typeof host?.search !== 'function' || typeof host.evaluate !== 'function' || !canStore(host)) return fallback('Required search, evaluation or storage capability is absent.');
  const options = rasterEnvelope(input);
  requireThat(Object.keys(options).every(k => ['subject','query','annotations','bindEntity'].includes(k)), 'Unexpected search input fields.');
  const {subject, query, annotations, bindEntity} = options;
  const prepared = prepare({lane:'sourced', subject, annotations, bindEntity});
  const request = validateSearchRequest({query});
  let candidate;
  try { candidate = await host.search(request); } catch { return fallback('Image search failed.'); }
  if (candidate === null) return fallback('Image search found no candidate.');
  const verdicts = [], assessed = await assess(candidate, prepared, host.evaluate, {verifyOverlay:host.verifyOverlay});
  if (!await record(host, verdicts, assessed.verdict)) return fallback('Image verdict could not be recorded.', verdicts);
  return assessed.verdict.pass ? store(host, verdicts, assessed, prepared) : fallback('Sourced photo failed evaluation.', verdicts);
}