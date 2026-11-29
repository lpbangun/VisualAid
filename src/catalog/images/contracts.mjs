import { exact, integer, isId, isText } from '../../spec.mjs';
import { copyJSON, requireThat } from '../../library/schema.mjs';

/** @typedef {[number, number]} Point Fractions from the top left of the image. */
/** @typedef {{type:'point', at:Point} | {type:'box', x:number, y:number, width:number, height:number}} Location */
/** @typedef {{width:number, height:number, aspect:[number,number]}} ImageSize Pixel dimensions and an exact aspect ratio pair. */
/** @typedef {{description:string, parts:{id:string, name:string}[]}} SubjectBrief Host-cleared visual description and named parts, never a learner or lesson record. */
/** @typedef {{name:string, description:string}} HouseStyle Host-selected style, never from a proposal. */
/** @typedef {{bytes:Uint8Array, mime:'image/png'|'image/jpeg'}} RasterReply */
/** @typedef {{query:string}} SearchRequest */
/** @typedef {{title:string, creator:string, licence:string, sourceUrl:string, bytesUrl:string, licenceUrl:string, licenceEvidence:string, checkedOn:string}} Attribution */
/** @typedef {RasterReply & {sha256:string, size:ImageSize, attribution:Attribution}} SourcedImage */
/** @typedef {null | SourcedImage} SearchResponse Null means no eligible result. The host adapter fetches the bytes before returning. */
/** @typedef {(request:SearchRequest)=>Promise<SearchResponse>} SearchAdapter */
/** @typedef {{prompt:string, size:ImageSize, styleName:string}} GenerateRequest */
/** @typedef {RasterReply} GenerateResponse */
/** @typedef {(request:GenerateRequest)=>Promise<GenerateResponse>} GenerateAdapter */
/** @typedef {RasterReply & {lane:'generated'|'sourced', subject:SubjectBrief, style:HouseStyle|null, locate:string[]}} EvaluateRequest */
/** @typedef {{pass:boolean, reason:string}} JudgeCheck */
/** @typedef {{subject:JudgeCheck, suitable:JudgeCheck, parts:{id:string, visible:boolean, location:Location|null}[]}} SourcedJudgeVerdict */
/** @typedef {SourcedJudgeVerdict & {noText:JudgeCheck, style:JudgeCheck}} GeneratedJudgeVerdict */
/** @typedef {(request:EvaluateRequest)=>Promise<string>} EvaluateAdapter Returns JSON text encoding exactly the verdict for that lane. */

export const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
export const MAX_DIMENSION = 4096;
export const LANDSCAPE_SIZE = Object.freeze({ width: 1536, height: 1024, aspect: Object.freeze([3, 2]) });
export const MAX_ANNOTATIONS = 12;
const MAX_PARTS = 64;
export const GENERATED_SIZE = Object.freeze({ width: 1024, height: 1024, aspect: Object.freeze([1, 1]) });
export const sha256String = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
export const plainText = (x, max) => isText(x, max) && !/[\u0080-\u009f\u2028\u2029]/u.test(x);
const fraction = n => Number.isFinite(n) && n >= 0 && n <= 1;
export const isPoint = p => Array.isArray(p) && p.length === 2 && fraction(p[0]) && fraction(p[1]);
export const isBox = b => exact(b, ['type', 'x', 'y', 'width', 'height']) && b.type === 'box' &&
  [b.x, b.y, b.width, b.height].every(fraction) && b.width > 0 && b.height > 0 && b.x + b.width <= 1 && b.y + b.height <= 1;
const turn = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
const within = (n,a,b) => n >= Math.min(a,b) && n <= Math.max(a,b);
const on = (a,b,p) => turn(a,b,p) === 0 && within(p[0],a[0],b[0]) && within(p[1],a[1],b[1]);
function simplePolygon(p) {
  if (!exact(p,['type','points']) || p.type !== 'polygon' || !Array.isArray(p.points) || p.points.length < 3 ||
      p.points.length > 32 || !p.points.every(isPoint) || new Set(p.points.map(x=>x.join(','))).size !== p.points.length) return false;
  const n = p.points.length, at = i => p.points[i%n];
  let area = 0;
  for (let i=0;i<n;i++) {
    const a=at(i), b=at(i+1);
    if (turn(a,b,at(i+2))===0) return false;
    area += a[0]*b[1]-a[1]*b[0];
    for (let j=i+2;j<n;j++) {
      if (!i && j===n-1) continue;
      const c=at(j),d=at(j+1);
      if (on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||(turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0)) return false;
    }
  }
  return Math.abs(area)>1e-10;
}
export { simplePolygon as isPolygon };
export const isLocation = p => (exact(p, ['type', 'at']) && p.type === 'point' && isPoint(p.at)) || isBox(p) || simplePolygon(p);
export const isImageSize = s => exact(s, ['width', 'height', 'aspect']) &&
  [s.width, s.height].every(n => integer(n, 1, MAX_DIMENSION)) && Array.isArray(s.aspect) && s.aspect.length === 2 &&
  [s.aspect[0], s.aspect[1]].every(n => integer(n, 1, MAX_DIMENSION)) && s.width * s.aspect[1] === s.height * s.aspect[0];
const isStyle = s => exact(s, ['name', 'description']) && plainText(s.name, 80) && plainText(s.description, 800);
const isSubject = s => exact(s, ['description', 'parts']) && plainText(s.description, 1000) &&
  Array.isArray(s.parts) && s.parts.length <= MAX_PARTS && s.parts.every(p => exact(p, ['id', 'name']) && isId(p.id) && plainText(p.name, 120)) &&
  new Set(s.parts.map(p => p.id)).size === s.parts.length;
const isHttps = s => {
  if (!plainText(s, 600) || !s.startsWith('https://') || /[\s\\]/u.test(s)) return false;
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
};
export const isAttribution = a => exact(a, ['title', 'creator', 'licence', 'sourceUrl', 'bytesUrl', 'licenceUrl', 'licenceEvidence', 'checkedOn']) &&
  plainText(a.title, 200) && plainText(a.creator, 200) && plainText(a.licence, 48) &&
  [a.sourceUrl, a.bytesUrl, a.licenceUrl].every(isHttps) && plainText(a.licenceEvidence, 600) &&
  typeof a.checkedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.checkedOn) &&
  Number.isFinite(Date.parse(a.checkedOn)) && new Date(a.checkedOn).toISOString().slice(0, 10) === a.checkedOn;
export const isImageBytes = b => b instanceof Uint8Array && b.byteLength > 0 && b.byteLength <= MAX_IMAGE_BYTES;
export const isImageMime = m => m === 'image/png' || m === 'image/jpeg';
const isCheck = c => exact(c, ['pass', 'reason']) && typeof c.pass === 'boolean' && plainText(c.reason, 240);

function validated(value, test, label) {
  const data = copyJSON(value);
  requireThat(test(data), `Invalid ${label}.`);
  return data;
}
export const validateSubjectBrief = x => validated(x, isSubject, 'cleared subject brief');
export const validateHouseStyle = x => validated(x, isStyle, 'house style');
export const validateSearchRequest = x => validated(x, a => exact(a, ['query']) && plainText(a.query, 300), 'image.search request');
export const validateGenerateRequest = x => validated(x, a => exact(a, ['prompt', 'size', 'styleName']) &&
  // The library's builder inserts newlines; the constituent data fields do not allow them.
  typeof a.prompt === 'string' && a.prompt.length <= 4096 && a.prompt.split('\n').every(line => plainText(line, 4000)) &&
  plainText(a.styleName, 80) && isImageSize(a.size) && [GENERATED_SIZE, LANDSCAPE_SIZE].some(s => s.width === a.size.width && s.height === a.size.height),
'image.generate request');

// Do not walk binary data as JSON. Inspect the envelope as own data properties only,
// and return detached bytes so a provider cannot alter the admitted hash during a call.
export function rasterEnvelope(value) {
  requireThat(value && [Object.prototype, null].includes(Object.getPrototypeOf(value)), 'Expected a raster record.');
  return Object.fromEntries(Reflect.ownKeys(value).map(key => {
    const d = Object.getOwnPropertyDescriptor(value, key);
    requireThat(typeof key === 'string' && d.enumerable && Object.hasOwn(d, 'value'), 'Expected raster data properties.');
    return [key, d.value];
  }));
}
function splitRaster(value) {
  const {bytes, mime, ...data} = rasterEnvelope(value);
  requireThat(isImageBytes(bytes) && isImageMime(mime), 'Expected bounded PNG or JPEG bytes.');
  return { raster:{bytes:Uint8Array.from(bytes), mime}, data };
}
export function validateSearchResponse(value) {
  if (value === null) return null;
  const {raster, data} = splitRaster(value);
  return {...raster, ...validated(data, a => exact(a, ['sha256', 'size', 'attribution']) && sha256String(a.sha256) &&
    isImageSize(a.size) && isAttribution(a.attribution), 'image.search response')};
}
export function validateGenerateResponse(value) {
  const {raster, data} = splitRaster(value);
  requireThat(exact(data, []), 'Invalid image.generate response.');
  return raster;
}
export function validateEvaluateRequest(value) {
  const {raster, data} = splitRaster(value);
  return {...raster, ...validated(data, a => exact(a, ['lane', 'subject', 'style', 'locate']) && isSubject(a.subject) &&
    (a.lane === 'generated' ? isStyle(a.style) : a.lane === 'sourced' && a.style === null) &&
    Array.isArray(a.locate) && a.locate.length <= MAX_ANNOTATIONS && new Set(a.locate).size === a.locate.length &&
    a.locate.every(id => a.subject.parts.some(p => p.id === id)), 'image.evaluate request')};
}

// JSON.parse accepts duplicate keys (including escaped aliases). Reject ambiguity before
// schema validation. JSON.parse has already enforced the grammar, so only track objects.
function rejectDuplicateKeys(json) {
  const objects = [];
  for (const [token, key] of json.matchAll(/("(?:[^"\\]|\\[\s\S])*")\s*:|"(?:[^"\\]|\\[\s\S])*"|[{}]/g)) {
    if (key) {
      const k = JSON.parse(key), current = objects.at(-1);
      requireThat(!current.has(k), 'Duplicate judge key.');
      current.add(k);
    } else if (token === '{') objects.push(new Set());
    else if (token === '}') objects.pop();
  }
}
export function validateEvaluateResponse(json, request) {
  requireThat(typeof json === 'string' && json.length <= 32768, 'Expected bounded verdict JSON text.');
  const v = JSON.parse(json);
  rejectDuplicateKeys(json);
  const {lane, subject, locate} = request;
  const generated = lane === 'generated';
  return validated(v, a => (generated || lane === 'sourced') && exact(a, generated ? ['subject', 'suitable', 'parts', 'noText', 'style'] : ['subject', 'suitable', 'parts']) &&
    isCheck(a.subject) && isCheck(a.suitable) && (!generated || (isCheck(a.noText) && isCheck(a.style))) &&
    Array.isArray(a.parts) && a.parts.length === subject.parts.length && new Set(a.parts.map(p => p?.id)).size === a.parts.length &&
    a.parts.every(p => exact(p, ['id', 'visible', 'location']) && subject.parts.some(s => s.id === p.id) && typeof p.visible === 'boolean' &&
      (p.location === null || (p.visible && locate.includes(p.id) && isLocation(p.location)))), 'image.evaluate verdict');
}

const RETRY = Object.freeze({
  response: 'Return only the requested raster and MIME type.',
  hash: 'Return an intact image.',
  decode: 'Return a supported static PNG with intact pixels.',
  size: 'Use the exact requested pixel dimensions and aspect ratio.',
  nonUniform: 'Render a distinct subject with visible contrast and detail.',
  judge: 'Make the subject and its parts unambiguous and easy to assess.',
  noText: 'Remove all text, numbers, labels, logos, and watermarks.',
  subject: 'Make the requested subject and every named part clearly visible.',
  style: 'Follow the named house style and its description.',
  suitable: 'Keep the depiction suitable for learners.',
  locations: 'Separate the requested parts so their positions and regions can be identified.',
});

/** Only host-cleared input and library-owned retry messages cross into the prompt. */
export function buildGenerationRequest(brief, houseStyle, failedChecks = [], size = GENERATED_SIZE) {
  const subject = validateSubjectBrief(brief), style = validateHouseStyle(houseStyle);
  const checks = copyJSON(failedChecks);
  requireThat(Array.isArray(checks) && checks.length <= Object.keys(RETRY).length &&
    checks.every(k => typeof k === 'string' && Object.hasOwn(RETRY, k)), 'Unknown retry check.');
  const parts = subject.parts.map(p => p.name).join('; ');
  requireThat(parts.length <= 1400, 'Named parts exceed the generation prompt budget.');
  const lines = [
    `Subject: ${subject.description}`,
    ...(parts ? [`Make these parts visible: ${parts}.`] : []),
    `House style (${style.name}): ${style.description}`,
    ...[...new Set(checks)].map(k => `Revision: ${RETRY[k]}`),
    `Return a ${size.width} × ${size.height} pixel static PNG, aspect ratio ${size.aspect.join(':')}.`,
    'Draw no text, numbers, or labels anywhere in the image. No letters, lettering, logos, or watermarks.',
  ];
  return validateGenerateRequest({ prompt:lines.join('\n'), size, styleName:style.name });
}
