import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { hueById, tokens } from '../../tokens.mjs';
import { compileGrid as compileCellGrid, schema as cellGridSchema } from '../../kinds/structure/cell-grid.mjs';
import { compileApprovedAnnotations, numberedTextKey, renderMarginAnnotations } from '../../images/annotations.mjs';

const int = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
const fraction = { type: 'number', minimum: 0, maximum: 1 };
const xy = list(fraction, 2, 2, false);
const basis = object({ sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' }, width: int(1, 8192), height: int(1, 8192) });
const geometry = object({ at: xy, box: list(fraction, 4, 4, false), polygon: list(xy, 3, 32) }, []);
const intent = types => ({ type: 'string', enum: types });
export const sourceFields = { asset: identifier, description: identifier };
export const photoSchema = object(sourceFields);
export const annotationSchema = hotspot => object({ ...sourceFields, basis,
  annotations: list(object({ type: intent(hotspot ? ['hotspot'] : ['pin', 'region', 'callout']), entity: identifier, geometry }, ['type','entity']), 1, 12) });

export const imageFramesSchema = (min, max, linked = false) => object({
  frames: list(object({ asset: identifier, entity: identifier }), min, max),
  ...(linked ? { links: list(identifier, min - 1, max - 1) } : { comparison: identifier }),
});
export const gridSchema = object({ ...sourceFields, basis, rows: int(1, 8), columns: int(1, 8),
  cells: list(object({ row: int(1, 8), column: int(1, 8), entity: identifier }), 1, 32),
  patchMap: object({ matrix: identifier, dataset: cellGridSchema.properties.dataset, columns: cellGridSchema.properties.columns, states: cellGridSchema.properties.states }, ['states']) }, [...Object.keys(sourceFields), 'basis', 'rows', 'columns']);

export const picture = (ref, lane = ref?.kind === 'illustration' ? 'generated' : 'source') => ref && ({ id: ref.id, width: ref.basis.width, height: ref.basis.height, lane,
  ...(lane === 'generated' ? {} : { credit: { creator: ref.provenance.creator, licence: ref.provenance.displayRights.label, source: ref.provenance.sourceUrl,
    ...(ref.provenance.evaluation && {title:ref.provenance.identity, licenceUrl:ref.provenance.displayRights.evidenceUrl}) } }),
});
const label = { source: 'Source photo', sourced: 'Found for this passage', generated: 'Generated illustration' };
const policy = media => media.lane === 'generated' ? 'Generated illustration · not evidence' : label[media.lane];
export function creditText(media) {
  if (!media) return null;
  const { credit } = media;
  return credit ? `${policy(media)}. ${credit.title ? `${credit.title}. ` : ''}Creator: ${credit.creator}. Licence: ${credit.licence}${credit.licenceUrl ? ` (${credit.licenceUrl})` : ''}. Source: ${credit.source}` : `${policy(media)}.`;
}
export function creditLine(media) {
  const { credit } = media;
  // Credit is host provenance, not a writer URL. It remains readable offline.
  return `<div class="va-img-credit"><span class="va-img-lane">${policy(media)}</span>${credit ?
    `<span><bdi>${escape(credit.creator)}</bdi> · ${credit.licenceUrl ? `<a href="${escape(credit.licenceUrl)}">${escape(credit.licence)}</a>` : `<bdi>${escape(credit.licence)}</bdi>`} · <a href="${escape(credit.source)}"${credit.title ? ` aria-label="Source: ${escape(credit.title)}"` : ''}>Source</a></span>` : ''}</div>`;
}
export const rasterImage = (media, raster) => `<img src="${escape(raster(media.id))}" width="${media.width}" height="${media.height}" alt="" decoding="async">`;
const displayWidth = media => media.width >= 1200 ? Math.floor(media.width / 2) : media.width;
export const canvas = (media, raster, ink = '') => `<div class="va-img-canvas" dir="ltr" style="--va-img-limit:${displayWidth(media)}px">${rasterImage(media, raster)}${ink}</div>`;
const finish = (spec, alt, diagnostics = []) => ({ spec, alt, diagnostics });
const alignment = 'The divider reveals portions of the two views. It does not show an intermediate state.';
export const entityLine = ({ label, description }) => `${label} — ${description}`;
const keyLine = ({ number, label, description, position, type }) => `${number}. ${label} (${type}) — ${description} ${position}`;
const geometryEvidence = annotations => annotations?.length ? [items(numberedTextKey(annotations).map(keyLine), false)] : [];

// Facts belong to the author's source alternative; credit and positions belong
// to the rendered form. Never describe the discarded pixels on a fallback.
export function imagePresentation(kind, spec) {
  if (spec.media?.lane) return [paragraph(creditText(spec.media)), ...geometryEvidence(spec.annotations)];
  if (['parameter-probe', 'small-multiples', 'playback', 'predict-reveal'].includes(kind)) {
    return (spec.panels ?? [spec.view]).flatMap(child => {
      const blocks = imagePresentation(child.kind, child.spec);
      return blocks.length && child.label ? [paragraph(child.label), ...blocks] : blocks;
    });
  }
  if (!['image-pair', 'before-after', 'image-sequence'].includes(kind)) return [];
  const credits = spec.frames.flatMap(({ label, media }) => media ? [`${label}: ${creditText(media)}`] : []);
  return [...(kind === 'before-after' && credits.length === 2 ? [paragraph(alignment)] : []),
    ...(credits.length ? [items(credits)] : [])];
}

export function compilePhoto(fields, ctx, annotated = false, allowIllustration = annotated) {
  const description = ctx.claim(fields.description, '/fields/description');
  const ref = ctx.asset(fields.asset, '/fields/asset', { ...(!allowIllustration && {kind:'photo'}), ...(annotated && { adapt: true, basis: fields.basis }) });
  const evaluated = ref?.kind === 'illustration' ? ref.provenance.evaluation : null;
  requireAt(ref?.kind !== 'illustration' || evaluated?.lane === 'generated', '/fields/asset', 'Use an evaluated generated illustration for this photo-based form.');
  const media = picture(ref);
  if (!annotated) return finish({ media, description }, [paragraph(description)]);
  const seen = new Set(), byId = new Map();
  const approved = fields.annotations.map(({ type, entity, geometry: g }, i) => {
    const path = `/fields/annotations/${i}`;
    requireAt(!seen.has(entity), `${path}/entity`, 'Use one annotation per entity.');
    seen.add(entity); byId.set(entity, ctx.entity(entity, `${path}/entity`));
    if (evaluated || !g && !ref) {
      requireAt(!g, `${path}/geometry`, 'Illustration locations come from the evaluation, not the proposal.');
      if (!evaluated) return null;
      const located = evaluated.marks.find(m=>m.entity===entity);
      requireAt(located && (located.type === type || (type === 'callout' && located.type === 'hotspot') || (type === 'hotspot' && located.type === 'callout' && located.geometry && located.geometry.type !== 'point')), `${path}/entity`, 'Choose a part verified for this annotation type.');
      return located.geometry && {type, entity, geometry:located.geometry};
    }
    requireAt(g && Object.keys(g).length === 1, `${path}/geometry`, 'Choose exactly one point, box or polygon.');
    const geometry = g.at ? { type: 'point', at: g.at } : g.polygon ? { type: 'polygon', points: g.polygon } :
      { type: 'box', x: g.box[0], y: g.box[1], width: g.box[2], height: g.box[3] };
    const mark = { type, entity, geometry };
    try { compileApprovedAnnotations([mark], id => byId.get(id)); } catch {
      requireAt(false, `${path}/geometry`, 'Use a valid in-frame geometry for this mark and a concise entity label and description.', { code: 'annotation-geometry' });
    }
    return mark;
  });
  const annotations = compileApprovedAnnotations(approved.filter(Boolean), id => byId.get(id));
  return finish({ media, description, annotations }, [paragraph(description), items([...byId.values()].map(entityLine), false)]);
}

import { tickStrip } from '../presentation.mjs';

const overlayTokens = new Map([
  [tokens.ink.ink, '--va-ink'], [tokens.surfaces.paper, '--va-paper'],
  ...['mark', 'ink', 'tint'].map(step => [hueById.amber[step], `--va-hue-${step}`]),
]);
export function renderPhoto({ media, description, annotations }, { raster }, interactive = false) {
  const ratio = media.height / media.width;
  const widths = [280, 345, 420, 500, 585, 690, 815, 975, 1100];
  const key = annotations?.length ? numberedTextKey(annotations).map(k => `<li data-va-part="${k.entity}" data-va-note>` +
    (interactive ? `<details data-hotspot-note="${k.number}"><summary class="va-button">${escape(k.label)}</summary><p>${escape(k.description)}</p></details>` :
      `<strong tabindex="0">${escape(k.label)}</strong><p>${escape(k.description)}</p>`) + '</li>').join('') : '';
  const art = rasterImage(media, raster);
  const overlays = annotations?.length ? widths.map((width, size) => {
    const cap = displayWidth(media) * width / (widths[size+1] ?? 1280);
    // Repeat the same specimen with fewer labels per panel on phones rather
    // than reducing the view of the part to a tiny central patch.
    const groups = width < 365 && annotations.length >= 6 ? Array.from({length:Math.ceil(annotations.length/4)},(_,i)=>annotations.slice(i*4,(i+1)*4)) : [annotations];
    const panels = groups.map((group,index) => {
      const {svg, raster:r, fullHeight, missing} = renderMarginAnnotations(group, width, ratio * width,
        {outlines:true, heightLimit:ratio>1.06 && width>420 ? 520 : Infinity, widthLimit:cap});
      const percent = n => `${100*n/width}%`;
      const ink = svg.replace(/"(#[a-f\d]{6})"/gi, (raw, hex) => overlayTokens.has(hex) ? `"var(${overlayTokens.get(hex)})"` : raw);
      return `${groups.length > 1 ? `<p class="va-img-panel-label">Parts · view ${index+1} of ${groups.length}</p>` : ''}<div class="va-img-annotated" style="--va-img-offset:${percent(r.y)};--va-img-x:${percent(r.x)};--va-img-width:${percent(r.w)};--va-img-depth:${percent(fullHeight)}">${art}${ink}</div>${missing}`;
    }).join('');
    return `<div class="va-img-overlay-${size}">${panels}</div>`;
  }).join('') : '';
  const figure = overlays ? `<div class="va-img-annotation-stage" dir="ltr">${overlays}${interactive ? '<div class="va-img-part-detail" data-va-detail hidden></div>' : ''}</div>` : canvas(media, raster);
  return `<div class="va-img-plate" style="--va-img-limit:${overlays ? 1300 : Math.min(displayWidth(media), ratio > 1.06 ? 460 : Infinity)}px">${figure}${creditLine(media)}` +
    `<p class="va-img-description">${escape(description)}</p>${key ? `<div class="va-img-key" data-va-img-key><ul role="list">${key}</ul></div>` : ''}</div>`;
}

export function compileFrames({ frames, comparison, links }, ctx, aligned = false) {
  const used = new Set(), assetIds = new Set();
  const spec = { frames: frames.map(({ asset, entity }, i) => {
    const path = `/fields/frames/${i}`;
    requireAt(!used.has(entity) && !assetIds.has(asset), path, 'Use a distinct image and entity for each frame.');
    const frame = ctx.entity(entity, `${path}/entity`);
    used.add(entity); assetIds.add(asset);
    const ref = ctx.asset(asset, `${path}/asset`, links ? {} : {kind:'photo'});
    requireAt(ref?.kind !== 'illustration' || ref.provenance.evaluation?.lane === 'generated', `${path}/asset`, 'Use a verified generated illustration in the sequence.');
    return { ...frame, media: picture(ref) };
  }) };
  if (aligned && spec.frames.every(frame => frame.media)) {
    const [a, b] = spec.frames.map(frame => frame.media);
    requireAt(a.width * b.height === b.width * a.height, '/fields/frames/1/asset', 'The two aligned frames must have the same aspect ratio. Use an image pair for different frames.', { code: 'frame-aspect' });
  }
  if (links) {
    requireAt(links.length === frames.length - 1, '/fields/links', 'Supply one transition per adjacent pair.');
    spec.transitions = links.map((id, i) => {
      const path = `/fields/links/${i}`;
      const relation = ctx.relation(id, path);
      requireAt(relation.kind === 'flow' && relation.from === frames[i].entity && relation.to === frames[i + 1].entity, path, 'Use the source relation for this ordered pair.');
      return relation.text;
    });
  } else spec.comparison = ctx.claim(comparison, '/fields/comparison');
  return finish(spec, [...(comparison ? [paragraph(spec.comparison)] : []),
    items(spec.frames.map((frame, i) => [entityLine(frame), spec.transitions?.[i]].filter(Boolean).join(' ')))]);
}

export function renderFrames(spec, { raster }, mode) {
  const sequence = mode === 'sequence';
  const staticView = `<ol class="va-img-strip ${sequence ? 'va-img-sequence' : 'va-img-pair'}" data-img-strip role="list">${spec.frames.map((frame, i) => `<li>
    <div class="va-img-frame-head"><span aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><strong><bdi>${escape(frame.label)}</bdi></strong></div>
    ${canvas(frame.media, raster)}${creditLine(frame.media)}<p>${escape(frame.description)}</p>${sequence && spec.transitions[i] ? `<p class="va-img-next">${escape(spec.transitions[i])}</p>` : ''}</li>`).join('')}</ol>`;
  let interactive = '';
  if (mode === 'compare') {
    const [before, after] = spec.frames;
    interactive = `<div data-img-compare hidden><div class="va-img-split-labels"><bdi>${escape(before.label)}</bdi><bdi>${escape(after.label)}</bdi></div>
      <div class="va-img-split" dir="ltr" style="--va-img-limit:${Math.min(displayWidth(before.media),displayWidth(after.media))}px">${rasterImage(after.media, raster)}<div class="va-img-reveal">${rasterImage(before.media, raster)}</div><div class="va-img-divider" aria-hidden="true"></div></div>
      <label class="va-img-slider va-slider"><span>Image divider <output aria-hidden="true">50%</output></span><input type="range" min="0" max="100" value="50" step="1" dir="ltr" aria-label="Image divider">${tickStrip(['0%', '50%', '100%'])}</label>
      <div class="va-img-split-credits">${spec.frames.map(f => `<div>${creditLine(f.media)}<p>${escape(f.description)}</p></div>`).join('')}</div></div>`;
  }
  return `${staticView}${interactive}${spec.comparison ? `<p class="va-img-description">${escape(spec.comparison)}</p>` : ''}`;
}

export function compileGrid(fields, ctx) {
  const { rows, columns, cells = [] } = fields;
  const { spec: { media, description }, alt } = compilePhoto(fields, { ...ctx,
    asset: (id, path, opts) => ctx.asset(id, path, { ...opts, adapt: true, basis: fields.basis }) }, false, true);
  requireAt(rows * columns >= 2, '/fields/columns', 'Split the image into at least two tiles.');
  const seen = new Set();
  const key = cells.map(({ row, column, entity }, i) => {
    const path = `/fields/cells/${i}`;
    requireAt(row <= rows && column <= columns, path, 'The tile must be inside the grid.');
    const index = (row - 1) * columns + column;
    requireAt(!seen.has(index), path, 'Bind at most one entity per tile.');
    seen.add(index);
    return { row, column, index, entity: ctx.entity(entity, `${path}/entity`) };
  }).sort((a, b) => a.index - b.index);
  const patchMap = fields.patchMap && { ...fields.patchMap, mode: 'patch' };
  if (patchMap) {
    const { spec } = compileCellGrid(patchMap, ctx, '/fields/patchMap');
    requireAt(spec.columns === columns && spec.rows.length === rows && spec.rows.every(({ row, bits }) =>
      [...bits].every((bit, col) => (bit === '1') === seen.has((row - 1) * columns + col + 1))),
    '/fields/patchMap', 'The checked row masks must match the grid dimensions and numbered tiles.');
  }
  return finish({ media, description, rows, columns, key }, [...alt,
    paragraph(`${rows} ${rows === 1 ? 'row' : 'rows'} × ${columns} ${columns === 1 ? 'column' : 'columns'} = ${rows * columns} equal tiles. Read rows top to bottom, columns left to right.`),
    ...(key.length ? [items(key.map(c => `Tile ${c.index}, row ${c.row}, column ${c.column}: ${entityLine(c.entity)}`), false)] : [])]);
}

export function renderGrid({ media, description, rows, columns, key }, { raster }) {
  const { width, height } = media;
  const lines = (n, size, v) => Array.from({ length: n - 1 }, (_, i) => v ? `M${size * (i + 1) / n} 0V${height}` : `M0 ${size * (i + 1) / n}H${width}`).join(' ');
  const d = lines(columns, width, true) + ' ' + lines(rows, height, false);
  const grid = `<svg class="va-img-gridlines" aria-hidden="true" viewBox="0 0 ${width} ${height}"><path d="${d}"/><path d="${d}"/></svg>`;
  const matrix = `<div class="va-img-tiles" aria-hidden="true" style="grid-template-columns:repeat(${columns},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">${key.map(c =>
    `<span style="grid-area:${c.row}/${c.column}">${c.index}</span>`).join('')}</div>`;
  return `<div class="va-img-plate"><div class="va-img-grid-head"><strong>${rows} × ${columns}</strong><span>${rows * columns} equal tiles</span></div>
    ${canvas(media, raster, grid + matrix)}${creditLine(media)}<p class="va-img-description">${escape(description)}</p>
    ${key.length ? `<ol class="va-img-numbered" role="list">${key.map(c => `<li value="${c.index}"><strong><span aria-hidden="true">${c.index}</span><bdi>${escape(c.entity.label)}</bdi></strong>
      <p>Row ${c.row}, column ${c.column}. ${escape(c.entity.description)}</p></li>`).join('')}</ol>` : ''}</div>`;
}
