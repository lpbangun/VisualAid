import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const signature = Buffer.from([137,80,78,71,13,10,26,10]);
export function chunk(name, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length);
  out.write(name, 4);
  data.copy(out, 8);
  let crc = -1;
  for (let i = 4; i < out.length - 4; i++) {
    crc ^= out[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  out.writeUInt32BE((~crc) >>> 0, out.length - 4);
  return out;
}
export function raster(width, height, raw, {type = 6, depth = 8, interlace = 0, before = [], compressed = deflateSync(raw)} = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = depth; header[9] = type; header[12] = interlace;
  return Buffer.concat([signature, chunk('IHDR', header), ...before, chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export function fakePng(width = 1024, height = 1024, variant = 'pattern') {
  const stride = 1 + width * 4, raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * stride + 1 + x * 4, right = x >= width / 2;
    raw[i] = variant === 'blank' ? 100 : variant === 'near' ? 100 + right : right !== (variant === 'mirror') ? 220 : 20;
    raw[i + 1] = 100; raw[i + 2] = 120;
    raw[i + 3] = variant === 'transparent' ? 0 : 255;
  }
  return {mime:'image/png', bytes:raster(width, height, raw)};
}
export const subject = {description:'An observatory roof and its rotating dome.', parts:[{id:'dome', name:'Rotating dome'}, {id:'roof', name:'Roof'}]};
export const style = {name:'Pencil study', description:'Clean contours and plain background.'};
export const boundEntity = id => ({id, label:subject.parts.find(p => p.id === id)?.name ?? 'Example part', description:'A checked lesson description.'});
export const point = {type:'point', at:[.5, .5]};
export const box = {type:'box', x:.2, y:.2, width:.3, height:.4};
const ok = {pass:true, reason:'Matches the request.'};
export function judgeVerdict(request) {
  return structuredClone({subject:ok, suitable:ok, ...(request.lane === 'generated' ? {noText:ok, style:ok} : {}),
    parts:request.subject.parts.map(({id}) => ({id, visible:true, location:request.locate.includes(id) ? box : null}))});
}
export const fakeEvaluate = async request => JSON.stringify(judgeVerdict(request));
export const fakeGenerate = async () => fakePng();
export async function fakeSearch() {
  const width = 64, height = 48, img = fakePng(width, height);
  return {...img, sha256:sha256(img.bytes), size:{width, height, aspect:[4,3]},
    attribution:{title:'Observatory exterior', creator:'Fictional Example', licence:'CC-BY-4.0', sourceUrl:'https://example.test/photo',
      bytesUrl:'https://example.test/photo.png', licenceUrl:'https://creativecommons.org/licenses/by/4.0/',
      licenceEvidence:'Fictional metadata for tests only.', checkedOn:'2024-01-02'}};
}
export function fakeStorage() {
  const records = [], assets = [], events = [];
  return {records, assets, events, async recordVerdict(v) { records.push(v); events.push('record'); },
    async storeImage(a) { assets.push(a); events.push('store'); return 'asset-' + a.sha256.slice(0, 16); }};
}
