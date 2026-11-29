import { createHash } from 'node:crypto';
import { readBrief } from '../../explainer/v2/brief.mjs';
import { Diagnostic, freeze, hash, readJSON } from '../../explainer/v2/validate.mjs';
import { createCatalogHost, rasterSource, render } from '../index.mjs';
import { createSlot, protocol } from '../a2ui/index.mjs';
import { wireJSON } from '../a2ui/wire.mjs';
import { bindingContext } from '../bind.mjs';
import { identifier, KindDiagnostic, list, object, paragraph, requireAt } from '../contracts.mjs';
import { rejectMarkup, validateFields } from '../schema.mjs';
import { stages, parameterId, initial } from './stages/index.mjs';
import { modelSchemas } from './stages/models.mjs';
import { renderLesson } from './lesson.mjs';

export const assets = freeze({ style: new URL('./style.css', import.meta.url).href, browser: new URL('./browser.mjs', import.meta.url).href });
export const guidedCatalogId = 'https://github.com/lpbangun/VisualAid/catalogs/guided/v1';
export const guidedEntry = freeze({ kind: 'guided-explainer', name: 'VaGuidedExplainer', tagName: 'va-guided-explainer', family: 'process', requires: [] });
const guided = object({ version: { const: 1 }, task: identifier, parameters: list(identifier, 0, 16),
  models: object(Object.fromEntries(Object.keys(modelSchemas).map(key => [key, identifier])), []), steps: list(object({ id: identifier,
    title: identifier, prose: list(identifier, 1, 4), prompt: identifier, links: list(object({ claim: identifier, target: identifier }), 0, 8),
    stage: identifier, parameters: list(identifier, 0, 12), kind: identifier, caption: identifier, fields: object({}, []),
  }, ['id', 'title', 'prose', 'prompt', 'links']), 2, 9) });
// The outer schema delegates an opaque fields object to the public kind registry.
guided.properties.steps.items.properties.fields = {};
export const proposalSchema = freeze(guided);
const produced = new WeakMap();
const sha = batch => createHash('sha256').update(wireJSON(batch)).digest('hex');

/** Read a v2 brief once and compile a closed, reference-only composition. */
export function createExplainerHost(brief, options = {}) {
  const data = readBrief(brief);
  const childBrief = readJSON(brief);
  for (const key of Object.keys(childBrief.task.keep)) childBrief.task.keep[key] = [];
  const registry = createCatalogHost(childBrief, options);
  const kindDiscovery = registry.discover();
  const capabilities = kindDiscovery.capabilities;
  const canDraw = data.b.policy.visuals && !data.b.policy.preferWords && data.b.task.need !== 'words';
  const discover = () => freeze({ ...kindDiscovery, proposalSchema, stages: Object.entries(stages).map(([id, stage]) => ({
    id, models: stage.model, parameters: stage.params.map(parameterId), targets: stage.targets,
    interactive: canDraw && capabilities.includes('render.interact'),
  })) });
  function compile(raw) {
    const { ctx, bindings, refs } = bindingContext(data);
    const children = new Map(), diagnostics = [];
    try {
      const p = readJSON(raw);
      rejectMarkup(p); validateFields(p, proposalSchema, '');
      requireAt(p.task === data.b.task.id, '/task', 'Proposal must target this host task.', { code: 'task-mismatch' });
      const seen = new Set(), allParams = new Set(), allModels = new Set();
      const steps = p.steps.map((step, i) => {
        const at = `/steps/${i}`;
        requireAt(!seen.has(step.id), at + '/id', 'Step IDs must be unique.'); seen.add(step.id);
        const { stage, kind } = step;
        requireAt(stage ? !kind && !Object.hasOwn(step, 'fields') && !step.caption && !!step.parameters :
          !!kind && !!step.caption && Object.hasOwn(step, 'fields') && !step.parameters, at, 'Choose either one catalog figure or one trusted stage.');
        const title = ctx.claim(step.title, at + '/title'), prompt = ctx.claim(step.prompt, at + '/prompt');
        let terms = [], result;
        if (stage) {
          const entry = Object.hasOwn(stages, stage) && stages[stage];
          requireAt(entry, at + '/stage', 'Unknown stage.', { code: 'unknown-stage' });
          requireAt(step.parameters.length === entry.params.length && entry.params.every(key => step.parameters.includes(parameterId(key)) && p.parameters.includes(parameterId(key))),
            at + '/parameters', 'Declare all and only the shared names required by this stage.');
          entry.params.forEach(key => allParams.add(parameterId(key)));
          entry.model.forEach(key => allModels.add(key));
          terms = entry.targets;
        } else {
          result = registry.compile({ version: 1, task: p.task, kind, caption: step.caption, fields: step.fields });
          diagnostics.push(...result.diagnostics.map(d => ({ ...d, path: at + d.path })));
          if (!result.ok) throw new KindDiagnostic(diagnostics.pop());
          children.set(step.id, result);
          terms = ['figure'];
          // Only the demonstrably bound flow items have individual stable addresses.
          if (result.kind === 'flow') terms.push(...result.spec.steps.map(s => s.id));
          else if (result.requestedKind === 'flow') terms.push(...step.fields.sequence.filter(id => result.bindings.entities.includes(id)));
        }
        const prose = step.prose.map((id, j) => {
          const claim = data.claims.get(id);
          return { text: ctx.claim(id, `${at}/prose/${j}`), sources: claim.sources };
        });
        const unique = new Set();
        const links = step.links.map(({ claim, target }, j) => {
          const path = `${at}/links/${j}`;
          requireAt(terms.includes(target) && !unique.has(target), path + '/target', 'Choose a distinct addressable part of this figure.'); unique.add(target);
          const term = ctx.claim(claim, path + '/claim');
          // Exactly one literal match, avoiding HTML templates and substring ambiguity.
          const matches = prose.flatMap(({ text }, row) => {
            const segments = text.split(term);
            return segments.length === 1 ? [] : [{ row, start: segments[0].length, count: segments.length - 1 }];
          });
          requireAt(matches.length === 1 && matches[0].count === 1, path + '/claim', 'The term must occur exactly once in this step’s prose.');
          return { target, term, row: matches[0].row, start: matches[0].start };
        }).sort((a, b) => a.row - b.row || a.start - b.start);
        requireAt(links.every((link, j) => !j || link.row !== links[j - 1].row || link.start >= links[j - 1].start + links[j - 1].term.length),
          at + '/links', 'Linked terms may not overlap.');
        return { id: step.id, title, prompt, prose, links, ...(stage ? { stage } : { kind: result.kind, alt: result.alt, caption: result.caption, revision: result.revision,
          parts: result.kind === 'flow' ? result.spec.steps.map(s => s.id) : [] }) };
      });
      requireAt(allParams.size === p.parameters.length, '/parameters', 'Remove unused shared names.');
      requireAt(Object.keys(p.models).length === allModels.size && [...allModels].every(k => Object.hasOwn(p.models, k)), '/models', 'Bind exactly the model records required by the selected stages.');
      requireAt(!allModels.has('decoder') || !allModels.has('kinetics'), '/models', 'Decoder and kinetics temperature have different units; use separate compositions.');
      const models = Object.fromEntries([...allModels].map(key => {
        const at = `/models/${key}`, literal = ctx.claim(p.models[key], at);
        let data;
        try { data = readJSON(JSON.parse(literal), at); } catch { requireAt(false, at, 'The model claim must contain a bounded JSON record.'); }
        rejectMarkup(data, at); validateFields(data, modelSchemas[key], at);
        return [key, data];
      }));
      if (models.lexiconExtra) {
        const extension = models.lexiconExtra.map(entry => {
          const [w, x, y] = entry.split(':');
          return { w, x: +x, y: +y };
        });
        requireAt(extension.every(({ x, y }) => Math.abs(x) <= 3 && Math.abs(y) <= 3), '/models/lexiconExtra', 'Coordinates must be between −3 and 3.');
        models.lexicon = [...models.lexicon, ...extension];
        delete models.lexiconExtra;
      }
      if (models.decoder) {
        const { bias, outputs, topK } = models.decoder;
        requireAt(new Set(models.lexicon.map(t => t.w)).size === models.lexicon.length && bias.length === outputs.length && topK <= outputs.length &&
          outputs.every(word => models.lexicon.some(t => t.w === word)), '/models/decoder', 'Use unique lexicon entries, and bias and embedding values for each output.');
      }
      const used = bindings(), allRefs = new Map(refs().map(r => [r.id, r]));
      for (const child of children.values()) {
        for (const [key, ids] of Object.entries(child.bindings)) used[key] = [...new Set([...used[key], ...ids])].sort();
        for (const ref of child.refs) allRefs.set(ref.id, ref);
      }
      for (const [key, ids] of Object.entries(data.b.task.keep)) for (const [i, id] of ids.entries()) {
        requireAt(used[key].includes(id), `/task/keep/${key}/${i}`, `Required binding ${id} was not represented.`, { code: 'obligation-missing' });
      }
      if (data.b.task.dataset) requireAt(used.datasets.includes(data.b.task.dataset), '/task/dataset', 'Represent the primary dataset.');
      const spec = freeze({ id: data.b.id, title: data.b.title, objective: data.b.objective, steps, models, parameters: p.parameters,
        defaults: initial(steps, models), refs: [...allRefs.values()].map(({ id, label, locator, revision }) => ({ id, label, locator, revision })),
        visual: canDraw, interactive: canDraw && capabilities.includes('render.interact'), motion: capabilities.includes('render.motion') });
      const alt = freeze(steps.flatMap(s => [paragraph(s.title), ...s.prose.map(p => paragraph(p.text)),
        ...(s.stage ? stages[s.stage].render(spec.models, spec.defaults).alt : s.alt), paragraph(s.prompt)]));
      const revision = hash([spec, alt]);
      const result = freeze({ ok: true, version: 1, revision, audience: 'host-only', spec, alt, bindings: used, diagnostics });
      produced.set(result, children);
      return result;
    } catch (error) {
      if (!(error instanceof Diagnostic || error instanceof KindDiagnostic)) throw error;
      return freeze({ ok: false, version: 1, diagnostics: [...diagnostics, error.issue] });
    }
  }
  return Object.freeze({ discover, compile });
}

function checked(result) {
  if (!produced.has(result)) throw new TypeError('Use a successful host-compiled guided explainer.');
  return produced.get(result);
}
export function renderExplainer(result) {
  const children = checked(result);
  return renderLesson(result.spec, { staticView: true, child: id => render(children.get(id)) });
}
export function createExplainerSurface(result, { advertisedCatalogs } = {}) {
  const children = checked(result);
  if (!(Array.isArray(advertisedCatalogs) || advertisedCatalogs instanceof Set) || !new Set(advertisedCatalogs).has(guidedCatalogId)) {
    throw new TypeError('The guided catalog must be advertised.');
  }
  const { id } = result.spec;
  const slots = Object.fromEntries([...children].filter(([, r]) => r.kind !== 'words').map(([step, child]) => {
    const { seal, ...batch } = createSlot(step, child, { advertisedCatalogs });
    const rasters = Object.fromEntries(child.media.map(asset => [asset.id, rasterSource(child, asset.id)]));
    return [step, { seal, batch, rasters }];
  }));
  const components = [{ id: 'root', component: guidedEntry.name, revision: result.revision,
    spec: { caption: result.spec.title, data: result.spec, assets: [], capabilities: ['render.interact'] }, alt: result.alt }];
  const messages = [{ version: protocol, createSurface: { surfaceId: id, catalogId: guidedCatalogId } },
    { version: protocol, updateComponents: { surfaceId: id, components } }];
  const batch = { messages, deletion: { version: protocol, deleteSurface: { surfaceId: id } } };
  return freeze({ batch, seal: sha(batch), slots });
}
