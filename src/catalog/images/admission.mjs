import { readAssets } from '../../explainer/v2/images.mjs';
import { readImageAdmission } from './evaluate.mjs';

export const imageLane = kind => kind === 'sourced-photo' ? 'sourced' :
  ['generated-illustration', 'annotated-illustration'].includes(kind) ? 'generated' : null;

export function readCatalogAssets(entries) {
  if (!Array.isArray(entries) || entries.length > 16) throw new TypeError('Supply up to sixteen local asset inputs.');
  const evaluated = entries.filter(entry => entry && Object.hasOwn(entry, 'evaluated'));
  const media = readAssets(entries.filter(entry => !evaluated.includes(entry)));
  for (const entry of evaluated) {
    const lesson = Object.hasOwn(entry, 'lesson') && entry.lesson === true;
    if (Reflect.ownKeys(entry).length !== (lesson ? 2 : 1)) throw new TypeError('An evaluated asset takes its live acquisition handle and optional lesson approval.');
    const { id, lane, bytes, width, height, sha256, mime, attribution, marks, subject, verdict } = readImageAdmission(entry.evaluated);
    const key = `${lane}:${id}`;
    if (media.has(key)) throw new TypeError('Duplicate evaluated raster in this lane.');
    // Evaluated marks are separate overlays from the judge, not permission to
    // crop or otherwise modify the underlying raster.
    media.set(key, { id, lane, bytes: Buffer.from(bytes), status: 'admitted', kind: lane === 'sourced' ? 'photo' : 'illustration',
      rights: { display: { status: 'allow' }, adaptation: { status: 'deny' }, modelIngestion: { status: 'deny' } },
      basis: { width, height, sha256, mime }, provenance: { evaluation: { lane, sha256, marks, subject, verdict },
        ...(attribution && { identity:attribution.title, creator:attribution.creator, sourceUrl:attribution.sourceUrl,
          displayRights:{ label:attribution.licenceLabel, evidenceUrl:attribution.licenceUrl } }) } });
    if (lesson) {
      if (lane !== 'sourced' || media.has(id)) throw new TypeError('Only a distinct sourced photo may be approved as lesson material.');
      const original = media.get(key);
      media.set(id, { ...original, rights:{...original.rights, adaptation:{status:'allow'}},
        provenance:{...original.provenance, lessonSource:true} });
    }
  }
  return media;
}
