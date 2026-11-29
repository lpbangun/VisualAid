import { readBrief } from '../../../explainer/v2/brief.mjs';
import { Diagnostic, freeze, hash, readJSON } from '../../../explainer/v2/validate.mjs';
import { bindingContext } from '../../bind.mjs';
import { KindDiagnostic, requireAt } from '../../contracts.mjs';
import { renderFrame } from '../../frame.mjs';
import { acquireGeneratedImage, acquireSourcedPhoto } from '../../images/index.mjs';
import { catalog, createCatalogHost, registeredKinds, render as renderCatalog } from '../../index.mjs';
import { hueById, tokens } from '../../tokens.mjs';

const family = catalog.families.find(f => f.id === 'image');
const entries = new Map(catalog.kinds.map(k => [k.id, k]));
const modules = new Map(registeredKinds.map(m => [m.id, m]));
const laneOf = new Map([['sourced-photo', 'sourced'], ['generated-illustration', 'generated'], ['annotated-illustration', 'generated']]);
const assetsForResult = new WeakMap();
const diagnostic = (code, message) => ({ code, path: '/kind', severity: 'warning', message, repair: 'Use the source-bound alternative if the image cannot be shown.' });

function binding(data, module, proposal, media) {
  const { ctx, bindings, refs, checkKeep, checkAssets, rasterRefs } = bindingContext({ ...data, media });
  const caption = ctx.claim(proposal.caption, '/caption');
  const result = module.compile(proposal.fields, ctx);
  checkKeep();
  if (media.size) checkAssets();
  return { ...result, caption, bindings: bindings(), refs: refs(), media: rasterRefs() };
}

/** Async host seam for the evaluated lane. The request is host-cleared adapter
 * input, never a field on a proposal. The regular registry still handles static
 * kinds, validates the proposal, and compiles any final capability fallback. */
export function createImageCatalogHost(brief, options = {}) {
  const host = createCatalogHost(brief, options);
  const data = readBrief(brief);
  const capabilities = new Set(host.discover().capabilities);
  // Use no raster in preflight, so a legacy asset with a matching ID never
  // defeats the evaluated-image contract. No adapter work occurs in compile().
  const preflight = createCatalogHost(brief, { ...options, assets: [] });
  const terminalHost = createCatalogHost(brief, { ...options, capabilities: [...capabilities]
    .filter(c => !['image.generate', 'image.search', 'image.evaluate'].includes(c)) });

  async function compile(raw, request = {}, adapters = {}) {
    const checked = preflight.compile(raw);
    const lane = laneOf.get(checked.requestedKind);
    if (!lane) return host.compile(raw);
    if (checked.ok || checked.diagnostics.at(-1)?.code !== 'asset-unavailable') return checked;
    const p = readJSON(raw);
    const module = modules.get(p.kind);
    const primary = binding(data, module, p, new Map());
    const diagnostics = [];
    let selected = p;
    try {
      for (const selectedLane of lane === 'sourced' ? ['sourced', 'generated'] : ['generated']) {
        const entry = entries.get(selected.kind);
        if (entry.requires.every(c => capabilities.has(c)) && request.subject &&
            (selectedLane === 'sourced' ? request.query : request.style)) {
          const { subject } = request;
          const byId = new Map(primary.spec.parts.map(part => [part.id, part]));
          requireAt(Array.isArray(subject.parts) && subject.parts.length === byId.size && new Set(subject.parts.map(p => p.id)).size === byId.size &&
            subject.parts.every(p => byId.has(p.id)), '/fields/parts', 'The host request must name exactly the selected source parts.', { code: 'subject-parts-mismatch' });
          const annotations = selected.fields.annotations ?? [];
          let bytes;
          const storage = Object.fromEntries(['search', 'generate', 'evaluate', 'recordVerdict']
            .filter(key => typeof adapters[key] === 'function').map(key => [key, adapters[key].bind(adapters)]));
          if (typeof adapters.storeImage === 'function') storage.storeImage = async image => {
            const snapshot = Uint8Array.from(image.bytes);
            const id = await adapters.storeImage(image, { asset: selected.fields.asset });
            if (id !== selected.fields.asset) throw new Error('Storage must return the task’s local asset ID.');
            bytes = snapshot;
            return id;
          };
          const shared = { subject, annotations, bindEntity: id => byId.get(id) };
          const acquired = selectedLane === 'sourced' ? await acquireSourcedPhoto({ ...shared, query: request.query }, storage) :
            await acquireGeneratedImage({ ...shared, style: request.style }, storage);
          if (acquired.status === 'show') {
            const { id, width, height, sha256, mime, attribution } = acquired.asset;
            const found = new Map(acquired.annotations.map(a => [a.entity.id, a.geometry]));
            const provenance = { evaluation: { lane: selectedLane, sha256,
              marks: annotations.map(a => ({ ...a, geometry: found.get(a.entity) ?? null })) },
              ...(attribution && { creator: attribution.creator, sourceUrl: attribution.sourceUrl, displayRights: { label: attribution.licenceLabel } }) };
            const admitted = { id, basis: { width, height, sha256, mime }, bytes, provenance, status: 'admitted',
              kind: selectedLane === 'sourced' ? 'photo' : 'illustration', rights: { display: { status: 'allow' } } };
            const media = new Map([[id, admitted]]);
            const bound = binding(data, modules.get(selected.kind), selected, media);
            const result = { ok: true, version: catalog.version, audience: 'host-only', requestedKind: p.kind, kind: selected.kind,
              caption: primary.caption, spec: bound.spec, alt: bound.alt, refs: primary.refs, bindings: primary.bindings, media: bound.media };
            const output = freeze({ ...result, revision: hash(result), diagnostics: [...diagnostics, ...bound.diagnostics] });
            assetsForResult.set(output, media);
            return output;
          }
          diagnostics.push(diagnostic('image-acquisition-failed', acquired.reason));
        }
        if (selectedLane === 'sourced') {
          diagnostics.push(diagnostic('kind-fallback', 'sourced-photo → generated-illustration.'));
          selected = { ...p, kind: 'generated-illustration', fields: module.fallback(p.fields) };
        }
      }
      const result = terminalHost.compile(p);
      // The registry owns and authenticates the result used by the renderer.
      // Keep adapter diagnostics separate from the immutable registry object.
      attemptDiagnostics.set(result, freeze(diagnostics.filter(d => d.code !== 'kind-fallback')));
      return result;
    } catch (e) {
      if (!(e instanceof KindDiagnostic || e instanceof Diagnostic)) throw e;
      return freeze({ ok: false, version: catalog.version, audience: 'host-only', requestedKind: p.kind,
        kind: null, spec: null, alt: null, diagnostics: [...diagnostics, e.issue] });
    }
  }
  return Object.freeze({ discover: host.discover, compile, render: renderImage, acquisitionDiagnostics });
}

const attemptDiagnostics = new WeakMap();
export const acquisitionDiagnostics = result => attemptDiagnostics.get(result) ?? result.diagnostics;
export function renderImage(result) {
  const media = assetsForResult.get(result);
  if (!media) return renderCatalog(result);
  const module = modules.get(result.kind);
  const raster = id => {
    const a = media.get(id);
    if (!a) throw new TypeError('Only admitted image bytes may be rendered.');
    return `data:${a.basis.mime};base64,${Buffer.from(a.bytes).toString('base64')}`;
  };
  return renderFrame({ family, kind: result.kind, caption: result.caption, alt: result.alt, plain: false,
    visual: module.render(result.spec, { family, hue: hueById[family.hue], tokens, raster }) });
}
