import { exact, isId, isText, sha256 } from './spec.mjs';

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function pngSize(b) {
  if (b.length < 45 || !b.subarray(0, 8).equals(PNG) || b.readUInt32BE(8) !== 13 || b.toString('ascii', 12, 16) !== 'IHDR') return;
  let data = false;
  for (let i = 8; i + 12 <= b.length;) {
    const length = b.readUInt32BE(i), next = i + length + 12, type = b.toString('ascii', i + 4, i + 8);
    if (next > b.length) return;
    if (type === 'IDAT' && length) data = true;
    if (type === 'IEND' && !length && data && next === b.length) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    i = next;
  }
}
function jpegSize(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return;
  // Some scans (including the pinned fixture) carry padding after the EOI marker.
  const end = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
  if (end < b.length - 18) return;
  let size;
  for (let i = 2; i + 4 < b.length;) {
    if (b[i++] !== 0xff) return;
    while (b[i] === 0xff) i++;
    if (i + 3 >= b.length) return;
    const marker = b[i++], length = b.readUInt16BE(i);
    if (length < 2 || i + length > b.length - 2) return;
    if ((marker === 0xc0 || marker === 0xc2) && length >= 8) size = [b.readUInt16BE(i + 5), b.readUInt16BE(i + 3)];
    if (marker === 0xda) return i + length < end ? size : undefined;
    i += length;
  }
}

/** Shared local-byte ingress. Envelope/size checks, not a full image decoder or content review. */
export function ingestRaster(input, mime) {
  if (!(input instanceof Uint8Array) || input.byteLength < 16 || input.byteLength > 8 * 1024 * 1024) throw new Error('Expected 16 bytes to 8 MiB of raster data.');
  const bytes = Buffer.from(input);
  const size = mime === 'image/png' ? pngSize(bytes) : mime === 'image/jpeg' ? jpegSize(bytes) : null;
  if (!size || size.some(n => n < 1 || n > 4096)) throw new Error('Expected a local PNG or JPEG with matching MIME and dimensions from 1 to 4096.');
  const [width, height] = size;
  return { bytes, mime, width, height, byteLength: bytes.length, sha256: sha256(bytes) };
}

const rights = new Map([
  ['PD-USGov-NASA', 'U.S. public domain (NASA government work)'],
  ['CC-BY-4.0', 'Creative Commons Attribution 4.0'],
  ['CC0-1.0', 'Creative Commons CC0 1.0'],
]);
const https = url => {
  if (!isText(url, 600)) return false;
  try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password && url.startsWith('https://') && !/\s/.test(url); }
  catch { return false; }
};

/** @typedef {{version:1, id:string, identity:string, identityEvidence:string, creator:string, sourceUrl:string, bytesUrl:string, attribution:string, mime:'image/jpeg'|'image/png', sha256:string, displayRights:{basis:'PD-USGov-NASA'|'CC-BY-4.0'|'CC0-1.0', evidenceUrl:string, evidence:string, checkedOn:string}, aiUse:'not-assessed'}} SourceManifest */

/** Manifest supplied by a trusted host after checking the source, never taken from a lesson spec. */
export function admitSource(manifest, bytes) {
  const fail = issue => ({ status: 'rejected', issue });
  if (!exact(manifest, ['version', 'id', 'identity', 'identityEvidence', 'creator', 'sourceUrl', 'bytesUrl', 'attribution', 'mime', 'sha256', 'displayRights', 'aiUse']) || manifest.version !== 1 || !isId(manifest.id)) return fail('A complete v1 manifest with a local id is required.');
  if (!isText(manifest.identity) || !isText(manifest.identityEvidence, 600) || !isText(manifest.creator) || !isText(manifest.attribution, 300) || !https(manifest.sourceUrl) || !https(manifest.bytesUrl) ||
      /\b(?:unknown|unverified|unclear|ambiguous|unsourced|unidentified)\b/i.test(`${manifest.identity} ${manifest.creator}`)) return fail('Known identity, creator, source links, and identity evidence are required.');
  const display = manifest.displayRights;
  if (!exact(display, ['basis', 'evidenceUrl', 'evidence', 'checkedOn']) || !rights.has(display.basis) || !https(display.evidenceUrl) || !isText(display.evidence, 700) || typeof display.checkedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(display.checkedOn) || manifest.aiUse !== 'not-assessed') return fail('Explicit, checked display rights are required. AI-use rights are not assessed by this component.');
  if (typeof manifest.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(manifest.sha256)) return fail('Expected a pinned SHA-256 for the supplied bytes.');
  let artifact;
  try { artifact = ingestRaster(bytes, manifest.mime); }
  catch (error) { return fail(error.message); }
  if (artifact.sha256 !== manifest.sha256) return fail('Local bytes do not match the pinned source hash.');
  return { status: 'admitted', provenance: { ...manifest, displayRights: { ...display, label: rights.get(display.basis) } }, artifact };
}
