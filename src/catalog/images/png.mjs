import { inflateSync } from 'node:zlib';
import { MAX_DIMENSION, isImageBytes } from './contracts.mjs';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CHANNELS = { 0:1, 2:3, 3:1, 4:2, 6:4 };
const DEPTHS = { 0:[1, 2, 4, 8], 2:[8], 3:[1, 2, 4, 8], 4:[8], 6:[8] };
const CRC = Uint32Array.from({length:256}, (_, i) => {
  for (let j = 0; j < 8; j++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});
const invalid = () => { throw new Error('Invalid or unsupported static PNG.'); };
function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Decode every row of a bounded, static, noninterlaced 1–8 bit PNG. Return
 * dimensions and max spatial channel standard deviation on white paper.
 * No format, entropy, sampling or header-only proxy stands in for pixels. */
export function inspectPng(bytes) {
  if (!isImageBytes(bytes)) invalid();
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!b.subarray(0, 8).equals(SIGNATURE)) invalid();
  let width, height, depth, type, palette, transparency, idatClosed = false, end = false, chunks = 0;
  const idat = [];
  for (let i = 8; i < b.length;) {
    if (++chunks > 4096 || i + 12 > b.length) invalid();
    const length = b.readUInt32BE(i), nameAt = i + 4, dataAt = i + 8, crcAt = dataAt + length;
    if (crcAt + 4 > b.length) invalid();
    const name = b.toString('latin1', nameAt, dataAt);
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(name) || (chunks === 1 && name !== 'IHDR')) invalid();
    let crc = 0xffffffff;
    for (let j = nameAt; j < crcAt; j++) crc = CRC[(crc ^ b[j]) & 255] ^ (crc >>> 8);
    if ((crc ^ 0xffffffff) >>> 0 !== b.readUInt32BE(crcAt)) invalid();
    const data = b.subarray(dataAt, crcAt);
    i = crcAt + 4;
    if (idat.length && name !== 'IDAT') idatClosed = true;
    switch (name) {
      case 'IHDR':
        if (chunks !== 1 || length !== 13) invalid();
        width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9];
        if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION ||
            !DEPTHS[type]?.includes(depth) || data[10] || data[11] || data[12]) invalid();
        break;
      case 'PLTE':
        if (idatClosed || palette || transparency || type === 0 || type === 4 || length % 3 ||
            length < 3 || length > 768 || (type === 3 && length / 3 > (1 << depth))) invalid();
        palette = data;
        break;
      case 'tRNS':
        if (idatClosed || transparency || !(
          (type === 0 && length === 2 && data.readUInt16BE(0) < (1 << depth)) ||
          (type === 2 && length === 6 && !data[0] && !data[2] && !data[4]) ||
          (type === 3 && palette && length > 0 && length <= palette.length / 3)
        )) invalid();
        transparency = data;
        break;
      case 'IDAT':
        if (idatClosed || (type === 3 && !palette)) invalid();
        idat.push(data);
        break;
      case 'IEND':
        if (length || !idat.length || i !== b.length) invalid();
        end = true;
        break;
      // Animated and orientation-dependent pixels have no single coordinate basis.
      case 'acTL': case 'fcTL': case 'fdAT': case 'eXIf': invalid(); break;
      default:
        if (name[0] === name[0].toUpperCase()) invalid(); // unknown critical chunk
    }
  }
  if (!end) invalid();
  const pixelBits = CHANNELS[type] * depth, stride = Math.ceil(width * pixelBits / 8), step = Math.ceil(pixelBits / 8);
  const expected = (stride + 1) * height, compressed = Buffer.concat(idat);
  const {buffer: data, engine} = inflateSync(compressed, {maxOutputLength:expected, info:true});
  if (data.length !== expected || engine.bytesWritten !== compressed.length) invalid();

  let prev = Buffer.alloc(stride), row = Buffer.alloc(stride), offset = 0;
  let sr = 0, sg = 0, sb = 0, qr = 0, qg = 0, qb = 0;
  const sampleMask = (1 << depth) - 1;
  const transparentGray = type === 0 && transparency ? transparency.readUInt16BE(0) : -1;
  for (let y = 0; y < height; y++) {
    const filter = data[offset++];
    if (filter > 4) invalid();
    for (let x = 0; x < stride; x++) {
      const a = x >= step ? row[x - step] : 0, b = prev[x], c = x >= step ? prev[x - step] : 0;
      row[x] = data[offset++] + (filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >>> 1 : paeth(a, b, c));
    }
    for (let x = 0; x < width; x++) {
      const i = x * step;
      let r, g, b, a = 255;
      if (type === 3 || type === 0) {
        const bit = x * depth, value = (row[bit >>> 3] >>> (8 - depth - (bit & 7))) & sampleMask;
        if (type === 0) {
          r = g = b = 255 * value / sampleMask;
          if (value === transparentGray) a = 0;
        } else {
          if (value * 3 >= palette.length) invalid();
          r = palette[value * 3]; g = palette[value * 3 + 1]; b = palette[value * 3 + 2];
          a = transparency?.[value] ?? 255;
        }
      } else if (type === 4) {
        r = g = b = row[i]; a = row[i + 1];
      } else {
        r = row[i]; g = row[i + 1]; b = row[i + 2];
        if (type === 6) a = row[i + 3];
        else if (transparency && r === transparency[1] && g === transparency[3] && b === transparency[5]) a = 0;
      }
      if (a !== 255) {
        r = Math.round((r * a + 255 * (255 - a)) / 255);
        g = Math.round((g * a + 255 * (255 - a)) / 255);
        b = Math.round((b * a + 255 * (255 - a)) / 255);
      }
      sr += r; sg += g; sb += b; qr += r * r; qg += g * g; qb += b * b;
    }
    const old = prev; prev = row; row = old;
  }
  const n = width * height;
  const contrast = Math.sqrt(Math.max(0, qr / n - (sr / n) ** 2, qg / n - (sg / n) ** 2, qb / n - (sb / n) ** 2));
  return {width, height, contrast};
}
