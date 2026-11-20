import { admitSource } from './media.mjs';
import { generateScene } from './generate.mjs';
import { isId, isText, reviewKey, validateSpec } from './spec.mjs';
import { lesson } from './view.mjs';

// The overlay was authored against these exact bytes, not inferred from the filename or a title.
const earthriseHash = '24fd2a4f833534ca6741ed96d03b028ac1d8fda2cd129ded4d208535f541d4da';
const earthriseIdentity = 'Earthrise, Apollo 8 frame AS08-14-2383, reoriented view';

/** Files/CLI and host wrappers share this function. Options are host controls, not spec fields. */
export async function render(input, { source, imageHost, humanReview, filename, navigation = false } = {}) {
  const { spec, ...result } = validateSpec(input);
  const receipt = { version: 1, ...result, review: 'not-applicable' };
  if (!spec) return { receipt };
  receipt.id = spec.id;
  const stem = filename ?? spec.id;
  if (!isId(stem)) throw new Error('Expected a safe output identifier.');
  let artifact;
  if (result.route === 'sourced') {
    if (spec.assetId !== 'earthrise') receipt.media = { status: 'unsupported-asset', issue: 'No trusted annotation registered for this asset.' };
    else if (!source) receipt.media = { status: 'unavailable', issue: 'The host did not provide the checked local asset.' };
    else {
      const { artifact: admitted, ...media } = admitSource(source.manifest, source.bytes);
      receipt.media = admitted && (admitted.sha256 !== earthriseHash || media.provenance.id !== spec.assetId || media.provenance.identity !== earthriseIdentity)
        ? { status: 'rejected', issue: 'These bytes or identity do not match the authored overlay.' } : media;
      if (receipt.media.status === 'admitted') artifact = admitted;
    }
  }
  if (result.route === 'generated') {
    const { artifact: generated, ...media } = await generateScene(spec, imageHost);
    receipt.media = media;
    artifact = generated;
  }
  if (artifact) {
    const { bytes, ...metadata } = artifact;
    receipt.media.artifact = metadata;
  }
  if (result.route === 'text') receipt.presentation = 'text-better';
  else if (result.route === 'typed' || artifact) {
    receipt.reviewKey = reviewKey(spec, receipt.media);
    const approved = !receipt.media?.provenance?.simulation && humanReview?.status === 'approved' && humanReview.key === receipt.reviewKey && isText(humanReview.reviewer);
    receipt.review = approved ? 'approved' : 'unreviewed';
    if (approved) receipt.reviewer = humanReview.reviewer;
  }
  if (spec.objective === 'compare-counts') receipt.data = { unit: spec.unit, rows: spec.rows };
  if (spec.objective === 'adjust-volume') receipt.initialData = { greens: spec.greens, browns: spec.browns, total: spec.greens + spec.browns, unit: spec.mixtureUnit, coverDepth: spec.coverDepth, coverUnit: spec.coverUnit };
  const mediaName = artifact && `${stem}-${artifact.sha256.slice(0, 12)}.${artifact.mime === 'image/png' ? 'png' : 'jpg'}`;
  return { html: lesson(spec, receipt, stem, mediaName, navigation), receipt, ...(artifact ? { mediaFile: { name: mediaName, bytes: artifact.bytes } } : {}) };
}
