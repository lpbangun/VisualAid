import { definitions as entries } from '../../definitions.mjs';
import { compiledData } from '../../json.mjs';
import { replayLookups } from '../../runtime.mjs';
import { identifier, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { rejectMarkup, validateFields } from '../../schema.mjs';
import { hueById } from '../../tokens.mjs';
import { probePlot } from './plot.mjs';
import { bindKind, schemaWithRelations } from '../relations.mjs';
import { renderWithRelations } from '../relation-drawing.mjs';

// A single level keeps recursive proposals and repeated sampling bounded.
const composites = new Set(['parameter-probe', 'small-multiples', 'playback', 'predict-reveal']);
const imageLane = kind => kind === 'sourced-photo' ? 'sourced' :
  ['generated-illustration', 'annotated-illustration'].includes(kind) ? 'generated' : null;

// The catalog schema subset cannot describe an object discriminated by a kind
// ID. Decode a bounded data-only object and check it against the chosen schema.
export const viewSchema = object({ kind: identifier, fieldsJson: {
  type: 'string', minLength: 2, maxLength: 4096,
  description: 'JSON object with fields matching the named kind’s discovery schema. No proposal envelope or markup.',
} });
export const view = (kind, fields) => ({ kind, fieldsJson: JSON.stringify(fields) });
export function decodeView(recipe, at) {
  const entry = entries.get(recipe.kind);
  requireAt(entry && !composites.has(recipe.kind), `${at}/kind`, 'Choose a built, non-composite kind.', { code: 'invalid-inner-kind' });
  const fieldsAt = `${at}/fieldsJson`;
  let parsed;
  try { parsed = JSON.parse(recipe.fieldsJson); }
  catch { requireAt(false, fieldsAt, 'Encode the inner fields as a JSON object.', { code: 'invalid-proposal' }); }
  const fields = compiledData(parsed);
  requireAt(fields && typeof fields === 'object' && !Array.isArray(fields), fieldsAt, 'Expected an inner fields object.');
  rejectMarkup(fields, fieldsAt);
  validateFields(fields, schemaWithRelations(recipe.kind,entry.module.schema), fieldsAt);
  return fields;
}

export function bindView(recipe, ctx, at) {
  const fields = decodeView(recipe, at);
  const { module, requires } = entries.get(recipe.kind);
  ctx.requireCapabilities?.(requires, `${at}/kind`);
  const replay = requires.includes('compute.expr') ? { kind: recipe.kind, fields, bindings: {},
    task: Object.fromEntries(Object.entries(ctx.task ?? {}).filter(([, value]) => value !== undefined)) } : null;
  // Preserve one shared source-binding ledger and rebase nested paths.
  const rebase = path => path === '/fields' || path.startsWith('/fields/') ? `${at}/fieldsJson${path.slice(7)}` : `${at}${path}`;
  const bound = Object.fromEntries(replayLookups.map(key => [key, (id, path = '/fields', ...args) => {
    if (key === 'asset') args = [{ ...args[0], imageLane: imageLane(recipe.kind) }];
    const value = ctx[key](id, rebase(path), ...args);
    if (replay) ((replay.bindings[key] ??= Object.create(null)))[id] = value;
    return value;
  }]));
  let compiled;
  try { compiled = bindKind(recipe.kind,module,fields,Object.freeze({ ...ctx, ...bound })); }
  catch (error) {
    if (error.issue && !error.issue.path.startsWith(at)) error.issue = { ...error.issue, path: rebase(error.issue.path) };
    throw error;
  }
  return { inner: { kind: recipe.kind, spec: compiled.spec, ...(replay && { replay }) }, alt: compiled.alt,
    diagnostics: compiled.diagnostics.map(d => ({ ...d, path: rebase(d.path) })) };
}

export function renderView({ kind, spec, label }, ctx) {
  if (ctx.renderKind) return ctx.renderKind(kind, spec);
  const { family, module } = entries.get(kind);
  const paint = 'blue';
  const body = kind === 'bar' && !spec.relationMarks && (spec.domainValues || label) ? probePlot(spec,{panel:label}) : renderWithRelations(kind,module,spec,{ ...ctx, family, hue: hueById[paint] });
  return `<div class="va-probe-inner" data-va-kind="${escape(kind)}" data-va-hue="${paint}">${body}</div>`;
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

export { rangeStyles } from '../presentation.mjs';
