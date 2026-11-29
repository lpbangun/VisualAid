import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bindingContext } from '../../src/catalog/bind.mjs';
import { readAssets } from '../../src/explainer/v2/images.mjs';

const bytes = readFileSync(new URL('../../fixtures/observatory.png', import.meta.url));
const sha256 = createHash('sha256').update(bytes).digest('hex');
const sourceUrl = 'https://example.test/local-fixture'; // Manifest pointers only: the test uses local bytes.
const id = 'building';
const evidence = 'Test fixture, not a real admission decision.';
const manifest = { version: 1, id, identity: 'Test observatory', identityEvidence: evidence, creator: 'Test fixture',
  sourceUrl, bytesUrl: `${sourceUrl}/bytes`, attribution: 'Local observatory fixture', mime: 'image/png', sha256,
  displayRights: { basis: 'CC0-1.0', evidenceUrl: sourceUrl, evidence, checkedOn: '2026-01-01' }, aiUse: 'not-assessed' };
const rights = { display: { status: 'allow', evidence }, adaptation: { status: 'allow', evidence }, modelIngestion: { status: 'deny' } };
const task = { id: 'photo', need: 'photo', asset: id, keep: { entities: [], relationships: [], claims: [] } };
const bind = media => bindingContext({ b: { task }, media });

test('raster bindings require local admission, display and exact adaptation basis', () => {
  const admitted = readAssets([{ id, kind: 'photo', rights, manifest, bytes }]);
  const binding = bind(admitted);
  const ref = binding.ctx.asset(id, '/fields/asset', { kind: 'photo' });
  assert.ok(ref);
  assert.equal(ref.basis.sha256, sha256);
  assert.equal(ref.provenance.attribution, manifest.attribution);
  assert.equal('bytes' in ref, false);
  assert.doesNotThrow(binding.checkAssets);
  assert.deepEqual(binding.rasterRefs(), [ref]);
  assert.deepEqual(binding.bindings().assets, [id]);

  const adapted = bind(admitted);
  assert.ok(adapted.ctx.asset(id, '/fields/asset', { basis: ref.basis, adapt: true }));
  const altered = bind(admitted);
  assert.equal(altered.ctx.asset(id, '/fields/asset', { basis: { ...ref.basis, width: ref.basis.width + 1 }, adapt: true }), null);
  assert.throws(altered.checkAssets, e => e.issue.code === 'asset-basis-mismatch');
  const blocked = bind(readAssets([{ id, kind: 'photo', rights: { ...rights, display: { status: 'deny' } }, manifest, bytes }]));
  assert.equal(blocked.ctx.asset(id, '/fields/asset'), null);
  assert.throws(blocked.checkAssets, e => e.issue.code === 'rights-deny');
  const absent = bind(new Map());
  assert.equal(absent.ctx.asset(id, '/fields/asset'), null);
  assert.doesNotThrow(absent.checkKeep); // A capability fallback can still retain the source-bound alt.
  assert.throws(absent.checkAssets, e => e.issue.code === 'asset-unavailable');
});
