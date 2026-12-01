import { compiledData } from './json.mjs';
import { rejectMarkup, validateFields } from './schema.mjs';
import { hueById, tokens } from './tokens.mjs';
import { bindKind, schemaWithRelations } from './lib/relations.mjs';
import { renderWithRelations } from './lib/relation-drawing.mjs';
import { mount as inspect } from './lib/inspect.mjs';

const lookups = ['claim', 'entity', 'relation', 'dataset', 'asset', 'textTable', 'matrix', 'code', 'codeEntity'];
export const replayLookups = Object.freeze(lookups);

/** Ordinary trusted browser code. No evaluator accepts JavaScript source.
 * Entries are { family, requires, module: { schema, compile, render, mount } }.
 * Replay data must come from this host's compiled/sealed visual, never the writer. */
export function createMountRuntime({ entries, capabilities = [], computeLive, reducedMotion, raster }) {
  const caps = new Set(capabilities);
  const motion = () => reducedMotion !== true && globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches !== true;
  const canUse = entry => entry?.requires.every(id => (id === 'render.svg' || caps.has(id)) && (id !== 'render.motion' || motion()));
  if (computeLive !== undefined && typeof computeLive !== 'function') throw new TypeError('computeLive must be a trusted host function.');
  function recompile(recipe) {
    const { kind, fields, bindings, task } = compiledData(recipe);
    const entry = entries.get(kind);
    if (!canUse(entry) || !entry.requires.includes('compute.expr') || !entry.module.compile || !entry.module.schema) throw new TypeError('No permitted expression compiler for this child.');
    rejectMarkup(fields, '/fields');
    validateFields(fields, schemaWithRelations(kind,entry.module.schema), '/fields');
    const ctx = { task };
    for (const key of lookups) ctx[key] = (id, path) => {
      if (!bindings[key] || !Object.hasOwn(bindings[key], id)) throw new TypeError(`Unbound replay evidence at ${path}.`);
      return bindings[key][id];
    };
    const { spec, alt, diagnostics } = compiledData(bindKind(kind,entry.module,fields,ctx));
    return { kind, spec, alt, diagnostics };
  }
  function mountKind(kind, root, spec) {
    const entry = entries.get(kind);
    if (!caps.has('render.interact') || !root || !canUse(entry)) return undefined;
    if (entry.requires.includes('compute.live') && !computeLive) return undefined;
    const tracks = spec?.relationMarks || spec?.relationTracks ? [...root.querySelectorAll('[data-va-relation-tracks]')]
      .filter(t=>t.closest('.va-visual, .va-probe-inner') === root) : [];
    if (!entry.module.mount && !tracks.length) return undefined;
    const runtime = { mountKind, recompile, reducedMotion: reducedMotion === true };
    if (kind === 'parameter-probe') {
      // The parameter control passes the exact child spec from its compiled
      // grid. Only replay the corresponding sealed recipe, never a new field.
      const bySpec = new WeakMap((spec.panels ?? []).filter(p => p.replay).map(p => [p.spec, p.replay]));
      runtime.mountKind = (child, node, data) => {
        const recipe = bySpec.get(data);
        if (!recipe || recipe.kind !== child || !node) return mountKind(child, node, data);
        const selected = entries.get(child);
        if (!selected?.module.compile) return mountKind(child, node, data); // static template remains usable
        const next = recompile(recipe);
        const { family } = selected;
        const original = [...node.childNodes];
        node.innerHTML = renderWithRelations(child, selected.module, next.spec, { family, hue: hueById[family.hue], tokens, raster });
        const cleanup = mountKind(child, node, next.spec);
        return () => { cleanup?.(); node.replaceChildren(...original); };
      };
    }
    if (caps.has('compute.live') && entry.requires.includes('compute.live') && computeLive) runtime.computeLive = (input, context = {}) => {
      if (typeof input !== 'string' || input.length > 4096) throw new TypeError('Expected bounded learner text.');
      const answer = computeLive(input, compiledData({ ...context, kind }));
      return answer instanceof Promise ? answer.then(compiledData) : compiledData(answer);
    };
    const cleanup = entry.module.mount?.(root, spec, Object.freeze(runtime));
    if (entry.module.mount && typeof cleanup !== 'function') throw new TypeError(`Expected a mount cleanup for ${kind}.`);
    const tracksCleanup = tracks.map(node=>inspect(node));
    return () => { tracksCleanup.forEach(dispose=>dispose()); cleanup?.(); };
  }
  return Object.freeze({ mountKind, recompile });
}
