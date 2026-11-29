import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderMarginAnnotations } from '../../../src/catalog/images/annotations.mjs';
import { gutterLayout, segmentHitsBox, segmentsIntersect, boxesOverlap } from '../../../src/catalog/images/label-layout.mjs';

const slugs = ['leaf-anatomy','meter-anatomy','tower-bridge','bridge-hotspots','animal-cell','plant-cell','watershed','battery-circuit','volcano-section','heart-section','transformer-layers','reaction-model'];
function check({placed, skipped, raster}) {
  for (const a of placed) for (const b of placed) {
    assert.ok(!segmentHitsBox(a.segment, b.box), `${a.label} leader hits ${b.label}`);
    if (a === b) continue;
    assert.ok(!segmentsIntersect(a.segment, b.segment), `${a.label} and ${b.label} leaders intersect`);
    assert.ok(!boxesOverlap(a.box,b.box));
    if (a.edge === b.edge) assert.ok((a.projected-b.projected)*(a.pos-b.pos)>=0);
  }
  assert.ok(placed.every(p => p.segment[0][0] >= raster.x && p.segment[0][0] <= raster.x+raster.w));
  return placed.length + skipped.length;
}

test('verified dense specimens get deterministic, ordered gutter leaders that never cross leaders or label boxes', async () => {
  for (const slug of slugs) {
    const path = `../../../examples/catalog-images/assets/${slug}/record.json`;
    const data = JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
    if (!['tower-bridge','bridge-hotspots'].includes(slug)) assert.ok(data.annotations.length >= 6, slug);
    for (const width of [280,345,585,1100]) {
      const {layout} = renderMarginAnnotations(data.annotations,width,width*data.height/data.width,{outlines:true});
      assert.equal(check(layout), data.annotations.length);
      assert.deepEqual(layout,renderMarginAnnotations(data.annotations,width,width*data.height/data.width,{outlines:true}).layout);
      if (width>=585) assert.equal(layout.skipped.length,0,slug);
    }
  }
});

test('coincident anchors never force overlapping leaders; omitted labels are explicitly disclosed', () => {
  const marks = [{label:'First label',at:[.5,.5]},{label:'Other label',at:[.5,.5]}];
  const result = gutterLayout(marks,280,.64);
  assert.equal(check(result),2);
  assert.equal(result.placed.length,1);
  assert.equal(result.skipped.length,1);
});
