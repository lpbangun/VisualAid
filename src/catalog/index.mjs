import { readFileSync, statSync } from 'node:fs';
import { readBrief } from '../explainer/v2/brief.mjs';
import { definitions } from './definitions.mjs';
import { readEvidence } from './evidence.mjs';
import { imageLane, readCatalogAssets } from './images/admission.mjs';
import { compiledData } from './json.mjs';
import { exampleAssets } from './lib/image/example-options.mjs';
import { imagePresentation } from './lib/image/media.mjs';
import { createMountRuntime } from './runtime.mjs';
export { acquireGeneratedImage, acquireSourcedPhoto } from './images/evaluate.mjs';
import { Diagnostic, canonical, freeze, hash, readJSON } from '../explainer/v2/validate.mjs';
import { bindingContext } from './bind.mjs';
import { KindDiagnostic, identifier, requireAt } from './contracts.mjs';
import { renderFrame } from './frame.mjs';
import { assertSchema, rejectMarkup, validateFields } from './schema.mjs';
import { hueById, tokens } from './tokens.mjs';
import { bindKind, schemaWithRelations } from './lib/relations.mjs';
import { relationGuide, relationKinds } from './lib/relation-fields.mjs';
import { renderWithRelations } from './lib/relation-drawing.mjs';

export { tokens };
export const catalog = freeze(JSON.parse(readFileSync(new URL('./catalog.v1.json', import.meta.url), 'utf8')));
const kinds = new Map(catalog.kinds.map(kind => [kind.id, kind]));
const families = new Map(catalog.families.map(family => [family.id, family]));
const modules = new Map();
for (const entry of catalog.kinds) {
  const url = new URL(`./kinds/${entry.family}/${entry.id}.mjs`, import.meta.url);
  // Only a missing entrypoint means "unbuilt". Broken imports must fail loudly.
  try { statSync(url); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
  const module = await import(url);
  if (module.id !== entry.id || typeof module.compile !== 'function' || typeof module.render !== 'function' ||
      (entry.requires.includes('render.interact') && typeof module.mount !== 'function') ||
      (!catalog.terminalFallbacks.includes(entry.fallback) && typeof module.fallback !== 'function')) {
    throw new TypeError(`Bad kind module: ${entry.id}`);
  }
  const schema = freeze(readJSON(schemaWithRelations(entry.id, module.schema)));
  assertSchema(schema);
  modules.set(entry.id, { module, schema });
  definitions.set(entry.id, { ...entry, module, family: families.get(entry.family) });
}
export const assets = freeze({ tokens: new URL('./tokens.css', import.meta.url).href, frame: new URL('./frame.css', import.meta.url).href });
export const version = catalog.version;
export const registeredKinds = Object.freeze(await Promise.all([...modules.values()].map(async ({ module }) => {
  if (!module.examples?.some(example => example.imageFixture)) return module;
  // The exported example contract is always usable with sync compile(). These
  // local fixture assets run through the same evaluator as host acquisitions.
  const examples = await Promise.all(module.examples.map(async example => ({ ...example,
    assets: await exampleAssets(example, { includeFallback: true }) })));
  return Object.freeze({ ...module, examples: Object.freeze(examples) });
})));
export const kindStyles = () => registeredKinds.map(module => {
  const css = module.styles ?? '';
  if (typeof css !== 'string' || /<\/style|@import|url\s*\(/i.test(css)) throw new TypeError(`Use local CSS for ${module.id}.`);
  return css;
}).filter(Boolean).join('\n');

const capabilityIds = new Set(catalog.capabilities.map(c => c.id));
function effective({ capabilities = [], reducedMotion = false } = {}, policy) {
  if ((!Array.isArray(capabilities) && !(capabilities instanceof Set)) || typeof reducedMotion !== 'boolean') throw new TypeError('Declare a capability array or Set and a boolean reducedMotion preference.');
  const set = new Set(capabilities);
  for (const id of set) if (!capabilityIds.has(id)) throw new TypeError(`Unknown host capability: ${id}`);
  for (const { id, always } of catalog.capabilities) if (always) set.add(id);
  if (reducedMotion) set.delete('render.motion');
  if (policy?.interaction === false) { set.delete('render.interact'); set.delete('render.motion'); }
  return set;
}
function discovery(capabilities, allowVisuals = true) {
  return freeze({ version, plan: {
    beforeProposing: 'Write one line per figure: “The reader must see [specific relation] → [relation type(s) used]”. Say “built-in” only when the kind’s own marks show the answer without annotations.',
    chooseKind: 'Choose an available kind whose mustShow can visibly encode that relation with checked evidence. Use a true spatial outline, path, image region or staged change when form or state is the question, not a table or node-link substitute. Use fields.relations where advertised. Indices are 1-based in source order (not visual rank); default series is 1. Follow notWhen if necessary.',
    additionalFigures: 'Use 1–3 figures. Prefer one strong answer to multiple weaker ones. A second or third figure must answer the question independently and add a genuinely different view.',
    selfCheck: 'Compare the visible marks (not the caption alone) and the checked alternative against the plan, mustShow and every clause of the objective. Match the level: expose any requested mechanism, derivation, rate or distribution, not only the final value. Confirm or revise once; the host compiles any revision again.',
  }, relationTypes: relationGuide, capabilities: [...capabilities].sort(), kinds: catalog.kinds.map(entry => {
    const built = modules.has(entry.id), missing = entry.requires.filter(id => !capabilities.has(id));
    const supported = relationKinds[entry.id];
    return { ...entry, ...(supported && {relations:supported, mustShow:[...entry.mustShow, `Make the task relation visible with the matching checked mark: ${supported.join(', ')}.`]}), built, available: built && !missing.length && allowVisuals,
      reason: !built ? 'unbuilt' : !allowVisuals ? 'visual-policy' : missing.length ? 'missing-capability' : null,
      missing, schema: modules.get(entry.id)?.schema ?? null };
  }) });
}
export const discover = options => discovery(effective(options));

const str = x => typeof x === 'string' && x.trim().length > 0;
const keys = (x, names) => x && Object.keys(x).length === names.length && names.every(k => Object.hasOwn(x, k));
function validAlt(block) {
  if (block?.type === 'paragraph') return keys(block, ['type', 'text']) && str(block.text);
  if (block?.type === 'list') return keys(block, ['type', 'items', 'ordered']) && typeof block.ordered === 'boolean' &&
    Array.isArray(block.items) && block.items.length && block.items.every(str);
  if (block?.type === 'table') return keys(block, ['type', 'headers', 'rows']) && Array.isArray(block.headers) && block.headers.length &&
    block.headers.every(str) && Array.isArray(block.rows) && block.rows.length && block.rows.every(row => Array.isArray(row) && row.length === block.headers.length && row.every(str));
  return false;
}
function prepare(entry, data, fields, captionId) {
  const { module, schema } = modules.get(entry.id);
  validateFields(fields, schema, '/fields');
  const requirements = new Map(entry.requires.map(id => [id, '/kind']));
  const { ctx, checkKeep, checkAssets, assetIssue, bindings, refs, rasterRefs, rasterMedia } = bindingContext({ ...data,
    lane: imageLane(entry.id), capabilityRequirements: requirements, staticChildren: entry.id === 'small-multiples' });
  const caption = ctx.claim(captionId, '/caption');
  const result = compiledData(bindKind(entry.id, module, freeze(fields), ctx));
  if (!keys(result, ['spec', 'alt', 'diagnostics']) || !result.spec || Array.isArray(result.spec) || typeof result.spec !== 'object' ||
    !Array.isArray(result.alt) || !result.alt.length || !result.alt.every(validAlt) || !Array.isArray(result.diagnostics) ||
    !result.diagnostics.every(d => keys(d, ['code', 'path', 'severity', 'message', 'repair']) && ['warning', 'info'].includes(d.severity) &&
      [d.code, d.message, d.repair].every(str) && typeof d.path === 'string' && (d.path === '' || d.path.startsWith('/')))) {
    throw new TypeError(`Invalid compiled output from ${entry.id}`);
  }
  return { ...result, caption, bindings: bindings(), refs: refs(), checkKeep, checkAssets, assetIssue, requirements, rasterMedia, rasterRefs: rasterRefs() };
}

const produced = new WeakMap();
const allowVisuals = data => data.b.policy.visuals && !data.b.policy.preferWords && data.b.task.need !== 'words';
const issue = (code, path, severity, message, repair) => ({ code, path, severity, message, repair });
const proposalSchema = {
  type: 'object', additionalProperties: false, required: ['version', 'task', 'kind', 'caption', 'fields'],
  properties: { version: { const: version }, task: identifier, kind: identifier, caption: identifier,
    // The selected module validates the entire fields object.
    fields: { type: 'object' } },
};
function compileBound(data, raw, capabilities, forceFallback, skipImages = false) {
  const diagnostics = [];
  let requestedKind = null;
  try {
    const p = readJSON(raw);
    rejectMarkup(p);
    // Each module schema owns fields. Envelope validation is independent of kind availability.
    const { fields: _, ...properties } = proposalSchema.properties;
    validateFields(p, { ...proposalSchema, properties: { ...properties, fields: {} } }, '');
    requireAt(p.fields && typeof p.fields === 'object' && !Array.isArray(p.fields), '/fields', 'Expected a fields object.', { code: 'invalid-proposal' });
    requestedKind = p.kind;
    requireAt(p.task === data.b.task.id, '/task', 'Proposal does not target this task.', { code: 'task-mismatch' });
    const original = kinds.get(p.kind);
    requireAt(original, '/kind', 'Unknown catalog kind.', { code: 'unknown-kind' });
    requireAt(modules.has(p.kind), '/kind', `${p.kind} is not built in this registry.`, { code: 'unbuilt-kind' });
    const primary = prepare(original, data, p.fields, p.caption);
    primary.checkKeep();
    diagnostics.push(...primary.diagnostics);
    let entry = original, selected = primary, fields = p.fields;
    const visited = new Set();
    if (!allowVisuals(data)) {
      diagnostics.push(issue('visual-policy', '/kind', 'warning', 'Host policy selected words instead of a visual.', 'Offer the source-bound text alternative.'));
      entry = null;
    }
    const missingCaps = () => [...(selected?.requirements ?? new Map(entry.requires.map(id => [id, '/kind'])))].filter(([id]) => !capabilities.has(id));
    while (entry && (forceFallback || !selected || missingCaps().length || (skipImages && imageLane(entry.id) && selected.assetIssue()))) {
      if (visited.has(entry.id)) throw new Error(`Fallback loop reached ${entry.id}`);
      visited.add(entry.id);
      const missing = missingCaps();
      diagnostics.push(issue('kind-fallback', missing[0]?.[1] ?? '/kind', 'warning', `${entry.id} → ${entry.fallback}${missing.length ? ` (missing ${missing.map(([id]) => id).join(', ')})` : ''}.`, 'Declare the optional capabilities only if the host provides them.'));
      forceFallback = false;
      const target = kinds.get(entry.fallback);
      if (!target) { entry = null; break; }
      if (!modules.has(target.id)) {
        diagnostics.push(issue('unbuilt-fallback', '/kind', 'warning', `${target.id} is not built in this registry.`, 'Use a built kind or continue with the source-bound alternative.'));
        selected = null;
      } else if (selected) {
        const adapted = selected.spec.relationMarks ? { ...fields } : fields;
        if (selected.spec.relationMarks) {
          if (entry.id === 'staged-scene') adapted.relations = fields.relations.filter(r => typeof r === 'string');
          else delete adapted.relations;
        }
        const mapped = modules.get(entry.id).module.fallback(adapted, selected.spec, target.id);
        if (mapped === null) {
          diagnostics.push(issue('fallback-incompatible', '/fields', 'warning', `${target.id} cannot represent this input.`, 'Read the source-bound alternative.'));
          selected = null;
        } else {
          fields = readJSON(mapped, '/fields');
          rejectMarkup(fields, '/fields');
          selected = prepare(target, data, fields, p.caption);
          for (const [key, ids] of Object.entries(selected.bindings)) {
            requireAt(ids.every(id => primary.bindings[key].includes(id)), '/fields', 'Fallback introduced a new source binding.', { code: 'fallback-evidence-mismatch' });
          }
          diagnostics.push(...selected.diagnostics);
        }
      } else {
        diagnostics.push(issue('fallback-unmapped', '/fields', 'warning', `No bound fields are available for ${target.id}.`, 'Continue with the source-bound text alternative.'));
      }
      entry = target;
    }
    if (entry) selected.checkAssets();
    const result = { ok: true, version, audience: 'host-only', requestedKind, kind: entry?.id ?? 'words',
      caption: primary.caption, spec: entry ? (selected === primary || !primary.spec.relationMarks ? selected.spec :
        { ...selected.spec, relationTracks:primary.spec.relationMarks }) : {},
      alt: [...primary.alt, ...(entry ? imagePresentation(entry.id, selected.spec) : [])], bindings: primary.bindings, refs: primary.refs,
      media: entry ? selected.rasterRefs : [] };
    const compiled = freeze({ ...result, revision: hash(result), diagnostics });
    produced.set(compiled, { rasters: entry ? selected.rasterMedia : new Map(), capabilities: [...capabilities],
      required: entry ? [...selected.requirements.keys()] : [], reducedMotion: data.reducedMotion });
    return compiled;
  } catch (e) {
    if (!(e instanceof Diagnostic || e instanceof KindDiagnostic)) throw e;
    return freeze({ ok: false, version, audience: 'host-only', requestedKind, kind: null, spec: null, alt: null, diagnostics: [...diagnostics, e.issue] });
  }
}

export function createCatalogHost(brief, options) {
  const data = readBrief(brief);
  data.media = readCatalogAssets(options?.assets ?? []);
  data.evidence = readEvidence(options?.evidence, data);
  const capabilities = effective(options, data.b.policy);
  data.reducedMotion = options?.reducedMotion === true;
  return Object.freeze({ discover: () => discovery(capabilities, allowVisuals(data)),
    compile: proposal => compileBound(data, proposal, capabilities, false),
    compileFallback: proposal => compileBound(data, proposal, capabilities, true),
    async compileImage(proposal, request, adapters) {
      const { acquireForProposal } = await import('./lib/image/host.mjs');
      return acquireForProposal(proposal, request, adapters, {
        capabilities, allowVisuals: allowVisuals(data), compile: p => compileBound(data, p, capabilities, false),
        bind: p => prepare(kinds.get(p.kind), { ...data, media: new Map() }, p.fields, p.caption).spec,
        select: (p, admissions) => {
          const media = new Map([...data.media, ...readCatalogAssets(admissions)]);
          return compileBound({ ...data, media }, p, capabilities, false, true);
        },
      });
    } });
}
export const compile = (brief, proposal, options) => createCatalogHost(brief, options).compile(proposal);
export const compileFallback = (brief, proposal, options) => createCatalogHost(brief, options).compileFallback(proposal);

function checked(result) {
  if (!produced.has(result)) throw new TypeError('Use a successful host-compiled catalog result from this registry.');
}
export function render(result) {
  checked(result);
  const plain = result.kind === 'words';
  const family = families.get(kinds.get(plain ? result.requestedKind : result.kind).family);
  const raster = id => rasterSource(result, id);
  const visual = plain ? '' : renderWithRelations(result.kind, modules.get(result.kind).module, result.spec, freeze({ family, hue: hueById.blue, tokens, raster }));
  if (typeof visual !== 'string' || (!plain && !visual.trim())) throw new TypeError(`Invalid renderer output from ${result.kind}`);
  return renderFrame({ family, kind: result.kind, caption: result.caption, visual, alt: result.alt, plain });
}

export function mountPolicy(result) {
  checked(result);
  const { capabilities, required } = produced.get(result);
  return freeze({ capabilities: [...capabilities], required: [...required] });
}
export function rasterSource(result, id) {
  checked(result);
  const asset = produced.get(result).rasters.get(id);
  if (!asset) throw new TypeError('Only rasters bound by this kind may be rendered.');
  return `data:${asset.basis.mime};base64,${asset.bytes.toString('base64')}`;
}
export function mount(root, result, { capabilities, computeLive, reducedMotion } = {}) {
  const declared = mountPolicy(result).capabilities;
  const limited = capabilities ? new Set(capabilities) : new Set(declared);
  const runtime = createMountRuntime({ entries: definitions, capabilities: declared.filter(id => limited.has(id)),
    raster: id => rasterSource(result, id), computeLive, reducedMotion: produced.get(result)?.reducedMotion || reducedMotion === true });
  return runtime.mountKind(result.kind, root, result.spec);
}

// For hosts emitting a trusted browser bundle, not for evaluating proposal strings.
export function browserMountSource(kind) {
  const mount = modules.get(kind)?.module.mount;
  if (!mount) return null;
  const source = Function.prototype.toString.call(mount);
  if (!/^function mount\s*\(/.test(source) || /<\/script/i.test(source)) throw new TypeError(`Use a self-contained function mount for ${kind}.`);
  return `(${source})`;
}

// Escape JSON embedded in a trusted host-created script element.
export const scriptJSON = value => canonical(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
