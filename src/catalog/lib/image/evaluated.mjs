import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { MAX_ANNOTATIONS } from '../../images/contracts.mjs';
import { creditText, entityLine, geometryEvidence, picture, sourceFields } from './media.mjs';

export const evaluatedSchema = annotated => object({ ...sourceFields, parts: list(identifier, 1, MAX_ANNOTATIONS),
  links: list(identifier, 0, 24), ...(annotated && { annotations: list(object({ entity: identifier,
    type: { type: 'string', enum: ['pin', 'region', 'callout'] } }), 1, MAX_ANNOTATIONS) }) });

export function compileEvaluated(fields, ctx, lane) {
  const description = ctx.claim(fields.description, '/fields/description');
  const parts = fields.parts.map((id, i) => ctx.entity(id, `/fields/parts/${i}`));
  const partsById = new Map(parts.map(part => [part.id, part]));
  const links = fields.links.map((id, i) => {
    const path = `/fields/links/${i}`;
    const r = ctx.relation(id, path);
    requireAt(partsById.has(r.from) && partsById.has(r.to), path, 'Both ends of a relation must be selected as parts.');
    return { id, kind: r.kind, text: r.text };
  });
  const intents = fields.annotations ?? [];
  const seen = new Set();
  intents.forEach(({ entity }, i) => {
    requireAt(partsById.has(entity) && !seen.has(entity), `/fields/annotations/${i}/entity`, 'Select one mark per named part.');
    seen.add(entity);
  });
  const ref = ctx.asset(fields.asset, '/fields/asset', { kind: lane === 'generated' ? 'illustration' : 'photo' });
  // Evaluation metadata is set only by the trusted image host. A legacy photo
  // admission (even of the right kind) is not a sourced acquisition verdict.
  const evaluation = ref?.provenance.evaluation;
  requireAt(!ref || evaluation?.lane === lane && evaluation.sha256 === ref.basis.sha256,
    '/fields/asset', 'Use the catalog image host to acquire and evaluate this raster.', { code: 'image-not-evaluated' });
  requireAt(!evaluation || evaluation.subject.parts.length === parts.length && evaluation.subject.parts.every(p => partsById.has(p.id)),
    '/fields/parts', 'Use the source part selection evaluated for this raster.', { code: 'subject-parts-mismatch' });
  const media = picture(ref, lane);
  const annotations = [];
  if (evaluation) {
    requireAt(evaluation.marks.length === intents.length && evaluation.marks.every(({ type, entity }, i) =>
      type === intents[i].type && entity === intents[i].entity), '/fields/annotations', 'Use the annotation selection evaluated for this raster.');
    evaluation.marks.forEach(({ type, entity, geometry }, i) => {
      if (geometry) annotations.push({ type, number: i + 1, entity: partsById.get(entity), geometry });
    });
  }
  const diagnostics = evaluation && annotations.length < intents.length ? [{ code: 'annotation-unlocated', path: '/fields/annotations', severity: 'warning',
    message: 'Some requested marks could not be located. Their source descriptions remain in the text alternative.', repair: 'Use the numbered key and text alternative or request another illustration.' }] : [];
  return { spec: { media, description, parts, annotations, links }, alt: [paragraph(description), items(parts.map(entityLine), false),
    ...(links.length ? [items(links.map(link => link.text), false)] : []), ...(media ? [paragraph(creditText(media))] : []), ...geometryEvidence(annotations)], diagnostics };
}

// A keyed layout shows connections, not containment or relative elevation.
// Spatial relationships that need measured placement stay in the original alt.
export const schematicFallback = ({ parts, description }, spec) => ({
  parts: parts.map(entity => ({ entity })), notes: [description],
  relations: spec.links.filter(({ kind }) => kind === 'flow' || kind === 'linked').map(({ id }) => id),
});
