import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAX_IMAGE_BYTES, acquireSourcedPhoto, evaluateImage} from '../../../src/catalog/images/index.mjs';
import {inspectJpeg} from '../../../src/catalog/images/jpeg.mjs';
import {dc, entropy, jpeg, marker, progressiveFixture, writeScan} from './jpeg-fixtures.mjs';
import {fakeEvaluate, fakePng, fakeSearch, fakeStorage, sha256, style, subject} from './fakes.mjs';

const color = [[2, 2], [1, 1], [1, 1]];
const findMarker = (bytes, id) => bytes.indexOf(Buffer.from([255, id]));
const mutate = (bytes, fn) => { const copy = Buffer.from(bytes); fn(copy); return copy; };
const insert = (bytes, at, ...segments) => Buffer.concat([bytes.subarray(0, at), ...segments, bytes.subarray(at)]);
const expectContrast = (bytes, expected, tolerance = 0.5) => {
  const {contrast} = inspectJpeg(bytes);
  assert.ok(Math.abs(contrast - expected) <= tolerance, `contrast ${contrast}, expected ${expected}`);
};

test('baseline grayscale uses DC differences and inverse DCT, excluding padded pixels', () => {
  assert.deepEqual(inspectJpeg(jpeg()), {width:32, height:24, orientation:1, contrast:60});
  // DC levels 68 and 188, but only one column of the second block is displayed.
  expectContrast(jpeg({width:9, height:7, restart:1}), 120 * Math.sqrt(8) / 9, 1e-10);
  // A single quantized AC coefficient of 80 contributes sigma 80/8 before rounding.
  expectContrast(jpeg({width:8, height:8, coefficients:() => [0, 80]}), 10);
  const q = jpeg({width:8, height:8, coefficients:() => [0, 80]});
  q[findMarker(q, 0xdb) + 6] = 2;
  expectContrast(q, 20);
  expectContrast(jpeg({coefficients:() => [-1024]}), 0, 0); // all black
  expectContrast(jpeg({coefficients:() => [1016]}), 0, 0); // all white
  expectContrast(jpeg({coefficients:(_, x) => [x % 2 ? 8 : -8]}), 1, 0); // near-uniform
});

test('YCbCr sampling, odd edges, per-component scans and restart intervals use visible chroma', () => {
  // Luma is flat. Only Cb varies, so a luma-only or DC-header check would fail.
  for (const [h, v] of [[1, 1], [2, 1], [2, 2], [1, 2], [4, 1]]) {
    const width = 32 * h + 1, height = 16 * v + 3, sampling = [[h, v], [1, 1], [1, 1]];
    const coefficients = (id, x) => [id === 2 ? (x % 2 ? 320 : -320) : 0];
    const expected = 142 * Math.sqrt(16 * h * (16 * h + 1)) / width;
    for (const separate of [false, true]) {
      const img = jpeg({width, height, sampling, coefficients, restart:1, separate});
      expectContrast(img, expected, 1e-10);
    }
  }
});

test('progressive scans reconstruct baseline pixels through DC and AC refinement', () => {
  const coefficients = (id, x, y) => {
    const b = [id === 1 ? (x % 2 ? 271 : -105) : -1, x % 2 ? 77 : -53, 1, -1, 22];
    b[10] = -23; b[30] = 1; b[40] = -1; b[57] = y % 2 ? 5 : 0; b[63] = -1;
    return b;
  };
  for (const sampling of [[[1, 1]], color]) for (const restart of [0, 2]) {
    const args = {width:47, height:19, sampling, restart, coefficients};
    assert.deepEqual(inspectJpeg(jpeg({...args, progressive:progressiveFixture})), inspectJpeg(jpeg(args)));
  }
  const stuffed = jpeg({width:64, height:8, coefficients:() => [-1], progressive:progressiveFixture});
  assert.notEqual(findMarker(stuffed, 0), -1); // eight one-bits in DC refinement
  expectContrast(stuffed, 0, 0);
});

// Two groups of three blocks. AC first introduces one coefficient per group
// then batches EOBs; refinement batches EOBs even on blocks with corrections.
function eobRunFixture({overrun = false, crossing = false} = {}) {
  const coefficients = (_, x) => [0, x % 3 ? 0 : -81];
  const baseline = {width:48, height:8, coefficients, restart:3};
  return jpeg({...baseline, progressive:({components, scan}) => {
    const first = entropy(), refine = entropy();
    for (let g = 0; g < 2; g++) {
      if (g) { first.restart(0); refine.restart(0); }
      first.ac(0, 6); first.magnitude(-40, 6);
      first.ac(1, 0); first.bits(crossing && !g || overrun && g ? 1 : 0, 1); // 2 or 3 remaining blocks
      refine.ac(1, 0); refine.bits(1, 1); refine.bits(1, 1); // EOB for three blocks, one correction bit
    }
    return [scan(components, 0, 0, 0, 0, (w, b) => dc(w, b[0])),
      writeScan([1], 1, 1, 0, 1, first.finish()), writeScan([1], 1, 1, 1, 0, refine.finish())];
  }});
}

test('progressive EOB runs are bounded by the scan and its restart intervals', () => {
  expectContrast(eobRunFixture(), inspectJpeg(jpeg({width:48, height:8, coefficients:(_, x) => [0, x % 3 ? 0 : -81]})).contrast, 0);
  assert.throws(() => inspectJpeg(eobRunFixture({crossing:true})), /crosses a restart/);
  assert.throws(() => inspectJpeg(eobRunFixture({overrun:true})), /exceeds the scan/);
});

test('tiny progressive EOB payload cannot expand into unbounded scan work', () => {
  const side = 3072, blocks = (side / 8) ** 2;
  const bytes = jpeg({width:side, height:side, sampling:[[1, 1], [1, 1], [1, 1]], progressive:() => {
    // A zero DC category is four zero bits. Each AC EOB run covers up to 32767 blocks.
    const scans = [writeScan([1, 2, 3], 0, 0, 0, 0, Buffer.alloc(blocks * 3 / 2))];
    const w = entropy();
    for (let left = blocks; left;) {
      const run = Math.min(left, 32767), exponent = Math.floor(Math.log2(run));
      w.ac(exponent, 0); w.bits(run - (1 << exponent), exponent);
      left -= run;
    }
    const empty = w.finish();
    for (let low = 10; low >= 0; low--) for (const id of [1, 2, 3])
      scans.push(writeScan([id], 1, 63, low === 10 ? 0 : low + 1, low, empty));
    return scans;
  }});
  assert.ok(bytes.length < 230000);
  assert.throws(() => inspectJpeg(bytes), /scan work exceeds the decoder budget/);
});

test('EXIF reports displayed dimensions in both byte orders for all eight orientations', () => {
  for (const littleEndian of [false, true]) for (let orientation = 1; orientation <= 8; orientation++) {
    const pixels = inspectJpeg(jpeg({width:32, height:24, orientation, littleEndian}));
    assert.deepEqual(pixels, {width:orientation >= 5 ? 24 : 32, height:orientation >= 5 ? 32 : 24, orientation, contrast:60});
  }
});

test('rejects hostile lengths, dimensions, tables, markers, and metadata with bounded reasons', () => {
  const sample = jpeg({restart:2, orientation:6});
  const at = id => findMarker(sample, id);
  const cases = [
    [new Uint8Array(MAX_IMAGE_BYTES + 1), /byte length/],
    [mutate(sample, b => b.writeUInt16BE(4097, at(0xc0) + 7)), /dimensions/],
    [mutate(sample, b => b.writeUInt16BE(0, at(0xc0) + 5)), /dimensions/],
    [mutate(sample, b => { b[at(0xc0) + 4] = 12; }), /8-bit/],
    [mutate(sample, b => { b[at(0xc0) + 11] = 0x51; }), /sampling/],
    [insert(sample, 2, Buffer.from([255, 0xe2, 255, 255])), /segment length/],
    [insert(sample, 2, Buffer.from([255, 0xe2, 0, 1])), /segment length/],
    [insert(sample, 2, Buffer.from([255, 0xe2, 255, 255]), Buffer.alloc(65533)), null], // maximum legal length
    [insert(sample, 2, ...Array(4096).fill(marker(0xfe, []))), /too many segments/],
    [mutate(sample, b => { b[at(0xdb) + 5] = 0; }), /zero entry/],
    [mutate(sample, b => { b[at(0xc4) + 5] = 2; b[at(0xc4) + 8] = 10; }), /overfull Huffman/],
    [mutate(sample, b => { b[at(0xc4) + 8] = 255; }), /symbol count/],
    [mutate(sample, b => { b[at(0xc4) + 21] = 12; }), /Huffman symbol/],
    [mutate(sample, b => { b[at(0xda) + 6] = 0x30; }), /missing Huffman/],
    [mutate(sample, b => { b[at(0xda) + 7] = 1; }), /spectral selection/],
    [mutate(sample, b => { b[at(0xd0) + 1] = 0xd3; }), /out-of-order restart/],
    [mutate(sample, b => { b[at(0xe1) + 28] = 9; }), /EXIF/],
    [mutate(sample, b => b.writeUInt32LE(0xffffffff, at(0xe1) + 14)), /EXIF/],
    [insert(sample, sample.length, Buffer.from([0])), /trailing bytes/],
    [mutate(sample, b => { b[at(0xc0) + 1] = 0xc3; }), /unsupported coding/],
    [insert(jpeg({sampling:color}), 2, marker(0xee, [...Buffer.from('Adobe'), 0, 100, 0, 0, 0, 0, 0])), /unsupported color transform/],
  ];
  for (const [bytes, reason] of cases) {
    if (reason) assert.throws(() => inspectJpeg(bytes), reason);
    else assert.equal(inspectJpeg(bytes).width, 24);
  }
  for (const img of [sample, eobRunFixture()]) {
    for (let n = 0; n < img.length; n++) assert.throws(() => inspectJpeg(img.subarray(0, n)), /^Error: JPEG:/, `prefix length ${n}`);
  }
});

test('rejects overrun, bad scan padding, and missing or repeated scans', () => {
  const make = write => jpeg({width:8, height:8, progressive:({components, scan}) => [
    scan(components, 0, 0, 0, 0, (w, b, emitDC) => emitDC(0)), ...write(),
  ]});
  const w = entropy();
  w.ac(15, 0);
  assert.throws(() => inspectJpeg(make(() => [writeScan([1], 1, 1, 0, 0, w.finish())])), /AC run/);
  const z = entropy(); z.ac(0, 0);
  const ac = writeScan([1], 1, 63, 0, 0, z.finish());
  assert.throws(() => inspectJpeg(make(() => [ac, ac])), /repeated or out-of-order/);
  assert.throws(() => inspectJpeg(make(() => [writeScan([1], 1, 63, 1, 0, z.finish())])), /out-of-order/);
  const badPad = mutate(jpeg({width:8, height:8, coefficients:() => [0]}), b => { b[b.length - 3] &= 0xfe; });
  assert.throws(() => inspectJpeg(badPad), /entropy padding/);
  const good = jpeg();
  const prefix = good.subarray(0, findMarker(good, 0xda));
  const missing = Buffer.concat([prefix, marker(0xd9)]);
  assert.throws(() => inspectJpeg(missing), /incomplete/);
});

test('evaluator admits a sourced progressive JPEG by displayed size and keeps the exact bytes', async () => {
  const storage = fakeStorage(), metadata = await fakeSearch();
  const bytes = jpeg({width:48, height:32, sampling:color, orientation:6, progressive:progressiveFixture});
  const size = {width:32, height:48, aspect:[2, 3]};
  const candidate = {...metadata, bytes, mime:'image/jpeg', sha256:sha256(bytes), size};
  let judgeCalls = 0;
  const evaluate = async request => {
    judgeCalls++;
    assert.equal(request.mime, 'image/jpeg');
    assert.equal(sha256(request.bytes), candidate.sha256);
    return fakeEvaluate(request);
  };
  const acquired = await acquireSourcedPhoto({subject, query:'observatory'}, {...storage, evaluate, search:async () => candidate});
  assert.equal(acquired.status, 'show');
  assert.equal(judgeCalls, 1);
  assert.deepEqual(storage.events, ['record', 'store']);
  const {format, width, height, checks} = storage.records[0];
  assert.deepEqual({format, width, height}, {format:'jpeg', width:32, height:48});
  assert.equal(checks.rights.status, 'pass');
  assert.equal(acquired.asset.width, width);
  assert.equal(acquired.asset.height, height);
  assert.equal(sha256(storage.assets[0].bytes), candidate.sha256);
  const rotatedMismatch = await evaluateImage({...candidate, size:{width:48, height:32, aspect:[3, 2]}}, {lane:'sourced', subject, evaluate});
  assert.equal(rotatedMismatch.verdict.checks.size.status, 'fail');
  assert.equal(judgeCalls, 1);
});

test('a baseline JPEG can pass generated-image checks at the requested canvas size', async () => {
  const bytes = jpeg({width:1024, height:1024});
  const result = await evaluateImage({bytes, mime:'image/jpeg'}, {lane:'generated', subject, style, evaluate:fakeEvaluate});
  assert.equal(result.verdict.pass, true);
  assert.equal(result.verdict.format, 'jpeg');
  assert.equal(result.verdict.checks.noText.status, 'pass');
});

test('blank/near-uniform, truncated and mismatched JPEGs stop before the judge; PNG still reports its format', async () => {
  const metadata = await fakeSearch(), failJudge = () => assert.fail('No deterministic rejection should reach the judge');
  const valid = jpeg();
  for (const [bytes, mime, check, format] of [
    [jpeg({coefficients:() => [0]}), 'image/jpeg', 'nonUniform', 'jpeg'],
    [jpeg({coefficients:(_, x) => [x % 2 ? 8 : -8]}), 'image/jpeg', 'nonUniform', 'jpeg'],
    [valid.subarray(0, -3), 'image/jpeg', 'decode', null],
    [valid, 'image/png', 'decode', null],
    [fakePng(32, 24).bytes, 'image/jpeg', 'decode', null],
    [fakePng(32, 24).bytes, 'image/png', 'size', 'png'],
  ]) {
    const {verdict} = await evaluateImage({...metadata, bytes, mime, sha256:sha256(bytes)}, {lane:'sourced', subject, evaluate:failJudge});
    assert.equal(verdict.pass, false);
    assert.equal(verdict.format, format);
    assert.equal(verdict.checks[check].status, 'fail');
    if (mime === 'image/jpeg' && check === 'decode') assert.match(verdict.checks.decode.reason, /^JPEG: /);
    assert.equal(verdict.checks.judge.status, 'skipped');
  }
});
