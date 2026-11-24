import { admitSource } from '../../media.mjs';
import { dispatchScene } from '../../generate.mjs';
import { fields, def, Diagnostic, hash, one, text, readJSON, requireAt } from './validate.mjs';
import { permission } from './brief.mjs';

const generated = new WeakMap();
export function prepareIllustration(input) {
  const r = readJSON(input);
  fields(r,['id','prompt'],[],'/illustration'); def(r.id,'id','/illustration/id'); text(r.prompt,'/illustration/prompt');
  return { purpose:'fictional-illustration', aspectRatio:'16:9', prompt:r.prompt, sceneId:`scene-${hash(r).slice(0,48)}` };
}
export async function acquireIllustration(input, imageHost, review) {
  const request = prepareIllustration(input), result = await dispatchScene(request,imageHost);
  if (result.status !== 'ingested') return result;
  const { artifact, ...details } = result;
  const { bytes, ...basis } = artifact;
  try {
    const r = readJSON(review);
    fields(r,['sha256','reviewer','alt'],[],'/illustration/review');
    text(r.reviewer,'/illustration/review/reviewer',80); text(r.alt,'/illustration/review/alt');
    requireAt(r.sha256 === artifact.sha256,'/illustration/review/sha256','Review must identify the exact returned bytes.');
    const admission = { ...details, review:'host-reviewed', basis, reviewer:r.reviewer, alt:r.alt };
    generated.set(admission,{ bytes, ...structuredClone(admission) });
    return admission;
  } catch {
    // Separate acquisition from approval. No raw raster projected until a host reviews it.
    const pending = { ...details, status:'review-required', basis };
    generated.set(pending,{ bytes, ...structuredClone(pending) });
    return pending;
  }
}
export function reviewIllustration(pending, inspect) {
  const src = generated.get(pending);
  requireAt(src?.status === 'review-required' && typeof inspect === 'function','/illustration/review','Provide the pending handle and a trusted inspection function.');
  const { bytes, ...details } = src;
  const r = readJSON(inspect(Uint8Array.from(bytes),structuredClone(details)));
  fields(r,['sha256','reviewer','alt'],[],'/illustration/review');
  text(r.reviewer,'/illustration/review/reviewer',80); text(r.alt,'/illustration/review/alt');
  requireAt(r.sha256 === details.basis.sha256,'/illustration/review/sha256','Review must identify the exact returned bytes.');
  const admission = { ...details, status:'ingested', review:'host-reviewed', reviewer:r.reviewer, alt:r.alt };
  generated.set(admission,{ bytes, ...structuredClone(admission) });
  return admission;
}
// Coordinates are in encoded raster orientation. Fail closed for orientation-bearing
// inputs rather than assuming a decoder's EXIF behavior matches an author's basis.
function supportedRaster({ bytes, mime }) {
  if (mime === 'image/png') {
    for (let i=8; i+12<=bytes.length; i+=12+bytes.readUInt32BE(i)) if (bytes.toString('ascii',i+4,i+8)==='eXIf') return false;
    return true;
  }
  let i=2;
  while (i+4 <= bytes.length) {
    if (bytes[i++] !== 255) return false;
    while (bytes[i] === 255) i++;
    const marker = bytes[i++];
    if (marker === 0xda) return true;
    if (i+2 > bytes.length) return false;
    const len = bytes.readUInt16BE(i);
    if (len<2 || i+len>bytes.length || marker===0xe1) return false; // APP1 (Exif/XMP)
    i += len;
  }
  return false;
}
export function readAssets(entries) {
  const map = new Map();
  requireAt(Array.isArray(entries) && entries.length <= 16,'/assets','Supply up to 16 host asset inputs.');
  entries.forEach((entry,i) => {
    const p = `/assets/${i}`;
    fields(entry,['id','kind','rights'],['manifest','bytes','admission'],p);
    const { id, kind } = entry;
    def(id,'id',`${p}/id`); requireAt(!map.has(id),`${p}/id`,'Duplicate asset identifier.'); one(kind,['photo','illustration'],`${p}/kind`);
    const rights = readJSON(entry.rights,`${p}/rights`);
    fields(rights,['display','adaptation','modelIngestion'],[],`${p}/rights`);
    for (const [key,v] of Object.entries(rights)) {
      const at = `${p}/rights/${key}`;
      fields(v,['status'],['evidence'],at); one(v.status,permission,`${at}/status`);
      requireAt(v.status !== 'allow' || Object.hasOwn(v,'evidence'),`${at}/evidence`,'An allow decision needs host evidence.');
      if (v.evidence !== undefined) text(v.evidence,`${at}/evidence`);
    }
    const asset = { id,kind,rights, status:'unavailable' };
    map.set(id,asset);
    requireAt(kind === 'photo' ? !Object.hasOwn(entry,'admission') : !Object.hasOwn(entry,'manifest') && !Object.hasOwn(entry,'bytes'),p,'Use a source manifest with bytes or a reviewed adapter handle, not both.');
    if (rights.display.status !== 'allow' && rights.modelIngestion.status !== 'allow') { asset.status = 'withheld'; return; }
    if (kind === 'photo') {
      if (!entry.manifest || !entry.bytes) return;
      const r = admitSource(readJSON(entry.manifest,`${p}/manifest`),entry.bytes);
      if (r.status !== 'admitted' || r.provenance.id !== id) { asset.status = 'rejected'; asset.issue = r.issue ?? 'The manifest identifies a different asset.'; return; }
      const { bytes, ...raster } = r.artifact;
      if (!supportedRaster(r.artifact)) { asset.status='rejected'; asset.issue='Orientation metadata is not supported by the raster coordinate contract.'; return; }
      Object.assign(asset,{ status:'admitted', basis:raster, provenance:r.provenance, bytes });
    } else {
      const r = generated.get(entry.admission);
      if (!r || r.status !== 'ingested' || r.provenance.sceneId === undefined) return;
      const { bytes, basis, ...provenance } = structuredClone(r);
      if (!supportedRaster({bytes:Buffer.from(bytes),mime:basis.mime})) { asset.status='rejected'; asset.issue='Orientation metadata is not supported.'; return; }
      Object.assign(asset,{ status:'admitted', basis, provenance, bytes:Buffer.from(bytes) });
    }
  });
  return map;
}
export function metadata({bytes, ...meta}) { return meta; }
const hold = (code,at,message,repair) => { throw new Diagnostic(code,at,message,repair,'withheld'); };
export function compileImage(v,at,bind,assets,usedMedia) {
  const a = assets.get(v.asset);
  if (!a) hold('asset-unavailable',`${at}/asset`,'The host has not supplied this asset.','Request host admission or use a different fitting representation.');
  for (const [right,field] of [['display','asset'], ...(v.pins || v.crop || v.turn ? [['adaptation',v.pins ? 'pins' : v.crop ? 'crop' : 'turn']] : [])]) {
    if (a.rights[right].status !== 'allow') hold(`rights-${a.rights[right].status}`,`${at}/${field}`,`Host ${right} permission is ${a.rights[right].status}.`,'Omit this operation or ask the host to review rights. Never assume permission.');
  }
  if (a.status !== 'admitted') hold('asset-unavailable',`${at}/asset`,a.issue ?? 'No admitted raster is available.','Check pinned identity, local bytes and review status.');
  for (const k of ['sha256','width','height']) if (a.basis[k] !== v.basis[k]) hold('asset-basis-mismatch',`${at}/basis/${k}`,'The declared coordinate basis does not match the admitted raster.','Re-author against the exact approved raster after reviewing its pixels.');
  requireAt(a.kind === 'photo' || !(v.pins || v.crop || v.turn),at,'Generated imagery is non-documentary and only supports plain display.');
  const {width:w,height:h} = a.basis;
  const [ox,oy] = v.crop?.origin ?? [0,0], [cw,ch] = v.crop?.size ?? [1,1];
  requireAt(cw >= .1 && ch >= .1 && ox+cw <= 1 && oy+ch <= 1,`${at}/crop`,'Crop must stay inside the original and keep at least 10% of each axis.',{code:'geometry-conflict'});
  const turn = v.turn ?? 0, W = w*cw, H = h*ch;
  const project = ([x,y]) => {
    const X = (x-ox)*w, Y = (y-oy)*h;
    return turn === 90 ? [H-Y,X] : turn === 180 ? [W-X,H-Y] : turn === 270 ? [Y,W-X] : [X,Y];
  };
  const size = turn%180 ? [H,W] : [W,H];
  const matrix = [[0,0],[1/w,0],[0,1/h]].map(project);
  const [[x,y],[x1,y1],[x2,y2]] = matrix;
  const m = [x1-x,y1-y,x2-x,y2-y,x,y].map((n,i) => i<4 ? Math.round(n) : n);
  const entities = [], pins = (v.pins ?? []).map((p,i) => {
    const loc = `${at}/pins/${i}`, entity = bind.entity(p.entity,`${loc}/entity`);
    requireAt(!entities.includes(entity.id),`${loc}/entity`,'Use one anchor per entity in each photo.');
    const xy = project(p.at);
    requireAt(xy[0] >= 0 && xy[1] >= 0 && xy[0] <= size[0] && xy[1] <= size[1],`${loc}/at`,'Pin is outside the displayed crop.',{code:'geometry-conflict'});
    entities.push(entity.id); return {entity, at:p.at, xy};
  });
  usedMedia.add(a.id);
  const presentation = [v.crop ? 'Cropped view' : '',v.turn ? `turned ${v.turn}° clockwise` : ''].filter(Boolean).join(', ');
  return {type:v.type,id:v.id,asset:a.id,kind:a.kind, basis:a.basis, caption:bind.claim(v.caption,`${at}/caption`), size, matrix:m, pins, presentation, entities, relationships:[], provenance:a.provenance};
}
