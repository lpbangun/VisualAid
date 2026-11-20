import { readFile } from 'node:fs/promises';
export const local = relative => new URL(`../${relative}`, import.meta.url);
export const jsonFile = async path => JSON.parse(await readFile(path, 'utf8'));
export const example = id => jsonFile(local(`examples/${id}.json`));
export async function photoFixture() {
  return { manifest: await jsonFile(local('fixtures/earthrise.json')), bytes: await readFile(local('fixtures/earthrise.jpg')) };
}

/** The only adapter shipped is offline and returns pre-made, hand-authored artwork. */
export function simulatedHost(mode = 'simulated') {
  const adapter = {
    id: 'offline-fixture', route: 'simulated',
    async request() {
      return { bytes: await readFile(local('fixtures/observatory.png')), mime: 'image/png', provenance: { requestId: 'local-fixture-v1', model: 'none: hand-authored artwork' }, usage: { imageCount: 1 } };
    },
  };
  return {
    route: mode === 'disabled' ? 'disabled' : 'simulated',
    capability: { status: mode === 'unavailable' ? 'unavailable' : mode === 'unverified' ? 'unverified' : 'verified', adapterId: adapter.id },
    ...(mode === 'no-consent' ? {} : { authorization: { route: 'simulated', adapterId: adapter.id, sceneId: 'hill-observatory' } }),
    adapter,
  };
}
