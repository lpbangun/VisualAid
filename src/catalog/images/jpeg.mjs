import { MAX_DIMENSION, isImageBytes } from './contracts.mjs';

// Coefficients are stored in zigzag order, as transmitted. Limit scan work
// separately from encoded bytes: progressive EOB runs can cover many blocks
// with almost no input. The dimension limit also bounds coefficients to ~96 MiB.
const MAX_SEGMENTS = 4096, MAX_SCANS = 64, MAX_SCAN_WORK = 256 * 1024 * 1024;
const EXIF = Buffer.from('Exif\0\0'), ADOBE = Buffer.from('Adobe');
const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];
class JpegError extends Error {}
const invalid = reason => { throw new JpegError(`JPEG: ${reason}.`); };
export const jpegFailureReason = error => error instanceof JpegError ? error.message : 'Image did not decode as a supported JPEG.';

function markerAt(b, at) {
  if (b[at++] !== 0xff) invalid('expected a marker or the scan contains excess data');
  while (b[at] === 0xff) at++;
  if (at >= b.length || b[at] === 0) invalid('truncated or invalid marker');
  return at; // offset of the marker code, after any FF fill bytes
}

function readOrientation(data) {
  const bad = () => invalid('malformed EXIF orientation metadata');
  if (data.length < 8) bad();
  const order = data.readUInt16BE(0);
  if (order !== 0x4949 && order !== 0x4d4d) bad();
  const little = order === 0x4949;
  const u16 = at => little ? data.readUInt16LE(at) : data.readUInt16BE(at);
  const u32 = at => little ? data.readUInt32LE(at) : data.readUInt32BE(at);
  const ifd = u32(4);
  if (u16(2) !== 42 || ifd < 8 || ifd + 2 > data.length) bad();
  const count = u16(ifd);
  if (ifd + 2 + 12 * count + 4 > data.length) bad();
  let orientation;
  // IFD0 only. Do not follow any metadata pointers (including thumbnails).
  for (let i = 0, p = ifd + 2; i < count; i++, p += 12) {
    if (u16(p) !== 0x0112) continue;
    if (orientation !== undefined || u16(p + 2) !== 3 || u32(p + 4) !== 1) bad();
    orientation = u16(p + 8);
    if (orientation < 1 || orientation > 8) bad();
  }
  return orientation ?? 1;
}

function quantTables(data, tables) {
  for (let at = 0; at < data.length;) {
    const info = data[at++], precision = info >> 4, id = info & 15;
    if (precision > 1 || id > 3 || at + 64 * (precision + 1) > data.length) invalid('invalid quantization table');
    const values = new Uint16Array(64);
    for (let i = 0; i < 64; i++) {
      const value = precision ? data.readUInt16BE(at) : data[at];
      if (!value) invalid('zero entry in quantization table');
      values[i] = value;
      at += precision + 1;
    }
    tables[id] = {values, precision};
  }
}

function huffmanTables(data, tables) {
  for (let at = 0; at < data.length;) {
    const info = data[at++], kind = info >> 4, id = info & 15;
    if (kind > 1 || id > 3 || at + 16 > data.length) invalid('invalid Huffman table');
    const counts = data.subarray(at, at + 16);
    at += counts.length;
    const count = counts.reduce((a, b) => a + b, 0);
    if (!count || count > 256 || at + count > data.length) invalid('invalid Huffman symbol count');
    const symbols = data.subarray(at, at + count);
    at += count;
    if (symbols.some(value => kind ? (value & 15) > 10 : value > 11)) invalid('invalid Huffman symbol');
    const first = new Int32Array(17), end = new Int32Array(17), base = new Int32Array(17);
    for (let n = 1, code = 0, index = 0; n <= 16; n++, code *= 2) {
      first[n] = code;
      base[n] = index;
      code += counts[n - 1];
      index += counts[n - 1];
      // JPEG reserves the all-ones code so padding bits cannot encode a symbol.
      if (code >= 1 << n) invalid('overfull Huffman table');
      end[n] = code;
    }
    tables[info] = {first, end, base, symbols};
  }
}

function frameFrom(data, progressive) {
  const count = data[5];
  if (data[0] !== 8 || ![1, 3].includes(count) || data.length !== 6 + count * 3)
    invalid('expected an 8-bit grayscale or YCbCr frame');
  const height = data.readUInt16BE(1), width = data.readUInt16BE(3);
  if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION) invalid('dimensions outside the supported range');
  const components = new Map();
  let maxH = 0, maxV = 0, units = 0;
  for (let i = 6; i < data.length; i += 3) {
    const id = data[i], h = data[i + 1] >> 4, v = data[i + 1] & 15, table = data[i + 2];
    if (components.has(id) || h < 1 || h > 4 || v < 1 || v > 4 || table > 3) invalid('invalid component or sampling factors');
    components.set(id, {h, v, table, approximation:new Int8Array(64).fill(-1)});
    maxH = Math.max(maxH, h); maxV = Math.max(maxV, v); units += h * v;
  }
  if (count > 1 && units > 10) invalid('too many blocks per interleaved MCU');
  const cols = Math.ceil(width / (8 * maxH)), rows = Math.ceil(height / (8 * maxV));
  for (const c of components.values()) {
    c.cols = Math.ceil(width * c.h / (8 * maxH));
    c.rows = Math.ceil(height * c.v / (8 * maxV));
    c.stride = cols * c.h;
  }
  return {width, height, progressive, components, maxH, maxV, cols, rows, work:0};
}

function entropyReader(b, at) {
  let cache = 0, left = 0;
  return {
    bits(n) {
      while (left < n) {
        if (at >= b.length) invalid('truncated entropy data');
        const next = b[at++];
        if (next === 0xff && b[at++] !== 0) invalid('unexpected marker in entropy data');
        cache = (cache << 8) | next;
        left += 8;
      }
      left -= n;
      return (cache >>> left) & ((1 << n) - 1);
    },
    boundary(restart) {
      const mask = (1 << left) - 1;
      if ((cache & mask) !== mask) invalid('invalid entropy padding');
      left = cache = 0;
      const marker = markerAt(b, at);
      if (restart === undefined) return at;
      if (b[marker] !== restart) invalid('missing or out-of-order restart marker');
      at = marker + 1;
    },
  };
}

function huffman(bits, table) {
  let code = 0;
  for (let n = 1; n <= 16; n++) {
    code = (code << 1) | bits(1);
    if (code >= table.first[n] && code < table.end[n]) return table.symbols[table.base[n] + code - table.first[n]];
  }
  invalid('invalid entropy Huffman code');
}

function receive(bits, n) {
  if (!n) return 0;
  const value = bits(n);
  return value < (1 << (n - 1)) ? value - (1 << n) + 1 : value;
}

function scan(b, at, data, frame, quant, huff, interval) {
  const count = data[0];
  if (!count || count > frame.components.size || data.length !== 4 + 2 * count) invalid('invalid scan header');
  const start = data.at(-3), end = data.at(-2), high = data.at(-1) >> 4, low = data.at(-1) & 15;
  const {progressive} = frame;
  if (progressive ? (start > end || end > 63 || (start === 0 ? end !== 0 : count !== 1) ||
    low > 13 || (high !== 0 && high !== low + 1)) : (start !== 0 || end !== 63 || high !== 0 || low !== 0))
    invalid('invalid scan spectral selection or approximation');

  const selected = [], seen = new Set();
  for (let i = 1; i <= 2 * count; i += 2) {
    const id = data[i], dcId = data[i + 1] >> 4, acId = data[i + 1] & 15;
    const c = frame.components.get(id), dc = huff[dcId], ac = huff[16 + acId];
    if (!c || seen.has(id) || dcId > 3 || acId > 3) invalid('invalid scan component or table selector');
    const needsDc = !progressive || (start === 0 && !high), needsAc = !progressive || start > 0;
    if ((needsDc && !dc) || (needsAc && !ac)) invalid('missing Huffman table for scan');
    const q = c.quant ?? quant[c.table];
    if (!q || (!progressive && q.precision)) invalid('missing or unsupported quantization table for scan');
    if (start && c.approximation[0] < 0) invalid('AC scan before the component DC scan');
    for (let k = start; k <= end; k++) {
      if (c.approximation[k] !== (high ? high : -1)) invalid('repeated or out-of-order coefficient scan');
      c.approximation[k] = low;
    }
    c.quant = q;
    selected.push({c, dc, ac, predictor:0});
    seen.add(id);
  }
  const interleaved = count > 1;
  const cols = interleaved ? frame.cols : selected[0].c.cols, rows = interleaved ? frame.rows : selected[0].c.rows;
  const blocks = cols * rows * (interleaved ? selected.reduce((n, {c}) => n + c.h * c.v, 0) : 1);
  frame.work += blocks * (end - start + 1);
  if (frame.work > MAX_SCAN_WORK) invalid('scan work exceeds the decoder budget');
  for (const {c} of selected) c.coeffs ??= new Int16Array(64 * c.stride * frame.rows * c.v);

  const {bits, boundary} = entropyReader(b, at), step = 1 << low;
  let eob = 0, restart = 0;
  function block(s, x, y) {
    const data = s.c.coeffs, pos = 64 * (s.c.stride * y + x);
    if (!start) {
      if (high) data[pos] |= bits(1) * step; // DC refinement uses two's complement.
      else {
        s.predictor += receive(bits, huffman(bits, s.dc));
        const value = s.predictor * step;
        if (value < -1024 || value > 1023) invalid('DC coefficient outside the 8-bit range');
        data[pos] = value;
      }
      if (progressive) return;
    }
    let k = start || 1;
    if (!high) {
      if (eob) { eob--; return; }
      while (k <= end) {
        const rs = huffman(bits, s.ac), run = rs >> 4, size = rs & 15;
        if (!size && run < 15) {
          if (progressive) eob = (1 << run) + bits(run) - 1;
          else if (run) invalid('invalid baseline end-of-block symbol');
          return;
        }
        k += size ? run : 16;
        if (k > end + (size ? 0 : 1)) invalid('AC run exceeds the spectral band');
        if (size) {
          const value = receive(bits, size) * step;
          if (Math.abs(value) > 1023) invalid('AC coefficient outside the 8-bit range');
          data[pos + k++] = value;
        }
      }
      return;
    }
    // AC refinement counts only zeroes in a run, reading correction bits for
    // coefficients already introduced by earlier scans as it passes them.
    while (!eob && k <= end) {
      const rs = huffman(bits, s.ac), run = rs >> 4, size = rs & 15;
      if (size > 1) invalid('invalid AC refinement symbol');
      if (!size && run < 15) { eob = (1 << run) + bits(run); break; }
      const value = size ? receive(bits, 1) * step : 0;
      let zeros = run + 1;
      for (; k <= end; k++) {
        const index = pos + k, old = data[index];
        if (old) {
          if (bits(1)) data[index] = old + Math.sign(old) * step;
        } else if (!--zeros) {
          data[index] = value; k++; break;
        }
      }
      if (zeros) invalid('AC refinement run exceeds the spectral band');
    }
    if (eob) {
      for (; k <= end; k++) {
        const index = pos + k, old = data[index];
        if (old && bits(1)) data[index] = old + Math.sign(old) * step;
      }
      eob--;
    }
  }

  for (let i = 0; i < cols * rows; i++) {
    if (i && interval && i % interval === 0) {
      if (eob) invalid('end-of-block run crosses a restart marker');
      boundary(0xd0 + (restart++ & 7));
      for (const s of selected) s.predictor = 0;
    }
    const x = i % cols, y = Math.floor(i / cols);
    if (!interleaved) block(selected[0], x, y);
    else for (const s of selected) for (let v = 0; v < s.c.v; v++) for (let h = 0; h < s.c.h; h++)
      block(s, x * s.c.h + h, y * s.c.v + v);
  }
  if (eob) invalid('end-of-block run exceeds the scan');
  return boundary();
}

// Separable inverse DCT. Only keep one MCU-row of sample planes at a time.
// The exact sample order is immaterial for spatial variance, so EXIF rotation
// or reflection needs no pixel copy. Nearest-neighbor chroma upsampling is
// sufficient for the evaluator; this is not a display or color-managed decoder.
const COS = Float64Array.from({length:64}, (_, i) => {
  const f = i & 7, x = i >> 3;
  return (f ? 0.5 : Math.SQRT1_2 * 0.5) * Math.cos((2 * x + 1) * f * Math.PI / 16);
});
const sample = x => Math.max(0, Math.min(255, Math.round(x)));
function pixelContrast(frame) {
  const {width, height, maxH, maxV, rows} = frame;
  const planes = [...frame.components.values()].map(c => ({...c, pitch:8 * c.cols,
    strip:new Uint8Array(64 * c.cols * c.v), xMap:Uint16Array.from({length:width}, (_, x) => Math.floor(x * c.h / maxH))}));
  const [yPlane, cbPlane, crPlane] = planes, freq = new Float64Array(64), tmp = new Float64Array(64);
  let sr = 0, sg = 0, sb = 0, qr = 0, qg = 0, qb = 0;
  for (let row = 0; row < rows; row++) {
    for (const {cols, rows, v, stride, coeffs, quant, strip, pitch} of planes) {
      for (let by = 0; by < v && row * v + by < rows; by++) for (let bx = 0; bx < cols; bx++) {
        const at = 64 * ((row * v + by) * stride + bx), out = 8 * (by * pitch + bx);
        let ac = false;
        freq[0] = coeffs[at] * quant.values[0];
        for (let k = 1; k < 64; k++) {
          const value = coeffs[at + k];
          freq[ZIGZAG[k]] = value * quant.values[k];
          ac ||= value !== 0;
        }
        if (!ac) {
          const dc = sample(128 + freq[0] / 8);
          for (let y = 0; y < 8; y++) strip.fill(dc, out + y * pitch, out + y * pitch + 8);
          continue;
        }
        for (let i = 0; i < 64; i += 8) for (let x = 0; x < 8; x++) {
          let sum = 0;
          for (let f = 0; f < 8; f++) sum += freq[i + f] * COS[x * 8 + f];
          tmp[i + x] = sum;
        }
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          let sum = 128;
          for (let f = 0; f < 8; f++) sum += tmp[f * 8 + x] * COS[y * 8 + f];
          strip[out + y * pitch + x] = sample(sum);
        }
      }
    }
    const dy = Math.min(8 * maxV, height - row * 8 * maxV);
    for (let y = 0; y < dy; y++) {
      const yAt = Math.floor(y * yPlane.v / maxV) * yPlane.pitch;
      const cbAt = cbPlane && Math.floor(y * cbPlane.v / maxV) * cbPlane.pitch;
      const crAt = crPlane && Math.floor(y * crPlane.v / maxV) * crPlane.pitch;
      for (let x = 0; x < width; x++) {
        const luma = yPlane.strip[yAt + yPlane.xMap[x]];
        let r = luma, g = luma, b = luma;
        if (cbPlane) {
          const cb = cbPlane.strip[cbAt + cbPlane.xMap[x]] - 128, cr = crPlane.strip[crAt + crPlane.xMap[x]] - 128;
          r = sample(luma + 1.402 * cr);
          g = sample(luma - 0.344136 * cb - 0.714136 * cr);
          b = sample(luma + 1.772 * cb);
        }
        sr += r; sg += g; sb += b; qr += r * r; qg += g * g; qb += b * b;
      }
    }
  }
  const n = width * height;
  return Math.sqrt(Math.max(0, qr / n - (sr / n) ** 2, qg / n - (sg / n) ** 2, qb / n - (sb / n) ** 2));
}

/** Decode a complete bounded SOF0/SOF2 JPEG and return displayed dimensions
 * and the maximum spatial RGB channel standard deviation. */
export function inspectJpeg(bytes) {
  if (!isImageBytes(bytes)) invalid('encoded byte length outside the supported range');
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b[0] !== 0xff || b[1] !== 0xd8) invalid('missing start-of-image signature');
  const quant = [], huff = [];
  let frame, orientation, adobe, at = 2, interval = 0, segments = 0, scans = 0;
  while (at < b.length) {
    if (++segments > MAX_SEGMENTS) invalid('too many segments');
    at = markerAt(b, at);
    const marker = b[at++];
    if (marker === 0xd9) {
      if (at !== b.length || !scans || [...frame.components.values()].some(c => c.approximation[0] < 0))
        invalid('incomplete image or trailing bytes after end-of-image');
      const rgb = [82, 71, 66].every(id => frame.components.has(id));
      if (frame.components.size === 3 && (adobe === undefined ? rgb : adobe !== 1)) invalid('unsupported color transform; expected YCbCr');
      const {width, height} = frame, swap = orientation >= 5;
      return {width:swap ? height : width, height:swap ? width : height, orientation:orientation ?? 1, contrast:pixelContrast(frame)};
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) invalid('unexpected standalone marker');
    if (at + 2 > b.length) invalid('truncated segment length');
    const length = b.readUInt16BE(at);
    if (length < 2 || at + length > b.length) invalid('invalid or oversized segment length');
    const data = b.subarray(at + 2, at + length);
    at += length;
    switch (marker) {
      case 0xc0: case 0xc2:
        if (frame) invalid('multiple image frames');
        frame = frameFrom(data, marker === 0xc2);
        break;
      case 0xc4: case 0xdb:
        if (!data.length) invalid('empty table segment');
        if (marker === 0xc4) huffmanTables(data, huff);
        else quantTables(data, quant);
        break;
      case 0xdd:
        if (data.length !== 2) invalid('invalid restart interval');
        interval = data.readUInt16BE(0);
        break;
      case 0xda:
        if (!frame || ++scans > MAX_SCANS) invalid('missing frame or too many scans');
        at = scan(b, at, data, frame, quant, huff, interval);
        break;
      case 0xe1:
        if (data.subarray(0, EXIF.length).equals(EXIF)) {
          if (orientation !== undefined) invalid('multiple EXIF headers');
          orientation = readOrientation(data.subarray(6));
        }
        break;
      case 0xee:
        if (data.subarray(0, ADOBE.length).equals(ADOBE)) {
          if (adobe !== undefined || data.length < 12) invalid('malformed Adobe color metadata');
          adobe = data[11];
        }
        break;
      default:
        if (marker !== 0xfe && (marker < 0xe0 || marker > 0xef)) invalid('unsupported coding marker; expected baseline or progressive Huffman JPEG');
    }
  }
  invalid('missing end-of-image marker');
}
