// Re-admit committed rasters with the original model responses; no provider
// modules imported here. The acquisition still checks bytes, size and rights.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { acquireGeneratedImage, acquireSourcedPhoto } from '../../src/catalog/images/evaluate.mjs';
import { LANDSCAPE_SIZE } from '../../src/catalog/images/contracts.mjs';
import { annotationIntents, bindPart } from './requests.mjs';

export async function replayAsset(slug, id = slug) {
  if (!/^[a-z][a-z0-9-]*$/.test(slug)) throw new Error('Invalid specimen slug');
  const dir = new URL(`assets/${slug}/`, import.meta.url);
  const record = JSON.parse(await readFile(new URL('record.json', dir), 'utf8'));
  const {file, request, attribution, width, height, mime, sha256, style} = record;
  if (!['image.jpg','image.png'].includes(file) || record.status !== 'show' || record.id !== slug || request.slug !== slug) throw new Error(`Invalid recorded specimen ${slug}`);
  const bytes = await readFile(new URL(file, dir));
  if (createHash('sha256').update(bytes).digest('hex') !== sha256 || record.verdicts.at(-1).sha256 !== sha256) throw new Error(`Changed specimen raster ${slug}`);
  const annotations = annotationIntents(request), input = {subject:request.subject, annotations, bindEntity:bindPart(request)};
  let round = 0;
  const host = {
    generationSize:LANDSCAPE_SIZE,
    search:async () => {
      const {licenceLabel: _, ...credit} = attribution;
      return {bytes, mime, sha256, size:{width,height,aspect:[width,height]}, attribution:credit};
    },
    generate:async () => ({bytes,mime}),
    evaluate:async ({bytes: _, ...context}) => {
      if (!isDeepStrictEqual(context, record.evaluation.context)) throw new Error('Recorded vision request does not match.');
      return record.evaluation.raw;
    },
    verifyOverlay:async ({marks, correctionAllowed}) => {
      const saved = record.overlays[round++];
      if (!saved || !isDeepStrictEqual({marks, correctionAllowed}, {marks:saved.marks, correctionAllowed:saved.correctionAllowed})) throw new Error('Recorded overlay request does not match.');
      return saved.raw;
    },
    recordVerdict:async () => {}, storeImage:async () => id,
  };
  const evaluated = request.lane === 'sourced' ? await acquireSourcedPhoto({...input,query:request.query},host) : await acquireGeneratedImage({...input,style},host);
  if (evaluated.status !== 'show' || !isDeepStrictEqual(evaluated.annotations, record.annotations) ||
      !isDeepStrictEqual(evaluated.verdicts.at(-1),record.verdicts.at(-1))) throw new Error(`Specimen failed replay: ${slug}`);
  return {record,evaluated};
}
