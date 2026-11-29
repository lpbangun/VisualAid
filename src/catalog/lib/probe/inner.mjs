import { readFileSync, statSync } from 'node:fs';
import { Diagnostic, freeze, readJSON } from '../../../explainer/v2/validate.mjs';
import { identifier, KindDiagnostic, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { rejectMarkup, validateFields } from '../../schema.mjs';
import { hueById } from '../../tokens.mjs';

// The registry has no child-kind interface on its binding context. Discover the
// same entrypoints locally, without importing the registry that is loading us.
// Composites that use this bridge cannot themselves be nested: bound the depth
// and avoid a top-level module cycle. Interactive leaves have a static render.
const { kinds, families } = JSON.parse(readFileSync(new URL('../../catalog.v1.json', import.meta.url), 'utf8'));
const composites = new Set(['parameter-probe', 'small-multiples', 'playback', 'predict-reveal']);
const entries = new Map();
for (const entry of kinds) {
  if (composites.has(entry.id)) continue;
  const url = new URL(`../../kinds/${entry.family}/${entry.id}.mjs`, import.meta.url);
  try { statSync(url); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
  const module = await import(url);
  entries.set(entry.id, { ...entry, module, family: families.find(f => f.id === entry.family) });
}

// The catalog schema subset cannot describe an object discriminated by a kind
// ID. Decode a bounded data-only object and check it against the chosen schema.
export const viewSchema = object({ kind: identifier, fieldsJson: {
  type: 'string', minLength: 2, maxLength: 4096,
  description: 'JSON object with fields matching the named kind’s discovery schema. No proposal envelope or markup.',
} });
export const view = (kind, fields) => ({ kind, fieldsJson: JSON.stringify(fields) });
export function decodeView(recipe, at) {
  const entry = entries.get(recipe.kind);
  requireAt(entry, `${at}/kind`, 'Choose a built, non-composite kind.', { code: 'invalid-inner-kind' });
  requireAt(entry.requires.every(id => id === 'render.interact'), `${at}/kind`,
    'This inner kind needs a capability the probe cannot safely inherit.', { code: 'inner-capability', repair: 'Choose a static kind or an interactive kind with only render.interact.' });
  const fieldsAt = `${at}/fieldsJson`;
  let parsed;
  try { parsed = JSON.parse(recipe.fieldsJson); }
  catch { requireAt(false, fieldsAt, 'Encode the inner fields as a JSON object.', { code: 'invalid-proposal' }); }
  const fields = readJSON(parsed, fieldsAt);
  requireAt(fields && typeof fields === 'object' && !Array.isArray(fields), fieldsAt, 'Expected an inner fields object.');
  rejectMarkup(fields, fieldsAt);
  validateFields(fields, entry.module.schema, fieldsAt);
  return fields;
}

export function bindView(recipe, ctx, at) {
  const fields = decodeView(recipe, at);
  const { module } = entries.get(recipe.kind);
  // Preserve one shared source-binding ledger and rebase nested paths.
  const bound = Object.fromEntries(['claim', 'entity', 'relation', 'dataset', 'asset'].map(key => [key,
    (id, path = '/fields', ...args) => ctx[key](id, rebase(path), ...args)]));
  const rebase = path => path === '/fields' || path.startsWith('/fields/') ? `${at}/fieldsJson${path.slice(7)}` : `${at}${path}`;
  let compiled;
  try { compiled = module.compile(freeze(fields), Object.freeze({ ...ctx, ...bound })); }
  catch (error) {
    if ((error instanceof KindDiagnostic || error instanceof Diagnostic) && !error.issue.path.startsWith(at)) {
      error.issue = { ...error.issue, path: rebase(error.issue.path) };
    }
    throw error;
  }
  return { inner: { kind: recipe.kind, spec: compiled.spec }, alt: compiled.alt,
    diagnostics: compiled.diagnostics.map(d => ({ ...d, path: rebase(d.path) })) };
}

export function renderView({ kind, spec }, ctx) {
  const { family, module } = entries.get(kind);
  return `<div class="va-probe-inner" data-va-kind="${escape(kind)}" data-va-hue="${family.hue}">${module.render(spec, { ...ctx, family, hue: hueById[family.hue] })}</div>`;
}

export function bindPanels(panels, ctx, at, heading) {
  const alt = [], diagnostics = [];
  const bound = panels.map((panel, i) => {
    const path = `${at}/${i}`;
    const label = heading(panel, ctx, path);
    const child = bindView(panel.view, ctx, `${path}/view`);
    alt.push(paragraph(label), ...child.alt);
    diagnostics.push(...child.diagnostics);
    return { label, ...child.inner };
  });
  return { spec: { panels: bound }, alt, diagnostics };
}

// Compact the foundation's DOM plots in a wrapper, without changing their
// rendering or keyboard labels. The axis and tracks start on the same column.
export const compactPlots = scope => `
${scope} .va-probe-inner .va-plot { gap: .45rem; }
${scope} .va-probe-inner .va-observation { grid-template-columns: minmax(0,48%) minmax(0,52%); align-items: center; }
${scope} .va-probe-inner .va-track { margin-inline: .35rem 0; }
${scope} .va-probe-inner .va-track-axis { margin-inline: calc(48% + .35rem) 0; }
${scope} .va-probe-inner .va-axis-label { font-size: .85rem; }
`;

export const rangeStyles = scope => `
${scope} input[type="range"] { accent-color: var(--va-hue-mark); min-block-size: 28px; inline-size: 100%; min-inline-size: 0; margin: 0; }
${scope} input[type="range"]:focus-visible { outline: 2px solid var(--va-ink); outline-offset: 2px; }
`;
