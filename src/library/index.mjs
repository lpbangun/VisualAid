import { copyJSON, readIntent, requireThat, sourceReady, unverifiedSourceIds } from './schema.mjs';
import { exact, isId, isText, reviewKey } from '../spec.mjs';
import { admitSource } from '../media.mjs';
import { dispatchScene } from '../generate.mjs';
import { renderFragment } from './view.mjs';

export const version = 1;
export const browserAssets = Object.freeze({
  style: new URL('../../browser/visualaid.css', import.meta.url).href,
  runtime: new URL('../../browser/visualaid.js', import.meta.url).href,
});
export const componentCatalog = Object.freeze({
  bars: 'Categorical comparison from one typed dataset',
  line: 'Change along a numerical domain, using proportional x spacing',
  table: 'Tabular comparison without a plotted encoding',
  photo: 'Locally admitted photograph, optionally with pinned point annotations',
  illustration: 'Non-documentary visual, through an explicitly permitted image adapter',
  statement: 'Cited words without a required visual',
  note: 'Optional task context from a cited statement',
  hint: 'Optional task method from a cited hint',
  prediction: 'Choice and ungraded reason before comparison feedback, or explicit skip',
});
const primaryKinds = { compare: 'dataset', trend: 'dataset', 'inspect-photo': 'photo', imagine: 'illustration', recall: 'statement' };
const visual = new Set(['bars', 'line', 'photo', 'illustration']);
const prepared = new WeakMap();
const baseReceipt = { version, review: 'unreviewed', author: 'deterministic-local-policy', hostControlsDisplay: true };
const refuse = (outcome, reason, fields = {}) => ({ version, outcome, artifact: null, receipt: { ...baseReceipt, reason, ...fields } });
const block = (type, fact) => ({ type, fact });

export function validateIntent(input) {
  try { return { valid: true, intent: readIntent(input) }; }
  catch (error) { return { valid: false, issue: error.message }; }
}

function select(i) {
  const f = i.facts.find(f => f.id === i.task.fact);
  if (i.task.kind === 'other') return { reason: 'There is no trusted component for this task. Keep the original lesson; no aid was composed.' };
  if (f.kind !== primaryKinds[i.task.kind]) return { reason: 'The supplied fact does not provide the type of evidence this task needs.' };
  if (!sourceReady(i, f)) return { reason: 'The primary fact has an unverified reference. Verify it in the host before composing an aid.' };
  const allowVisuals = i.constraints.allowVisuals && !i.preferences.needs.includes('prefer-text');
  switch (i.task.kind) {
    case 'compare':
      if (f.domain.kind !== 'category') return { reason: 'The comparison component needs labeled categories and one common measure.' };
      return { f, type: allowVisuals ? 'bars' : 'table', reason: allowVisuals ? 'A common zero baseline makes the category quantities comparable.' : 'A table preserves the exact comparison without a plotted visual.' };
    case 'trend':
      if (f.domain.kind !== 'numeric') return { reason: 'The trend component requires a numeric domain so spacing does not imply false intervals.' };
      return { f, type: allowVisuals ? 'line' : 'table', reason: allowVisuals ? 'An ordered line with proportional spacing shows change across measured positions.' : 'The labeled table preserves the ordered values and their intervals without a plot.' };
    case 'inspect-photo':
      return allowVisuals ? { f, type: 'photo', reason: 'Use real, source-qualified imagery when the observation depends on a particular object or view.' }
        : { reason: 'This observation requires the actual photograph; a generated substitute or a verbal claim would change the task.' };
    case 'imagine':
      return { f, type: allowVisuals ? 'illustration' : 'statement', reason: allowVisuals ? 'A fictional depiction can support spatial imagination, not establish a real-world fact.' : 'The host’s fictional text prompt retains the task without an image.' };
    case 'recall': return { f, type: 'statement', reason: 'Reading the statement directly avoids asking the learner to decode a visual with no added relationship.' };
  }
}

// The legacy assertion keeps its original routing, not an inferred assistance level.
const independentObservation = e => e.kind === 'observed' && e.conditions.help === 'none' && e.conditions.outcome === 'correct';
const taskFirst = e => e.kind === 'demonstrated' || independentObservation(e);

function recommendation(i, type, hasHint) {
  const prediction = i.constraints.reveal === 'prediction-or-skip';
  const suggestedWhen = type === 'statement' ? 'when-needed' : prediction ? 'before-explanation' : 'at-point-of-use';
  const scaffold = !hasHint ? 'none' : taskFirst(i.evidence) ? 'optional-on-demand' : 'offer-before-task';
  const e = i.evidence;
  let basis = 'Task-specific evidence is unknown, not evidence of low skill.';
  if (e.kind === 'demonstrated') basis = 'The host reports a relevant prior demonstration on another example; attempt conditions were not supplied.';
  if (e.kind === 'observed') {
    basis = independentObservation(e) ? 'The host observed a correct attempt without help on another example.'
      : e.conditions.help === 'full-solution-shown' ? 'The solution was shown on the prior attempt; independent demonstration remains unknown.'
      : 'The host observed a prior attempt, but independent demonstration remains unknown.';
  }
  if (i.selfReport) basis += ' Self-report is learner-reported experience, not observed evidence.';
  const support = scaffold === 'offer-before-task' ? ' Offer the available hint without requiring it.'
    : scaffold === 'optional-on-demand' ? ' Start with the task and keep the hint optional.' : '';
  return { suggestedWhen, scaffold, uncertainty: 'provisional', basis: basis + support,
    limits: 'The host decides when to insert or omit this aid. Use, skipping, choice and support clicks are not mastery evidence.' };
}

function hintDecisions(i, rows, exclusion) {
  const offered = rows.flat().find(b => b.type === 'hint')?.fact;
  const hints = i.facts.filter(f => f.kind === 'hint').map(f => {
    const fact = f.id;
    const sourceIds = unverifiedSourceIds(i, f);
    if (sourceIds.length) return { fact, status: 'withheld', reason: 'unverified-source', sourceIds };
    if (fact === offered) return { fact, status: 'offered' };
    return { fact, status: 'excluded', reason: exclusion };
  });
  return { hints };
}

function layoutFor(i, { type, f }, proposed) {
  const primary = block(type, f.id);
  const prediction = i.constraints.reveal === 'prediction-or-skip';
  const predictions = prediction ? [[block('prediction', f.id)]] : [];
  const hint = type === 'statement' ? null : i.facts.find(h => h.kind === 'hint' && sourceReady(i, h));
  const supports = hint ? [[block('hint', hint.id)]] : [];
  const recommended = taskFirst(i.evidence) ? [[primary], ...predictions, ...supports] : [...supports, [primary], ...predictions];
  if (proposed === undefined) return recommended;
  const layout = copyJSON(proposed);
  requireThat(exact(layout, ['version', 'rows']) && layout.version === version, 'Expected a declarative layout v1.');
  requireThat(Array.isArray(layout.rows) && layout.rows.length >= 1 && layout.rows.length <= 6, 'Expected 1–6 layout rows.');
  for (const row of layout.rows) requireThat(Array.isArray(row) && row.length >= 1 && row.length <= 2, 'Use one or two components per row.');
  const blocks = layout.rows.flat();
  for (const b of blocks) {
    requireThat(exact(b, ['type', 'fact']) && Object.hasOwn(componentCatalog, b.type), 'Unsupported declarative component or extra fields.');
    const fact = i.facts.find(f => f.id === b.fact);
    requireThat(fact && sourceReady(i, fact), 'Component requires a verified or clearly illustrative fact reference.');
    if (b.type === 'hint' || b.type === 'note') {
      requireThat(fact.kind === (b.type === 'hint' ? 'hint' : 'statement') && b.fact !== f.id, 'Support cannot re-use the primary fact or bind a conflicting fact type.');
      requireThat(b.type !== 'hint' || type !== 'statement', 'No optional scaffold for a direct statement.');
    } else requireThat(b.fact === f.id && (b.type === type || b.type === 'prediction' && prediction), 'Component changes the task, encoding or reveal policy.');
  }
  for (const [t, min] of [[type, 1], ['prediction', Number(prediction)], ['hint', 0], ['note', 0]]) {
    const count = blocks.filter(b => b.type === t).length;
    requireThat(count >= min && count <= (t === 'prediction' ? min : 1), `Invalid number of ${t} components.`);
  }
  requireThat(!prediction || blocks.findIndex(b => b.type === type) < blocks.findIndex(b => b.type === 'prediction'), 'Put the data before the prediction.');
  return layout.rows;
}

function sceneRequest(i, f) {
  const request = { purpose: 'fictional-illustration', aspectRatio: f.aspectRatio, prompt: f.brief };
  return Object.freeze({ ...request, sceneId: `scene-${reviewKey([i.id, f, request]).slice(0, 58)}` });
}

// Authorize the returned sceneId exactly. An agent's JSON never grants capability or consent.
export function prepareImageRequest(input) {
  const i = readIntent(input);
  const { type, f } = select(i);
  return type === 'illustration' && i.constraints.imageMode !== 'disabled' ? sceneRequest(i, f) : null;
}

async function acquire(i, plan, host) {
  const { f, type } = plan;
  if (type === 'photo') {
    const source = host?.sources?.get(f.assetId);
    if (!source) return { status: 'unavailable', issue: 'No local asset supplied by the host.' };
    if (source.manifest && !source.manifest.displayRights) return { status: 'rejected', issue: 'No checked display rights were supplied for this photo.' };
    const admitted = admitSource(source.manifest, source.bytes);
    if (admitted.status !== 'admitted') return admitted;
    const { artifact, provenance } = admitted;
    if (provenance.id !== f.assetId) return { status: 'rejected', issue: 'The manifest identifies a different asset.' };
    const basis = f.overlay?.basis;
    if (basis && (artifact.sha256 !== basis.sha256 || artifact.width !== basis.width || artifact.height !== basis.height)) {
      return { status: 'rejected', issue: 'Overlay coordinates are not authored for these exact bytes and raster dimensions.' };
    }
    return admitted;
  }
  if (type !== 'illustration') return null;
  const imageHost = host?.image;
  const policy = i.constraints.imageMode;
  const enabled = policy !== 'disabled' && !(policy === 'fixture-only' && imageHost?.route === 'provider');
  const result = await dispatchScene(sceneRequest(i, f), enabled ? imageHost : undefined);
  if (result.status !== 'ingested') return result;
  if (result.provenance.simulation) return { ...result, alt: f.alternative };
  // A provider reply is not proof it depicts the requested content; don't display it unreviewed.
  const { artifact, ...details } = result;
  try {
    const review = await host?.reviewGenerated?.({ ...structuredClone(details), artifact: { ...artifact, bytes: Buffer.from(artifact.bytes) } });
    if (review?.sha256 === artifact.sha256 && isText(review.alt, 320)) return { ...result, review: 'host-reviewed', alt: review.alt };
  } catch { /* A host review failure is a withheld image, not an exception or a disclosure. */ }
  const { bytes, ...ingested } = artifact;
  return { ...details, status: 'review-required', ingested };
}

/** The only executable extensions are explicitly trusted host capabilities, not JSON. */
export async function composeAid(input, { layout, host } = {}) {
  const checked = validateIntent(input);
  if (!checked.valid) return refuse('invalid', checked.issue);
  const i = checked.intent;
  const plan = select(i);
  const base = { intentId: i.id, objective: i.lesson.objective, evidence: i.evidence, validation: 'mechanically-checked',
    ...(i.selfReport ? { selfReport: i.selfReport } : {}) };
  const noArtifact = (outcome, reason, extra) => refuse(outcome, reason, { ...base, ...extra,
    support: hintDecisions(i, [], outcome === 'no-fit' ? 'no-aid' : 'layout-rejected') });
  if (!plan.type) return noArtifact('no-fit', plan.reason);
  let rows;
  try { rows = layoutFor(i, plan, layout); }
  catch (error) { return noArtifact('invalid', error.message); }
  const { artifact: raster, alt, ...media } = await acquire(i, plan, host) ?? {};
  const hasMedia = !!raster;
  let { type, reason } = plan;
  if (type === 'photo' && !hasMedia) return noArtifact('no-fit', media.issue, { media });
  if (type === 'illustration' && !hasMedia) {
    type = 'statement';
    rows = [[block(type, plan.f.id)]];
    reason = 'The illustration is not displayable. The host-supplied fictional text alternative preserves the imagination task.';
  }
  const challenge = i.constraints.reveal === 'prediction-or-skip' ? i.task.challenge : null;
  const attemptKey = challenge ? `visualaid-v1-${reviewKey([i.lesson.id, i.id, i.task, plan.f])}` : null;
  const asset = raster && { name: `va-${raster.sha256}.${raster.mime === 'image/png' ? 'png' : 'jpg'}`, mime: raster.mime, width: raster.width,
    height: raster.height, sha256: raster.sha256, byteLength: raster.byteLength };
  const outcome = visual.has(type) ? 'visual' : 'text';
  const facts = i.facts.filter(f => rows.flat().some(b => b.fact === f.id));
  const refs = i.sources.filter(s => facts.some(f => f.refs.includes(s.id)));
  const artifact = { version, rows, facts, attemptKey, asset: asset ?? null };
  const support = hintDecisions(i, rows, type === 'statement' ? 'direct-statement' : 'not-selected');
  const receipt = { ...baseReceipt, ...base, reason, support, refs,
    timing: recommendation(i, type, support.hints.some(h => h.status === 'offered')),
    ...(media.status ? { media: { ...media, ...(asset ? { asset } : {}) } } : {}) };
  const result = structuredClone({ version, outcome, artifact, receipt });
  prepared.set(result, { i, artifact, receipt, raster, alt, outcome });
  return result;
}

/** Returns HTML + detached raster files. Host chooses placement, CSS, CSP and state adapter. */
export function renderAid(result, { instanceId, assetDirectory = '.' } = {}) {
  if (!prepared.has(result)) throw new TypeError('Render an embeddable result directly from composeAid. To replay JSON, recompose from validated wire inputs.');
  const p = prepared.get(result);
  requireThat(isId(instanceId), 'Supply a unique, safe instance id per document.');
  requireThat(typeof assetDirectory === 'string' && (assetDirectory === '.' || /^(?:[a-z0-9-]+\/)*[a-z0-9-]+$/.test(assetDirectory)), 'Asset directory must be a safe relative path.');
  return { html: renderFragment(p, instanceId, assetDirectory), media: p.raster
    ? [{ ...p.artifact.asset, bytes: Buffer.from(p.raster.bytes) }] : [] };
}
