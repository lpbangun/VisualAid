import assert from 'node:assert/strict';
import test from 'node:test';
import { gutterLayout } from '../../src/catalog/images/label-layout.mjs';
import { createMountRuntime } from '../../src/catalog/runtime.mjs';

test('a region leader attaches at the nearest edge rather than its centre', () => {
  const geometry = {type:'box', x:.25, y:.25, width:.5, height:.5};
  const {raster, placed} = gutterLayout([{at:[.5,.5], label:'Example region', geometry}], 320, 1);
  const [mark] = placed;
  const [[x,y],[endX,endY]] = mark.segment;
  const x0 = raster.x + .25*raster.w, x1 = raster.x + .75*raster.w;
  const y0 = raster.y + .25*raster.h, y1 = raster.y + .75*raster.h;
  assert.equal(x, Math.max(x0, Math.min(x1,endX)));
  assert.equal(y, Math.max(y0, Math.min(y1,endY)));
  assert.ok([x0,x1].includes(x) || [y0,y1].includes(y));
});

test('the host motion preference reaches even scene mounts without a motion requirement', () => {
  const entries = new Map([['system-3d', {requires:['render.interact','render.webgl'], module:{
    mount(_root, _spec, runtime) {
      assert.equal(runtime.reducedMotion, true);
      return () => {};
    },
  }}]]);
  const runtime = createMountRuntime({entries, capabilities:['render.interact','render.webgl'], reducedMotion:true});
  assert.equal(typeof runtime.mountKind('system-3d', {}, {}), 'function');
});
