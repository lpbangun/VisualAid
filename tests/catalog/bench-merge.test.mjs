import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { render } from '../../src/catalog/index.mjs';
import { loadCell, readJSON, root } from '../../scripts/bench/run.mjs';

async function specimen(id, slot) {
  const cell = await loadCell(id);
  const run = await readJSON(join(root, 'out', 'claude-r2', id, 'run.json'));
  const result = cell.host.compile(run.slots[slot - 1].at(-1).proposal);
  assert.ok(result.ok);
  return render(result);
}

test('playback keeps the same XY ticks and plot origin in each frame', async () => {
  const html = await specimen('arithmetic/university', 3);
  const axes = [...html.matchAll(/<g class="va-axis"[^>]*>[\s\S]*?<\/g>/g)].map(m => m[0]);
  assert.equal(axes.length, 12, 'two axes for each layout and each frame');
  assert.deepEqual(axes.slice(0, 6), axes.slice(6));
});

test('tight slope paths retain all readings and key headings that would collide', async () => {
  const html = await specimen('computer-science/university', 3);
  const phone = html.slice(html.indexOf('class="q-narrow"'), html.indexOf('class="q-wide"'));
  assert.equal([...phone.matchAll(/class="q-trace"/g)].length, 4, 'distinct paths');
  assert.equal([...phone.matchAll(/data-va-datum=/g)].length, 12, 'each before/after reading stays inspectable');
  assert.match(phone, /1 · Naive recursive computations\s+\/\s+2 · Memoized computations, not calls/);
  assert.match(phone, /Some paths share an endpoint or overlap/);
});

test('compact staged SVG leaves authored anchors in the same coordinate space', async () => {
  const html = await specimen('computer-science/secondary', 1);
  const crop = /viewBox="0 (\d+) 480 (\d+)"/.exec(html);
  assert.ok(crop);
  assert.ok(Number(crop[1]) > 0 && Number(crop[2]) < 160);
  assert.match(html, /data-va-datum=/);
});
