import { strict as assert } from 'node:assert';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserAssets, composeAid, prepareImageRequest, renderAid } from '@visualaid/core';
import { cases } from './cases.mjs';
import { buildReader } from './al-reader.mjs';

const root = fileURLToPath(new URL('./site/', import.meta.url));
const fixture = file => readFile(new URL(`./fixtures/${file}`, import.meta.url));
const manifest = JSON.parse(await fixture('earthrise.json'));
const [earth, art] = await Promise.all([fixture('earthrise.jpg'), fixture('observatory.png')]);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = x => JSON.stringify(x, null, 2) + '\n';
const emit = (name, contents) => writeFile(join(root, name), contents);
const csp = "default-src 'none'; img-src 'self' file:; style-src 'self' file:; script-src 'self' file:; base-uri 'none'; form-action 'none'; object-src 'none'";
const doc = (title, body, skin = 'field-notes') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${esc(title)} · VisualAid</title><link rel="stylesheet" href="host.css"><link rel="stylesheet" href="visualaid.css"><script defer src="visualaid.js"></script><script defer src="host.js"></script></head><body class="${skin}"><header class="mast"><a href="index.html">VisualAid <span> / </span> Field notes</a><span>Offline reader fixture · v1</span></header><main>${body}</main><footer>Local inspection only. No lesson, progress or grades are sent to another service.</footer></body></html>\n`;
const outcomeLabel = { visual: 'Visual aid', text: 'Text alternative', 'no-fit': 'No suitable aid', invalid: 'Input not accepted' };

await mkdir(join(root, 'media'), { recursive: true });
for (const [name, asset] of Object.entries({ 'visualaid.css': browserAssets.style, 'visualaid.js': browserAssets.runtime, 'host.css': new URL('./host.css', import.meta.url), 'host.js': new URL('./host.js', import.meta.url) })) {
  await copyFile(new URL(asset), join(root, name));
}
const extra = process.argv[2] ? [{ name: 'your-lesson', category: 'Caller-supplied', ...JSON.parse(await readFile(process.argv[2], 'utf8')), custom: true }]
  .map(({ input, layout, custom }) => ({ name: 'your-lesson', category: 'Caller-supplied', custom, input, layout })) : [];
const listing = [];
const examples = new Map();
for (const { name, category, input, layout, mode, custom } of [...cases, ...extra]) {
  let calls = 0;
  const host = {};
  if (mode === 'photo' || mode === 'bad-rights') {
    const m = structuredClone(manifest);
    if (mode === 'bad-rights') delete m.displayRights;
    host.sources = new Map([['earthrise', { manifest: m, bytes: earth }]]);
  } else if (mode) {
    const request = prepareImageRequest(input);
    const route = 'simulated', id = 'offline-art';
    host.image = {
      route: mode === 'disabled' ? 'disabled' : route,
      capability: { status: ['unverified', 'unavailable'].includes(mode) ? mode : 'verified', adapterId: id },
      ...(mode === 'unauthorized' ? {} : { authorization: { route, adapterId: id, sceneId: request.sceneId } }),
      adapter: { id, route, async request(r) {
        calls++;
        assert.deepEqual(r, request);
        return { bytes: art, mime: 'image/png', provenance: { requestId: 'local-observatory-art', model: 'none: pre-made fixture' }, usage: { imageCount: 1 } };
      } },
    };
  }
  const result = await composeAid(input, { layout, host });
  if (!custom) examples.set(name, result);
  if (!custom) {
    assert.equal(calls, Number(mode === 'simulated'), `Unexpected adapter dispatch: ${name}`);
    assert.notEqual(result.outcome, 'invalid', result.receipt.reason);
    if (mode === 'simulated') assert.equal(result.receipt.media.status, 'ingested');
  }
  const rendering = result.artifact ? renderAid(result, { instanceId: name, assetDirectory: 'media' }) : null;
  for (const { name, bytes } of rendering?.media ?? []) await emit(`media/${name}`, bytes);
  const lesson = input?.lesson ?? {};
  const title = typeof lesson.title === 'string' ? lesson.title : 'Caller-supplied lesson';
  const { reason, timing, support } = result.receipt;
  const withheldHint = support?.hints.some(h => h.reason === 'unverified-source');
  const status = outcomeLabel[result.outcome];
  const system = result.receipt.media;
  listing.push({ name, category, title, status });
  const timingText = { 'at-point-of-use': 'Offer when the learner reaches this task.', 'before-explanation': 'Offer after presenting the task, before giving the explanation.', 'when-needed': 'Keep at hand where this wording is needed.' };
  await emit(`${name}.html`, doc(title, `<a class="back" href="index.html">← All lessons</a><article class="lesson"><header class="lesson-intro"><p class="eyebrow">${esc(category)}</p><h1>${esc(title)}</h1>${typeof lesson.context === 'string' ? `<p class="context">${esc(lesson.context)}</p>` : ''}</header>
${typeof lesson.objective === 'string' ? `<div class="objective"><strong>Learning objective</strong> ${esc(lesson.objective)}</div>` : ''}
${rendering ? `<details class="host-slot"><summary>Open optional lesson aid</summary><div class="slot-body"><h2>Lesson aid</h2>${rendering.html}</div></details>` : `<div class="empty"><h2>${status}</h2><p>${esc(reason)}</p><p>Continue with the original lesson. Nothing has been inserted.</p></div>`}
<aside class="decision"><h2>Why this route?</h2><p><strong>${status}.</strong> ${esc(reason)}</p>${system ? `<p>Media: <b>${esc(system.status)}</b>${'called' in system ? ` · adapter called: <b>${system.called ? 'yes' : 'no'}</b>` : ''}.</p>` : ''}
${timing ? `<p><strong>Suggested timing, not a requirement:</strong> ${esc(timingText[timing.suggestedWhen])} ${esc(timing.basis)}</p>` : ''}
${withheldHint ? '<p><strong>Hint withheld:</strong> An optional hint has an unverified source. The host can check the source before offering it.</p>' : ''}
<details><summary>Inspect the host input and result</summary><ul><li><a href="${name}.input.json">Lesson intent${layout ? ' and declarative layout' : ''}</a></li><li><a href="${name}.result.json">Typed artifact and decision receipt</a></li></ul></details></aside></article>`));
  await emit(`${name}.input.json`, json({ input, ...(layout ? { layout } : {}) }));
  await emit(`${name}.result.json`, json(result));
}
const groups = [['Read the evidence', ['field-log', 'trays', 'earthrise', 'observatory']], ['Change the host input', ['field-log-prior', 'trays-updated', 'trays-text']], ['Inspect safeguards', listing.map(c => c.name).filter(n => /-(?:unverified|disabled|unavailable|unauthorized)$/.test(n) || ['workshop-rule', 'match-footage', 'your-lesson'].includes(n))]];
await buildReader({ composeAid, renderAid, doc, esc, emit, json, examples });
await emit('index.html', doc('A field guide to lesson aids', `<header class="intro"><p class="eyebrow">VisualAid · Local inspection</p><h1>What does this lesson need?</h1><p class="context">Inspect the same library a lesson host imports. See why a chart, a real photograph, an illustration, words or no aid fits a particular task. In each lesson, the host leaves the aid optional.</p><p><a href="al-reader.html">Open the separate Absolute Learning–shaped reader fixture</a></p></header>
${groups.map(([title, ids]) => `<section class="guide"><h2>${title}</h2><ol>${ids.map(id => listing.find(c => c.name === id)).map(c => `<li><a href="${c.name}.html"><span class="entry-type">${esc(c.category)}</span><strong>${esc(c.title)}</strong><span class="entry-status">${esc(c.status)}</span><span aria-hidden="true">↗</span></a></li>`).join('')}</ol></section>`).join('')}`));
console.log(`Packaged consumer built ${listing.length} offline inspection cases: ${join(root, 'index.html')}`);
