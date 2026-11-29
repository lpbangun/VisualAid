#!/usr/bin/env node
// Explicitly opt in to live provider calls. Never imported by an offline build.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { acquireGeneratedImage, acquireSourcedPhoto } from '../src/catalog/images/evaluate.mjs';
import { LANDSCAPE_SIZE } from '../src/catalog/images/contracts.mjs';
import { renderMarginAnnotations } from '../src/catalog/images/annotations.mjs';
import { requests, annotationIntents, bindPart, style } from '../examples/catalog-images/requests.mjs';
import { createCommonsSearch, generateWithCodex, judgeWithCodex, judgeOverlayWithCodex } from '../examples/catalog-images/adapters.mjs';

const [permission, ...args] = process.argv.slice(2);
const rejudge = args.includes('--rejudge');
const slugs = args.filter(s => s !== '--rejudge');
if (permission !== '--live' || slugs.some(slug => !requests.some(r => r.slug === slug))) {
  console.error('Usage: node scripts/catalog-image-assets.mjs --live [--rejudge] [asset-slug ...]');
  process.exit(2);
}
const selected = slugs.length ? requests.filter(r => slugs.includes(r.slug)) : requests;
const search = createCommonsSearch(), originals = createCommonsSearch({original:true});
const pinnedComparisons = new Map();
let searchQueue = Promise.resolve();
function queuedSearch(req, crop) {
  if (crop && pinnedComparisons.has(req.query)) return pinnedComparisons.get(req.query).then(candidate => cropped(candidate, crop));
  const pending = searchQueue.then(() => (crop ? originals : search)(req));
  searchQueue = pending.catch(() => {}).then(() => new Promise(resolve => setTimeout(resolve, 1200)));
  if (crop) pinnedComparisons.set(req.query, pending);
  return pending.then(candidate => cropped(candidate, crop));
}
let browser;
async function launch() {
  if (browser) return browser;
  return browser = (async () => {
    const modulePath = process.env.PLAYWRIGHT_MODULE ?? join(homedir(), 'projects/Absolute Learning/node_modules/playwright/index.mjs');
    const {chromium} = await import(pathToFileURL(modulePath));
    return chromium.launch();
  })();
}
async function cropped(candidate, crop) {
  if (!candidate || !crop) return candidate;
  const [x, y, width, height] = crop;
  const page = await (await launch()).newPage();
  try {
    const base64 = await page.evaluate(async ({source, x, y, width, height, size}) => {
      const img = new Image(); img.src = source; await img.decode();
      if (img.naturalWidth !== size.width || img.naturalHeight !== size.height ||
          x < 0 || y < 0 || x + width > size.width || y + height > size.height) throw new Error('Source crop is out of bounds.');
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, x, y, width, height, 0, 0, width, height);
      return canvas.toDataURL('image/png').split(',')[1];
    }, {source:`data:${candidate.mime};base64,${Buffer.from(candidate.bytes).toString('base64')}`, x, y, width, height, size:candidate.size});
    const bytes = Buffer.from(base64,'base64');
    return {...candidate, bytes, sha256:createHash('sha256').update(bytes).digest('hex'), mime:'image/png',
      size:{width,height,aspect:[width,height]}, attribution:{...candidate.attribution,
        licenceEvidence:`${candidate.attribution.licenceEvidence} One comparison panel cropped without scaling; original SHA-256: ${candidate.sha256}.`}};
  } finally { await page.close(); }
}
async function composite({bytes, mime, width, height, marks}) {
  await launch();
  const w = 740, h = height / width * w;
  const {svg, fullHeight, raster:r} = renderMarginAnnotations(marks, w, h, {outlines:marks.length >= 6});
  const page = await (await browser).newPage({deviceScaleFactor:2, viewport:{width:w, height:Math.ceil(fullHeight)}});
  try {
    await page.setContent(`<body style="margin:0"><img style="position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px" src="data:${mime};base64,${Buffer.from(bytes).toString('base64')}">${svg.replace('<svg ', '<svg style="position:absolute;top:0;left:0" ' )}</body>`);
    await page.locator('img').evaluate(img => img.decode());
    return {bytes:await page.screenshot(), raster:{x:r.x, y:r.y, width:r.w, height:r.h, plateWidth:w, plateHeight:fullHeight}};
  } finally { await page.close(); }
}

async function run(entry) {
  const {slug, lane, subject, query} = entry;
  const destination = new URL(`../examples/catalog-images/assets/${slug}/`, import.meta.url);
  let replay = null;
  if (rejudge) {
    try {
      const saved = JSON.parse(await readFile(new URL('record.json', destination), 'utf8'));
      const {file,mime,sha256,attribution,width,height} = saved;
      const bytes = await readFile(new URL(file,destination));
      if (createHash('sha256').update(bytes).digest('hex') !== sha256) throw new Error('Raster no longer matches recorded SHA-256.');
      replay = {bytes,mime};
      if (attribution) {
        const {licenceLabel:_,...credit} = attribution;
        Object.assign(replay,{sha256,attribution:credit,size:{width,height,aspect:[width,height]}});
      }
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  const runRequests = [], evaluations = [], overlays = [], verdicts = [], errors = [];
  let image;
  const annotations = annotationIntents(entry);
  async function logAdapter(name, fn, request) {
    try { return await fn(request); } catch (error) {
      errors.push({stage:name, reason:error.code === 'ENOENT' ? 'Expected provider executable or output file was unavailable.' : 'Provider failed or was unavailable.'});
      throw error;
    }
  }
  const host = {
    generationSize:LANDSCAPE_SIZE,
    search:async req => { runRequests.push(req); return replay ?? logAdapter('search', request => queuedSearch(request, entry.crop), req); },
    generate:async req => { runRequests.push(req); return replay && runRequests.length === 1 ? replay : logAdapter('generate', generateWithCodex, req); },
    evaluate:async req => {
      const {bytes, ...context} = req;
      const raw = await logAdapter('evaluate', input => judgeWithCodex(input, {detailed:annotations.length >= 6 || entry.mark === 'hotspot'}), req);
      evaluations.push({context, raw});
      return raw;
    },
    verifyOverlay:async req => {
      const {marks, subject, correctionAllowed} = req;
      const {bytes:compositeBytes, raster} = await composite(req);
      const raw = await logAdapter('verifyOverlay', judgeOverlayWithCodex, {composite:compositeBytes, raster, subject, marks, correctionAllowed});
      overlays.push({marks, correctionAllowed, raw});
      return raw;
    },
    recordVerdict:async verdict => { verdicts.push(verdict); },
    storeImage:async saved => { image = saved; return slug; },
  };
  const input = {subject, annotations, bindEntity:bindPart(entry)};
  const result = lane === 'sourced' ? await acquireSourcedPhoto({...input, query}, host) : await acquireGeneratedImage({...input, style}, host);
  const stored = result.status === 'show';
  await mkdir(destination, {recursive:true});
  const filename = stored ? `image.${image.mime === 'image/jpeg' ? 'jpg' : 'png'}` : null;
  if (stored) await writeFile(new URL(filename, destination), image.bytes);
  const record = {version:1, request:entry, status:result.status, provider:{raster:lane === 'sourced' ? 'Wikimedia Commons' : 'Codex built-in image generation', judge:'Codex vision'},
    ...(lane === 'generated' && {style, generationNote:'Generated illustration; not evidence.'}), runRequests, verdicts, errors, ...(replay && {rejudged:true}),
    ...(stored ? {file:filename, ...result.asset, annotations:result.annotations, dropped:result.dropped,
      evaluation:evaluations.at(-1), overlays:result.verdicts.at(-1).overlayRounds?.length ? overlays.slice(-result.verdicts.at(-1).overlayRounds.length) : []} : {reason:result.reason})};
  await writeFile(new URL(stored ? 'record.json' : 'failed.json', destination), JSON.stringify(record, null, 2) + '\n');
  console.log(slug, result.status, verdicts.map(v => Object.entries(v.checks).filter(([,c]) => c.status === 'fail').map(([id]) => id)), errors);
  return stored;
}

try {
  // Commons requests are spaced serially; bounded workers overlap vision calls.
  let next = 0, failed = false;
  await Promise.all(Array.from({length:Math.min(6, selected.length)}, async () => {
    while (next < selected.length) {
      const entry = selected[next++];
      try { if (!await run(entry)) failed = true; }
      catch (error) { failed = true; console.error(entry.slug, error.message); }
    }
  }));
  if (failed) process.exitCode = 1;
} finally { await (await browser)?.close(); }
