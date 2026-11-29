import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {inspectPng} from '../../../src/catalog/images/png.mjs';
import {compileApprovedAnnotations, layoutAnnotations, numberedTextKey, renderAnnotationOverlay, renderAnnotationKey,
  validateAnnotationIntents} from '../../../src/catalog/images/index.mjs';
import {raster, chunk, fakePng, boundEntity, point, box} from './fakes.mjs';

test('PNG decoder checks filters, indexed colour/transparency, exact zlib stream and every row', () => {
  const rows = Buffer.from([0,1,2,3,4, 1,1,1,1,1, 2,1,1,1,1, 3,1,1,1,1, 4,1,1,1,1]);
  const {width, height, contrast} = inspectPng(raster(4,5,rows,{type:0}));
  assert.deepEqual([width, height], [4,5]);
  // Reconstructed rows start at 1,1,2,2,3, increasing by one per pixel.
  assert.ok(Math.abs(contrast ** 2 - 1.81) < 1e-10);
  const palette = chunk('PLTE', Buffer.from([0,0,0,0,0,0])), trns = chunk('tRNS', Buffer.from([255,0]));
  const p = raster(2,1,Buffer.from([0,64]), {type:3,depth:1,before:[palette,trns]});
  assert.equal(inspectPng(p).contrast, 127.5);
  assert.throws(() => inspectPng(raster(2,1,Buffer.from([0,128]), {type:3,depth:2,before:[palette]})));
  const raw = Buffer.from([0,100,120]);
  const malformed = [
    raster(2,1,raw,{type:0, interlace:1}), raster(2,1,raw,{type:0, depth:16}),
    raster(2,1,raw,{type:0, before:[chunk('acTL',Buffer.alloc(8))]}),
    raster(2,1,raw,{type:0, before:[chunk('eXIf',Buffer.alloc(0))]}),
    raster(2,1,raw,{type:0, before:[chunk('ABCD',Buffer.alloc(0))]}),
    raster(2,1,raw,{type:0, compressed:Buffer.from([1,2,3])}),
    raster(2,1,raw,{type:0, compressed:Buffer.concat([deflateSync(raw), Buffer.from([0])])}),
    raster(1,1,raw,{type:0}), raster(3,1,raw,{type:0}),
    raster(2,1,Buffer.from([5,100,120]),{type:0}),
  ];
  for (const img of malformed) assert.throws(() => inspectPng(img));
  const brokenCRC = fakePng(12,12).bytes;
  brokenCRC[29] ^= 1;
  assert.throws(() => inspectPng(brokenCRC));
});

const polygon = {type:'polygon', points:[[.1,.25],[.7,.2],[.8,.4],[.6,.5],[.1,.5]]};
const approved = [
  {type:'pin', entity:'dome', geometry:point}, {type:'region', entity:'roof', geometry:polygon},
  {type:'callout', entity:'wall', geometry:point}, {type:'hotspot', entity:'door', geometry:box},
];

test('approved annotations validate geometry, checked entity bindings, and bounded mark count', () => {
  assert.throws(() => compileApprovedAnnotations(approved, () => ({id:'different',label:'label',description:'note'})));
  assert.throws(() => compileApprovedAnnotations([{type:'region', entity:'dome', geometry:point}], boundEntity));
  assert.throws(() => compileApprovedAnnotations([{type:'callout', entity:'dome', geometry:{...box, x:.9}}], boundEntity));
  assert.throws(() => compileApprovedAnnotations([{type:'region', entity:'dome', geometry:{type:'polygon', points:[[0,0],[1,1],[0,1],[1,0]]}}], boundEntity));
  assert.throws(() => validateAnnotationIntents([{type:'pin',entity:'dome'}, {type:'region',entity:'dome'}]));
  assert.throws(() => validateAnnotationIntents(Array.from({length:13}, (_, i) => ({type:'pin',entity:`object-${i}`}))));
  const sparse = [{type:'pin',entity:'dome'}]; sparse.length = 2;
  assert.throws(() => validateAnnotationIntents(sparse));
  const compiled = compileApprovedAnnotations(approved, boundEntity);
  const key = numberedTextKey(compiled);
  assert.deepEqual(key.map(k => [k.number,k.type]), [[1,'pin'], [2,'region'], [3,'callout'], [4,'hotspot']]);
  assert.match(key[1].position, /Region with vertices/);
  assert.deepEqual(key[3].location, box);
});

test('twelve coincident marks get separate numbered badges at 320 px, never crowded fallback labels', () => {
  const compiled = compileApprovedAnnotations(Array.from({length:12}, (_, i) => ({type:'pin', entity:`part-${i}`, geometry:point})), boundEntity);
  const placements = layoutAnnotations(compiled, 320, 180);
  for (const [i, {badge:[x,y]}] of placements.entries()) {
    assert.ok(x >= 16 && x <= 304 && y >= 16 && y <= 164);
    assert.ok(Math.hypot(x - 160, y - 90) >= 19);
    for (const {badge:[a,b]} of placements.slice(0, i)) assert.ok(Math.hypot(x - a, y - b) >= 30);
  }
  assert.deepEqual(placements, layoutAnnotations(compiled, 320, 180));
  assert.ok(layoutAnnotations(compiled, 5, 5).every(p => p.badge === null));
  assert.equal(numberedTextKey(compiled).length, 12);
});

test('overlay uses only catalog colours, an opaque badge backing, numbered labels and safe text', () => {
  const compiled = compileApprovedAnnotations(approved, id => ({...boundEntity(id), label:'Roof & wall'}));
  const svg = renderAnnotationOverlay(compiled, 320, 180), key = renderAnnotationKey(compiled, 'image-key');
  const catalog = JSON.parse(readFileSync(new URL('../../../src/catalog/catalog.v1.json', import.meta.url)));
  const allowed = new Set(JSON.stringify(catalog).match(/#[a-f0-9]{6}/gi));
  for (const color of svg.match(/#[a-f0-9]{6}/gi)) assert.ok(allowed.has(color));
  assert.match(svg, /<polygon /);
  assert.match(svg, /<line /);
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /data-hotspot="4"/);
  assert.doesNotMatch(svg, /Roof|href=/);
  assert.match(key, /<details name="image-key" data-hotspot-note="4">/);
  assert.match(key, /4\. Roof &amp; wall/);
  assert.throws(() => renderAnnotationKey(compiled, 'bad"><script>'));
  assert.throws(() => renderAnnotationOverlay(compileApprovedAnnotations(approved, boundEntity), '320 onclick=', 180));
});
