import { exact, integer, isId, isRecord, isText } from '../spec.mjs';

export const units = Object.freeze(['count', 'L', 'mL', 'mm', 'cm', 'm', 'km', 'g', 'kg', 's', 'min', 'h', 'day', '°C', '%']);
export const taskKinds = Object.freeze(['compare', 'trend', 'inspect-photo', 'imagine', 'recall', 'other']);
export const needKinds = Object.freeze(['prefer-text', 'reduced-motion']);
export const requireThat = (ok, message) => { if (!ok) throw new TypeError(message); };
const fields = (x, keys, label) => requireThat(exact(x, keys.split(' ')), `Unexpected or missing ${label} fields.`);
const text = (x, label, length = 180) => requireThat(isText(x, length), `Expected plain text for ${label}.`);
const id = (x, label) => requireThat(isId(x), `Invalid ${label} id.`);
const oneOf = (x, choices, label) => requireThat(choices.includes(x), `Unsupported ${label}.`);
const unique = x => new Set(x).size === x.length;
const list = (x, min, max) => Array.isArray(x) && integer(x.length, min, max);
const hex = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);

// Public wire data is bounded JSON, not JS extension hooks, accessors or sparse arrays.
export class JSONCollectionLimit extends TypeError {
  constructor(path, array) { super('Invalid JSON collection.'); this.path = path; this.array = array; }
}
export function copyJSON(value) {
  let budget = 3200;
  function copy(x, depth, path) {
    requireThat(--budget >= 0 && depth <= 14, 'Input exceeds JSON bounds.');
    if (x === null || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))) return x;
    if (typeof x === 'string' && x.length <= 4096) return x;
    requireThat(typeof x === 'object' && x !== null, 'Only bounded JSON data is accepted.');
    const arr = Array.isArray(x);
    const proto = Object.getPrototypeOf(x);
    requireThat(arr ? proto === Array.prototype : proto === Object.prototype || proto === null, 'Expected plain JSON records.');
    const keys = Reflect.ownKeys(x).filter(k => !arr || k !== 'length');
    if (keys.length > 100) throw new JSONCollectionLimit(path, arr);
    requireThat(!arr || keys.length === x.length && keys.every((k, i) => k === String(i)), 'Invalid JSON collection.');
    const entries = keys.map(k => {
      const d = Object.getOwnPropertyDescriptor(x, k);
      requireThat(typeof k === 'string' && k.length <= 80 && d.enumerable && Object.hasOwn(d, 'value'), 'Expected JSON data properties.');
      return [k, copy(d.value, depth + 1, `${path}/${k.replaceAll('~','~0').replaceAll('/','~1')}`)];
    });
    return arr ? entries.map(([, v]) => v) : Object.fromEntries(entries);
  }
  return copy(value, 0, '');
}

function dataset(f) {
  fields(f, 'id kind refs title domain measure rows', 'dataset');
  text(f.title, 'chart title', 80);
  const numeric = f.domain?.kind === 'numeric';
  fields(f.domain, numeric ? 'kind label unit' : 'kind label', 'domain');
  oneOf(f.domain.kind, ['category', 'numeric'], 'domain');
  text(f.domain.label, 'domain label', 38);
  if (numeric) oneOf(f.domain.unit, units, 'domain unit');
  fields(f.measure, 'label unit', 'measure');
  text(f.measure.label, 'measure label', 38);
  oneOf(f.measure.unit, units, 'measure unit');
  requireThat(list(f.rows, 2, 8), 'Use 2–8 data points.');
  let prev = -1;
  for (const r of f.rows) {
    fields(r, numeric ? 'id x value' : 'id label value', 'row');
    id(r.id, 'row');
    requireThat(integer(r.value, 0, 1000000) && (f.measure.unit !== '%' || r.value <= 100), 'Values must be nonnegative integers within the supported range (percent: 0–100).');
    if (numeric) {
      requireThat(integer(r.x, 0, 1000000) && r.x > prev && (f.domain.unit !== '%' || r.x <= 100), 'Numeric positions need increasing, unique, bounded integers.');
      prev = r.x;
    } else text(r.label, 'category', 28);
  }
  requireThat(unique(f.rows.map(r => r.id)) && (numeric || unique(f.rows.map(r => r.label))), 'Rows need distinct ids and categories.');
}

function photo(f) {
  fields(f, 'id kind refs assetId alt overlay', 'photo');
  id(f.assetId, 'asset');
  text(f.alt, 'photo alternative', 260);
  if (f.overlay === null) return;
  const { basis, anchors } = f.overlay;
  fields(f.overlay, 'basis anchors', 'overlay');
  fields(basis, 'sha256 width height', 'coordinate basis');
  requireThat(hex(basis.sha256) && integer(basis.width, 1, 4096) && integer(basis.height, 1, 4096), 'Overlay needs an exact raster hash and dimensions.');
  requireThat(list(anchors, 1, 8), 'Use 1–8 anchors.');
  for (const a of anchors) {
    fields(a, 'x y label description', 'anchor');
    requireThat([a.x, a.y].every(n => typeof n === 'number' && n >= 0 && n <= 1), 'Anchors use normalized coordinates from 0 to 1.');
    text(a.label, 'anchor label', 48);
    text(a.description, 'anchor text equivalent', 260);
  }
  requireThat(unique(anchors.map(a => a.label)) && unique(anchors.map(a => `${a.x},${a.y}`)), 'Anchor positions and labels must be distinct.');
}

export function readIntent(value) {
  const i = copyJSON(value);
  const required = 'version id lesson task facts sources evidence preferences constraints';
  fields(i, i && Object.hasOwn(i, 'selfReport') ? `${required} selfReport` : required, 'intent');
  requireThat(i.version === 1, 'Unsupported intent version.');
  id(i.id, 'intent');
  fields(i.lesson, 'id title objective context', 'lesson');
  id(i.lesson.id, 'lesson');
  text(i.lesson.title, 'lesson title', 100);
  text(i.lesson.objective, 'learning objective', 220);
  text(i.lesson.context, 'lesson context', 400);
  const { task, facts, sources, evidence, preferences, constraints } = i;
  fields(task, 'kind fact skill prompt challenge', 'task');
  oneOf(task.kind, taskKinds, 'task kind');
  id(task.skill, 'skill');
  text(task.prompt, 'task prompt', 260);
  requireThat(list(sources, 0, 16), 'Expected up to 16 source references.');
  for (const s of sources) {
    fields(s, 'id citation status', 'source reference');
    id(s.id, 'source');
    text(s.citation, 'citation', 400);
    oneOf(s.status, ['host-verified', 'illustrative', 'unverified'], 'source status');
  }
  requireThat(unique(sources.map(s => s.id)), 'Source IDs must be distinct.');
  const sourceIds = new Set(sources.map(s => s.id));
  requireThat(list(facts, 0, 16), 'Expected up to 16 lesson facts.');
  for (const f of facts) {
    requireThat(isRecord(f), 'Expected a typed fact.');
    id(f.id, 'fact');
    oneOf(f.kind, ['dataset', 'photo', 'illustration', 'statement', 'hint'], 'fact kind');
    requireThat(list(f.refs, 1, 8) && unique(f.refs) && f.refs.every(ref => sourceIds.has(ref)), 'Facts require resolvable source references.');
    if (f.kind === 'dataset') dataset(f);
    else if (f.kind === 'photo') photo(f);
    else if (f.kind === 'illustration') {
      fields(f, 'id kind refs brief alternative aspectRatio', 'illustration');
      text(f.brief, 'fictional brief', 400);
      text(f.alternative, 'fictional text alternative', 320);
      oneOf(f.aspectRatio, ['16:9', '1:1', '4:3'], 'illustration aspect ratio');
    } else {
      fields(f, 'id kind refs text', 'text fact');
      text(f.text, 'text fact', 400);
    }
  }
  requireThat(unique(facts.map(f => f.id)), 'Fact IDs must be distinct.');
  const fact = facts.find(f => f.id === task.fact);
  requireThat(task.kind === 'other' ? task.fact === null : !!fact, 'Expected a task fact reference.');
  if (task.challenge !== null) {
    fields(task.challenge, 'from to', 'comparison challenge');
    requireThat(['compare', 'trend'].includes(task.kind) && fact?.kind === 'dataset', 'Prediction requires a graph task.');
    const ids = fact.rows.map(r => r.id);
    const from = ids.indexOf(task.challenge.from), to = ids.indexOf(task.challenge.to);
    requireThat(from >= 0 && to >= 0 && from !== to && (task.kind !== 'trend' || from < to), 'Prediction references two distinct rows in reading order for a trend.');
  }
  oneOf(evidence?.kind, ['unknown', 'demonstrated', 'observed'], 'learner evidence kind');
  if (evidence.kind === 'unknown') fields(evidence, 'kind', 'unknown evidence');
  else {
    const observed = evidence.kind === 'observed';
    fields(evidence, observed ? 'kind skill exampleId conditions' : 'kind skill exampleId', 'prior evidence');
    requireThat(evidence.skill === task.skill, 'Prior evidence must match the task skill.');
    id(evidence.exampleId, 'prior example');
    requireThat(evidence.exampleId !== i.id, 'Prior evidence cannot refer to this intent.');
    if (observed) {
      fields(evidence.conditions, 'help outcome', 'observation conditions');
      oneOf(evidence.conditions.help, ['none', 'hint', 'worked-example', 'full-solution-shown', 'unknown'], 'observed assistance');
      oneOf(evidence.conditions.outcome, ['correct', 'incorrect', 'unknown'], 'observed outcome');
    }
  }
  if (Object.hasOwn(i, 'selfReport')) {
    fields(i.selfReport, 'skill experience', 'self-report');
    requireThat(i.selfReport.skill === task.skill, 'Self-report must match the task skill.');
    oneOf(i.selfReport.experience, ['reports-practice', 'reports-no-practice', 'unsure'], 'self-reported experience');
  }
  fields(preferences, 'needs', 'preferences');
  requireThat(list(preferences.needs, 0, 2) && unique(preferences.needs) && preferences.needs.every(n => needKinds.includes(n)), 'Invalid learner needs.');
  fields(constraints, 'allowVisuals imageMode reveal', 'constraints');
  requireThat(typeof constraints.allowVisuals === 'boolean', 'Specify whether visuals are allowed.');
  oneOf(constraints.imageMode, ['disabled', 'fixture-only', 'host-authorized'], 'image mode');
  oneOf(constraints.reveal, ['observe', 'prediction-or-skip'], 'reveal policy');
  requireThat(constraints.reveal !== 'prediction-or-skip' || task.challenge !== null, 'Prediction-or-skip requires a comparison challenge.');
  return i;
}

// readIntent has already required every reference to resolve.
export const unverifiedSourceIds = (intent, fact) => intent.sources.filter(s => s.status === 'unverified' && fact.refs.includes(s.id)).map(s => s.id);
export const sourceReady = (intent, fact) => unverifiedSourceIds(intent, fact).length === 0;
