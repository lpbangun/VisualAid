// Tiny fixture encoder. Its input is an original pattern expressed as
// quantized DCT blocks (64 coefficients in zigzag order), not borrowed images.
const word = n => [n >> 8, n & 255];
export const marker = (id, data) => Buffer.from(data === undefined ? [255, id] : [255, id, ...word(data.length + 2), ...data]);
const SOI = marker(0xd8), EOI = marker(0xd9);
const quant = marker(0xdb, [0, ...Array(64).fill(1)]);
const dcSymbols = Array.from({length:12}, (_, n) => n);
const acSymbols = Array.from({length:176}, (_, n) => (Math.floor(n / 11) << 4) | n % 11);
const table = (id, len, values) => [id, ...Array.from({length:16}, (_, n) => n + 1 === len ? values.length : 0), ...values];
const huffman = marker(0xc4, [...table(0, 4, dcSymbols), ...table(16, 8, acSymbols)]);

export function entropy() {
  const bytes = [];
  let cache = 0, used = 0;
  function bits(value, len) {
    for (let i = len - 1; i >= 0; i--) {
      cache = (cache << 1) | ((value >> i) & 1);
      if (++used === 8) {
        bytes.push(cache);
        if (cache === 255) bytes.push(0);
        cache = used = 0;
      }
    }
  }
  function flush() { if (used) bits(255, 8 - used); }
  return {
    bits, dc:n => bits(n, 4), ac:(run, size) => bits(run * 11 + size, 8),
    magnitude(value, size) { bits(value < 0 ? value + (1 << size) - 1 : value, size); },
    restart(n) { flush(); bytes.push(255, 0xd0 + (n & 7)); },
    finish() { flush(); return Buffer.from(bytes); },
  };
}
const sizeOf = n => n ? Math.floor(Math.log2(Math.abs(n))) + 1 : 0;
export function dc(w, diff) {
  const n = sizeOf(diff);
  w.dc(n); w.magnitude(diff, n);
}
function ac(w, coeffs, start, end) {
  let run = 0;
  for (let k = start; k <= end; k++) {
    const value = coeffs[k] ?? 0;
    if (!value) { run++; continue; }
    for (; run >= 16; run -= 16) w.ac(15, 0);
    const n = sizeOf(value);
    w.ac(run, n); w.magnitude(value, n); run = 0;
  }
  if (run) w.ac(0, 0);
}

function exif(orientation, little) {
  const tiff = Buffer.alloc(26);
  const u16 = little ? tiff.writeUInt16LE.bind(tiff) : tiff.writeUInt16BE.bind(tiff);
  const u32 = little ? tiff.writeUInt32LE.bind(tiff) : tiff.writeUInt32BE.bind(tiff);
  u16(little ? 0x4949 : 0x4d4d, 0); u16(42, 2); u32(8, 4);
  u16(1, 8); u16(0x0112, 10); u16(3, 12); u32(1, 14); u16(orientation, 18);
  return marker(0xe1, [...Buffer.from('Exif\0\0'), ...tiff]);
}

export function writeScan(ids, start, end, high, low, payload) {
  return Buffer.concat([marker(0xda, [ids.length, ...ids.flatMap(id => [id, 0]), start, end, high * 16 + low]), payload]);
}
export function jpeg({width = 32, height = 24, sampling = [[1, 1]], restart = 0, separate = false,
  orientation, littleEndian = true, coefficients = (id, x) => [id === 1 ? (x % 2 ? 480 : -480) : 0], progressive} = {}) {
  const components = sampling.map(([h, v], i) => ({id:i + 1, h, v}));
  const maxH = Math.max(...sampling.map(([h]) => h)), maxV = Math.max(...sampling.map(([, v]) => v));
  const frame = marker(progressive ? 0xc2 : 0xc0, [8, ...word(height), ...word(width), components.length,
    ...components.flatMap(({id, h, v}) => [id, h * 16 + v, 0])]);
  const headers = [SOI, ...(orientation === undefined ? [] : [exif(orientation, littleEndian)]),
    quant, frame, huffman, ...(restart ? [marker(0xdd, word(restart))] : [])];
  function scan(selected, start, end, high, low, writeBlock) {
    const single = selected.length === 1;
    const cols = Math.ceil(width * (single ? selected[0].h : 1) / (8 * maxH));
    const rows = Math.ceil(height * (single ? selected[0].v : 1) / (8 * maxV));
    const w = entropy(), prev = [];
    for (let i = 0; i < rows * cols; i++) {
      if (i && restart && i % restart === 0) { w.restart(i / restart - 1); prev.length = 0; }
      const x = i % cols, y = Math.floor(i / cols);
      for (const {id, h, v} of selected) {
        for (let j = 0; j < (single ? 1 : v); j++) for (let k = 0; k < (single ? 1 : h); k++) {
          const block = coefficients(id, single ? x : h * x + k, single ? y : v * y + j);
          writeBlock(w, block, value => { dc(w, value - (prev[id] ?? 0)); prev[id] = value; });
        }
      }
    }
    return writeScan(selected.map(c => c.id), start, end, high, low, w.finish());
  }
  const scans = progressive ? progressive({components, scan}) : (separate ? components.map(c => [c]) : [components]).map(group =>
    scan(group, 0, 63, 0, 0, (w, block, emitDC) => { emitDC(block[0]); ac(w, block, 1, 63); }));
  return Buffer.concat([...headers, ...scans, EOI]);
}

// Encode a simple but complete progressive sequence (first scans and one
// refinement bit). More specialized run-length cases use writeScan directly.
export function progressiveFixture({components, scan}) {
  function refine(w, block, start, end) {
    let last = end;
    while (last >= start && Math.abs(block[last] ?? 0) !== 1) last--;
    let run = 0, correction = [];
    for (let k = start; k <= last; k++) {
      const value = block[k] ?? 0;
      if (Math.abs(value) > 1) correction.push(value & 1);
      else if (Math.abs(value) === 1) {
        w.ac(run, 1); w.bits(value > 0, 1); correction.forEach(bit => w.bits(bit, 1));
        run = 0; correction = [];
      } else if (++run === 16) {
        w.ac(15, 0); correction.forEach(bit => w.bits(bit, 1));
        run = 0; correction = [];
      }
    }
    if (last !== end) {
      w.ac(0, 0);
      for (let k = last + 1; k <= end; k++) if (Math.abs(block[k] ?? 0) > 1) w.bits(block[k] & 1, 1);
    }
  }
  return [scan(components, 0, 0, 0, 1, (w, b, emitDC) => emitDC(b[0] >> 1)),
    ...components.flatMap(c => [[1, 5], [6, 63]].map(([l, r]) => scan([c], l, r, 0, 1,
      (w, b) => ac(w, Array.from(b, x => Math.trunc((x ?? 0) / 2)), l, r)))),
    scan(components, 0, 0, 1, 0, (w, b) => w.bits(b[0] & 1, 1)),
    ...components.map(c => scan([c], 1, 63, 1, 0, (w, b) => refine(w, b, 1, 63)))];
}
