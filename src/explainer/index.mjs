import { createHash } from 'node:crypto';
import { copyJSON, requireThat as check } from '../library/schema.mjs';
import kernel from './kernel.cjs';

export const version = 1;
export const assets = Object.freeze(Object.fromEntries(Object.entries({ kernel: './kernel.cjs', runtime: './runtime.js', style: './style.css' }).map(([k, p]) => [k, new URL(p, import.meta.url).href])));
export const catalog = Object.freeze({ control: 'Parameter input', readout: 'Bound numerical values', strata: 'Layered cross-section', flow: 'Directed labeled paths', curve: 'Linked numerical plot and table', text: 'Statement', 'follow-up': 'Explicit host event' });
const own = (o, k) => Object.hasOwn(o, k);
const record = o => o && typeof o === 'object' && !Array.isArray(o);
const fields = (o, required, optional = []) => check(record(o) && required.every(k => own(o, k)) && Object.keys(o).every(k => required.includes(k) || optional.includes(k)), `Expected fields ${required.join(', ')}${optional.length ? ` (optional: ${optional.join(', ')})` : ''}.`);
const id = v => typeof v === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(v) && v !== 'constructor';
const text = (v, name, max = 280) => check(typeof v === 'string' && v === v.trim() && v.length > 0 && v.length <= max && !/[<>\x00-\x1f\x7f]/.test(v), `Expected plain text: ${name}.`);
const list = (v, min, max) => check(Array.isArray(v) && v.length >= min && v.length <= max, `Expected ${min}–${max} items.`);
const unique = a => check(new Set(a).size === a.length, 'Duplicate identifiers or labels.');
const number = n => Number.isFinite(n) && Math.abs(n) <= 1e6 && Math.round(n * 1e6) / 1e6 === n;
const unit = v => check(typeof v === 'string' && /^[\p{L}°%$1][\p{L}\d °%$·/^²³-]{0,15}$/u.test(v), 'Supply an explicit display unit (1 for dimensionless).');
const grid = (v, min, step) => (Math.round(v * 1e6) - Math.round(min * 1e6)) % Math.round(step * 1e6) === 0;
const freeze = x => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const canonical = x => JSON.stringify(x, (_, v) => record(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const digest = x => createHash('sha256').update(canonical(x)).digest('hex');
const ref = (map, key, what) => { check(id(key) && map.has(key), `Unknown ${what}: ${String(key)}.`); return map.get(key); };
const mapBy = (entries, k = 'id') => { unique(entries.map(o => o[k])); return new Map(entries.map(o => [o[k], o])); };
const domain = v => { list(v, 2, 2); check(v.every(number) && v[1] - v[0] >= .001, 'Expected finite increasing axis domain of usable width.'); };
const tagged = (array, key) => { unique(array.map(o => o[key])); for (const o of array) check(id(o[key]), `Invalid ${key}.`); };
function expression(v, params, depth = 0, atomic = false) {
  if (number(v)) return;
  check(depth <= 4 && record(v), 'Invalid bounded numeric expression.');
  if (own(v, 'param')) {
    fields(v, ['param']);
    check(ref(params, v.param, 'parameter').kind === 'range', 'Numeric expression requires a range parameter.');
  } else {
    fields(v, ['op', 'args']);
    check(!atomic && ['add', 'subtract', 'multiply'].includes(v.op), 'Unsupported arithmetic operator or non-atomic pole.');
    list(v.args, 2, 2); v.args.forEach(e => expression(e, params, depth + 1));
  }
}
const sameText = (a, b) => a.normalize().replace(/\s+/gu, ' ') === b.normalize().replace(/\s+/gu, ' ');
const needTypes = { 'parts': 'strata', 'sequence': 'flow', 'data': 'curve', 'words': 'text' };
function readPack(input) {
  const p = copyJSON(input);
  fields(p, ['version', 'id', 'lesson', 'task', 'policy', 'parameters', 'facts', 'sources'], ['hint', 'exercise', 'observation', 'selfReport']);
  check(p.version === version && id(p.id), 'Expected version 1 host pack and valid id.');
  fields(p.lesson, ['title', 'objective', 'context']);
  for (const k of Object.keys(p.lesson)) text(p.lesson[k], k, k === 'title' ? 90 : 420);
  fields(p.task, ['need', 'prompt']);
  check([...Object.keys(needTypes), 'custom', 'none'].includes(p.task.need), 'Unsupported task need.'); text(p.task.prompt, 'task');
  fields(p.policy, ['allowVisuals', 'preferText', 'allowInteraction', 'observationConsent']);
  check(Object.values(p.policy).every(v => typeof v === 'boolean'), 'Policies require literal booleans; consent is never coerced.');
  if (p.selfReport !== undefined) text(p.selfReport, 'self-report');
  if (p.observation !== undefined && p.policy.observationConsent) {
    fields(p.observation, ['task', 'condition', 'outcome']);
    check(id(p.observation.task) && ['unassisted', 'assisted', 'unknown'].includes(p.observation.condition) && ['matched', 'did-not-match', 'unknown'].includes(p.observation.outcome), 'Invalid observed attempt conditions.');
  }
  list(p.parameters, 0, 8);
  for (const a of p.parameters) {
    const slider = a?.kind === 'range';
    fields(a, ['id', 'kind', 'label', 'initial', ...(slider ? ['unit', 'min', 'max', 'step'] : ['options'])], slider ? ['unitOne', 'presentation'] : []);
    text(a.label, 'parameter label', 48);
    if (slider) {
      unit(a.unit); if (a.unitOne !== undefined) unit(a.unitOne);
      domain([a.min, a.max]);
      check([a.initial, a.step].every(number) && a.step > 0 && a.initial >= a.min && a.initial <= a.max && grid(a.initial, a.min, a.step) && grid(a.max, a.min, a.step), 'Range endpoints and initial value must be on the declared step grid.');
      check(a.presentation === undefined || (a.presentation === 'choices' && Math.round((a.max - a.min) * 1e6) <= 5 * Math.round(a.step * 1e6)), 'Choices require at most six range values.');
    } else {
      check(a.kind === 'select', 'Unknown control parameter kind.'); list(a.options, 2, 6);
      for (const o of a.options) { fields(o, ['value', 'label']); text(o.label, 'option label', 45); }
      tagged(a.options, 'value'); check(a.options.some(o => o.value === a.initial), 'Initial option does not exist.');
    }
  }
  tagged(p.parameters, 'id');
  const parameters = mapBy(p.parameters);
  list(p.sources, 0, 24);
  for (const s of p.sources) {
    fields(s, ['id', 'status', 'label', 'locator'], ['url']);
    check(['host-checked', 'unverified'].includes(s.status), 'Unsupported source status.'); text(s.label, 'source title'); text(s.locator, 'source locator');
    if (s.url !== undefined) { const url = new URL(s.url); check(url.protocol === 'https:' && !url.username && !url.password && url.href === s.url, 'Use a canonical HTTPS citation without credentials.'); }
  }
  tagged(p.sources, 'id'); const sources = mapBy(p.sources);
  list(p.facts, 0, 32);
  for (const f of p.facts) {
    fields(f, ['id', 'kind', 'scope', 'refs', 'value']);
    check(['source-backed', 'illustrative'].includes(f.scope), 'Invalid claim scope.'); list(f.refs, f.scope === 'source-backed' ? 1 : 0, 8); unique(f.refs);
    f.refs.forEach(r => ref(sources, r, 'source'));
    const v = f.value;
    switch (f.kind) {
      case 'text': text(v, 'statement', 520); break;
      case 'readout':
        fields(v, ['title', 'metrics']); text(v.title, 'readout title', 70); list(v.metrics, 1, 6);
        for (const m of v.metrics) { fields(m, ['label', 'unit', 'value'], ['unitOne']); text(m.label, 'quantity', 60); unit(m.unit); if (m.unitOne !== undefined) unit(m.unitOne); expression(m.value, parameters); }
        unique(v.metrics.map(m => m.label)); break;
      case 'strata':
        fields(v, ['title', 'layers', 'description']); text(v.title, 'container name', 70); text(v.description, 'cutaway description', 440); list(v.layers, 2, 5);
        for (const l of v.layers) {
          fields(l, ['id', 'label', 'detail', 'pattern'], ['fill']); text(l.label, 'layer name', 42); text(l.detail, 'layer detail', 140);
          check(['dots', 'lines', 'cross'].includes(l.pattern), 'Unsupported texture.');
          if (l.fill !== undefined) {
            fields(l.fill, ['fact', 'metric', 'max']); text(l.fill.metric, 'layer quantity', 60);
            check(id(l.fill.fact) && number(l.fill.max) && l.fill.max > 0, 'Layer fill requires a readout fact and a positive schematic maximum.');
          }
        }
        tagged(v.layers, 'id'); unique(v.layers.map(l => l.label)); break;
      case 'flow': {
        fields(v, ['title', 'nodes', 'routes', 'description'], ['selector', 'join']); text(v.title, 'flow title', 70); text(v.description, 'flow scope', 440);
        list(v.nodes, 2, 12); list(v.routes, 1, 4);
        for (const n of v.nodes) { fields(n, ['id', 'label', 'detail']); text(n.label, 'node', 45); text(n.detail, 'node detail', 120); }
        tagged(v.nodes, 'id'); const nodes = mapBy(v.nodes); const used = new Set();
        for (const r of v.routes) {
          fields(r, ['id', 'label', 'start', 'edges']); text(r.label, 'route', 65); list(r.edges, 1, 3);
          const path = [r.start];
          for (const e of r.edges) { fields(e, ['to', 'label']); text(e.label, 'edge', 80); path.push(e.to); }
          unique(path); path.forEach(n => { ref(nodes, n, 'node'); used.add(n); });
        }
        tagged(v.routes, 'id'); check(used.size === nodes.size, 'Unused flow node.');
        if (v.join !== undefined) {
          ref(nodes, v.join, 'join node');
          check(v.routes.length >= 2, 'A flow join needs two or more inputs.');
          const prefixes = [], downstream = [];
          for (const r of v.routes) {
            const i = r.edges.findIndex(e => e.to === v.join);
            check(i >= 0, 'Each route must lead into the join node.');
            prefixes.push(r.start, ...r.edges.slice(0, i).map(e => e.to));
            if (i < r.edges.length - 1) downstream.push(r.edges.slice(i + 1));
          }
          unique(prefixes);
          check(downstream.every(path => canonical(path) === canonical(downstream[0])) &&
            !(downstream[0] ?? []).some(e => prefixes.includes(e.to)), 'A joined flow needs one shared downstream path.');
        }
        if (v.selector !== undefined) {
          const selector = ref(parameters, v.selector, 'route selector');
          check(!v.routes.some(r => r.id === 'all') && selector.kind === 'select' && selector.options.length === v.routes.length + 1 && selector.options.every(o => o.value === 'all' || v.routes.some(r => r.id === o.value)), 'Route selector must offer all and each exact route id.');
        }
        break;
      }
      case 'curve': {
        fields(v, ['title', 'x', 'y', 'cursor', 'series', 'limits']); text(v.title, 'plot title', 70); text(v.limits, 'model limits', 440);
        for (const a of [v.x, v.y]) { fields(a, ['label', 'unit', 'domain']); text(a.label, 'axis label', 45); unit(a.unit); domain(a.domain); }
        const cursor = ref(parameters, v.cursor, 'plot cursor');
        check(cursor.kind === 'range' && cursor.unit === v.x.unit && cursor.min >= v.x.domain[0] && cursor.max <= v.x.domain[1], 'Cursor range and units must match the x axis.');
        list(v.series, 1, 3); unique(v.series.map(s => s?.label));
        for (const s of v.series) {
          fields(s, ['id', 'label', 'coefficients'], ['pole', 'poleLabel']); text(s.label, 'series label', 45);
          if (s.poleLabel !== undefined) { check(s.pole !== undefined, 'A pole label needs a pole value.'); text(s.poleLabel, 'pole label', 20); } list(s.coefficients, 1, 3);
          s.coefficients.forEach(c => expression(c, parameters));
          if (s.pole !== undefined) expression(s.pole, parameters, 0, true);
        }
        tagged(v.series, 'id'); break;
      }
      default: throw new TypeError('Unsupported fact kind.');
    }
  }
  tagged(p.facts, 'id'); const facts = mapBy(p.facts);
  for (const f of facts.values()) if (f.kind === 'strata') for (const { fill } of f.value.layers) if (fill) {
    const source = ref(facts, fill.fact, 'layer readout');
    check(source.kind === 'readout' && source.value.metrics.some(m => m.label === fill.metric), 'Layer fill must name a metric in a readout fact.');
  }
  if (p.hint !== undefined) check(ref(facts, p.hint, 'hint').kind === 'text', 'Hint must cite a text fact.');
  if (p.exercise !== undefined) {
    fields(p.exercise, ['prediction', 'explain', 'note'], ['change']); text(p.exercise.prediction, 'prediction prompt'); text(p.exercise.explain, 'explanation prompt');
    if (p.exercise.change !== undefined) {
      const c = p.exercise.change;
      fields(c, ['parameter', 'holdAtInitial']); ref(parameters, c.parameter, 'exercise parameter');
      list(c.holdAtInitial, 0, p.parameters.length - 1); unique(c.holdAtInitial);
      for (const key of c.holdAtInitial) check(ref(parameters, key, 'held parameter').id !== c.parameter, 'Cannot hold the exploration parameter fixed.');
    }
    check(ref(facts, p.exercise.note, 'model note').kind === 'text' && p.exercise.note !== p.hint && p.parameters.length > 0, 'Exercise needs a separate checked model note and manipulable parameters.');
  }
  return { p: freeze(p), parameters, facts, sources };
}
class MissingEvidence extends Error {}

// Primitive values in JS carry no provenance. Check actual object references, or
// resolve explicit per-invocation selectors/derivations before copying to JSON.
function extensionValue(extension, props, bind, parameters, at) {
  const identities = new WeakMap(), tokens = new WeakMap(), facts = new Set(), outputs = [];
  const reject = path => new TypeError(`${path}: Extension output needs a checked fact subtree, source selector or core derivation.`);
  function fact(key, kind) {
    const value = bind(key, kind);
    facts.add(key);
    function index(node, source) {
      if (!node || typeof node !== 'object') return;
      identities.set(node, {fact:key, kind, source});
      for (const [k,v] of Object.entries(node)) index(v,[...source, Array.isArray(node) ? Number(k) : k]);
    }
    index(value, []);
    return value;
  }
  function token(value, proof) {
    const id = Object.freeze(Object.create(null));
    tokens.set(id,{value,proof}); return id;
  }
  function source(key,kind,segments) {
    let value = fact(key,kind);
    const path = copyJSON(segments);
    check(Array.isArray(path),'Expected a source path.');
    for (const k of path) {
      check(value && typeof value === 'object' && (Array.isArray(value) ? Number.isSafeInteger(k) && k >= 0 && k < value.length : typeof k === 'string' && own(value,k)), 'Unknown source path.');
      value = value[k];
    }
    return token(value,{check:'source-selector',fact:key,source:path});
  }
  function curveAtInitial(key,seriesId) {
    const curve = fact(key,'curve'), i = curve.series.findIndex(s => s.id === seriesId);
    check(i >= 0,'Unknown series.');
    const values = kernel.initialState({parameters:[...parameters.values()]}).parameters;
    const x = values[curve.cursor];
    const value = kernel.evaluateCurve(curve.series[i],x,values);
    return token(value,{check:'curve-at-initial',fact:key,source:['series',i],cursor:curve.cursor,x});
  }
  let raw;
  try { raw = extension.bind(props,Object.freeze({fact,source,curveAtInitial})); }
  catch (e) { if (e instanceof MissingEvidence) throw e; throw new TypeError(`${at}: Trusted extension rejected the input or binding.`); }
  check(facts.size, 'Extension must bind a host fact.');
  const pointer = segments => segments.map(k=>`/${String(k).replaceAll('~','~0').replaceAll('/','~1')}`).join('');
  const proved = (value, path, proof) => { outputs.push({path:pointer(path),...proof}); return value; };
  let budget = 3200;
  function walk(x,path,diagnostic) {
    if (--budget < 0 || path.length > 14) throw reject(diagnostic);
    const selected = tokens.get(x);
    if (selected) return proved(selected.value,path,selected.proof);
    const identity = identities.get(x);
    if (identity && path.length <= identity.source.length && path.every((k,i)=>String(k)===String(identity.source.at(i-path.length)))) {
      const {fact,source} = identity;
      return proved(x,path,{check:'subtree-identity',fact,source});
    }
    if (!x || typeof x !== 'object' || identity) throw reject(diagnostic);
    const arr = Array.isArray(x), proto = Object.getPrototypeOf(x);
    if (arr ? proto !== Array.prototype : proto !== null && proto !== Object.prototype) throw reject(diagnostic);
    const keys = Reflect.ownKeys(x).filter(k=>!arr || k!=='length');
    if (keys.length > 100 || (arr && (x.length !== keys.length || !keys.every((k,i)=>k===String(i))))) throw reject(diagnostic);
    // Legacy curve adapters (including cost-gap) pair the original series array
    // with its cursor ID. This checks a control reference, not a factual scalar.
    const series = path.length===0 && !arr && identities.get(Object.getOwnPropertyDescriptor(x,'series')?.value);
    const entries = keys.map((k,i)=>{
      const p = `${diagnostic}/${arr ? i : `@${i}`}`, d = Object.getOwnPropertyDescriptor(x,k);
      if (typeof k !== 'string' || k.length > 80 || !d?.enumerable || !own(d,'value')) throw reject(p);
      const next = [...path,k];
      if (k==='cursor' && series?.kind==='curve' && series.source.length===1 && series.source[0]==='series' &&
          typeof d.value==='string' && parameters.get(d.value)?.kind==='range' && d.value===bind(series.fact,'curve').cursor) {
        return [k,proved(d.value,next,{check:'curve-cursor-reference',fact:series.fact,source:['cursor']})];
      }
      return [k,walk(d.value,next,p)];
    });
    return arr ? entries.map(([,v])=>v) : Object.fromEntries(entries);
  }
  const resolved = walk(raw,[],at);
  if (!outputs.length) throw reject(at);
  let value;
  try { value = copyJSON(resolved); } catch { throw reject(at); }
  return {value, facts:[...facts], outputs};
}

const prepared = new WeakMap();
export function createExplainerHost(pack, { extensions = [] } = {}) {
  const { p, parameters, facts, sources } = readPack(pack);
  const extra = new Map();
  for (const e of extensions) {
    check(id(e?.type) && e.type.startsWith('x-') && !extra.has(e.type) && id(e.revision) && typeof e.bind === 'function', 'Expected a unique trusted x-* extension with revision and bind function.');
    extra.set(e.type, Object.freeze({ bind: e.bind, revision: e.revision }));
  }
  const identity = digest([p.id, p.lesson, p.task, p.parameters, p.facts, p.sources, p.hint ?? null, p.exercise ?? null]);
  return Object.freeze({ compose(proposal) {
    const receipt = { version, review: 'host-evidence-bound; semantic review separate', uncertainty: 'provisional', hostControlsDisplay: true };
    const refuse = (outcome, reason) => ({ version, outcome, artifact: null, receipt: { ...receipt, reason } });
    try {
      const d = copyJSON(proposal);
      fields(d, ['version', 'rows']); check(d.version === version, 'Unsupported composition version.'); list(d.rows, 1, 10);
      if (p.task.need === 'none') return refuse('no-fit', 'The host marked this task as adding no visual relationship. Use the lesson as written.');
      if (!p.policy.allowInteraction && p.exercise) return refuse('no-fit', 'The prediction-and-change exercise requires interaction; do not reveal the model as a substitute.');
      const allowVisuals = p.task.need !== 'words' && p.policy.allowVisuals && !p.policy.preferText;
      const controls = new Set(); const used = new Map(); const hidden = new Set([p.hint, p.exercise?.note]);
      const note = facts.get(p.exercise?.note)?.value;
      if (note && p.hint) check(!sameText(facts.get(p.hint).value, note), 'The hint duplicates the reserved model note.');
      function bind(key, kind, reserved = false) {
        const f = ref(facts, key, 'fact');
        check(f.kind === kind && (reserved || (!hidden.has(key) && !(note && kind === 'text' && sameText(f.value, note)))), 'Wrong fact kind or reserved reveal binding.');
        if (f.refs.some(r => sources.get(r).status !== 'host-checked')) throw new MissingEvidence(`Fact ${key} requires a checked source.`);
        used.set(key, f);
        if (kind === 'strata') for (const { fill } of f.value.layers) if (fill) bind(fill.fact, 'readout');
        return f.value;
      }
      const extensionChecks = [];
      const rows = d.rows.map((row,i) => {
        list(row, 1, 3);
        return row.map((b,j) => {
          check(record(b) && typeof b.type === 'string', 'Expected component with a type.');
          if (b.type === 'control') {
            fields(b, ['type', 'param']); const param = ref(parameters, b.param, 'parameter');
            check(!controls.has(param.id), 'A parameter can have only one control per aid.'); controls.add(param.id);
            return { type: b.type, param: param.id };
          }
          if (b.type === 'follow-up') { fields(b, ['type']); return b; }
          if (own(catalog, b.type)) {
            fields(b, ['type', 'fact']); const value = bind(b.fact, b.type);
            if (b.type !== 'strata') return { type: b.type, value };
            return { type: b.type, value: { ...value, layers: value.layers.map(l => {
              if (!l.fill) return l;
              const { fact, metric, max } = l.fill;
              return { ...l, fill: { max, ...facts.get(fact).value.metrics.find(m => m.label === metric) } };
            }) } };
          }
          const e = extra.get(b.type);
          check(e, `Unsupported component: ${b.type}.`); fields(b, ['type', 'props']);
          const path = `/rows/${i}/${j}/value`;
          const {value,facts:extensionFacts,outputs} = extensionValue(e,freeze(b.props),bind,parameters,path);
          extensionChecks.push({type:b.type,revision:e.revision,path,facts:extensionFacts,outputs,
            scope:'source paths and core evaluations; not field semantics or factual truth',runtime:'trusted-host-extension; not verified'});
          return { type: b.type, revision: e.revision, value };
        });
      });
      const blocks = rows.flat(); const primary = needTypes[p.task.need];
      if (primary ? !blocks.some(b => b.type === primary) : !blocks.some(b => b.type.startsWith('x-'))) return refuse('no-fit', 'Composition lacks a component for the requested relationship.');
      check(!p.exercise || controls.size, 'Exercise needs at least one usable control.');
      check(!p.exercise?.change || controls.has(p.exercise.change.parameter), 'Exercise needs its named exploration control.');
      const renderedScopes = new Set([...used.values()].map(f => f.scope));
      const hint = p.hint && facts.get(p.hint).refs.every(r => sources.get(r).status === 'host-checked') ? bind(p.hint, 'text', true) : null;
      const exercise = p.exercise ? { ...p.exercise, note: bind(p.exercise.note, 'text', true) } : null;
      // An ordering-only revision preserves practice; changing a model/selected binding does not.
      const compositionIdentity = d.rows.flat().map(digest).sort();
      const extensionsUsed = blocks.filter(b => b.revision).map(digest).sort();
      const visual = blocks.some(b => ['curve', 'flow', 'strata'].includes(b.type) || b.revision);
      const independent = p.policy.observationConsent && p.observation?.task === p.id && p.observation.condition === 'unassisted' && p.observation.outcome === 'matched';
      const basis = !p.policy.observationConsent || !p.observation || p.observation.task !== p.id ? 'Relevant observed evidence is unknown.' : independent ? 'Host reports a matched unassisted attempt for this task; setup and recency were not supplied.' : 'A prior observation does not establish independent demonstration.';
      const refs = [...new Set([...used.values()].flatMap(f => f.refs))].map(r => sources.get(r));
      const artifact = { version, id: p.id, key: `visualaid-explainer-v1-${digest([identity, compositionIdentity, extensionsUsed, p.policy.allowInteraction])}`, lesson: p.lesson, task: p.task,
        parameters: p.parameters, hint, exercise, rows, allowVisuals, interactive: p.policy.allowInteraction, refs,
        scope: [...new Set([...used.values()].map(f => f.scope))], supportFirst: !!hint && !independent };
      const bindingSummary = [renderedScopes.has('source-backed') && 'source-backed bindings with host-checked references',
        renderedScopes.has('illustrative') && 'illustrative bindings (not observations)'].filter(Boolean).join(' and ');
      const result = structuredClone({ version, outcome: allowVisuals && visual ? 'visual' : 'text', artifact, receipt: { ...receipt,
        reason: `${allowVisuals && visual ? 'Use the visual and its text equivalent' : 'Use the text equivalent'}; this composition uses ${bindingSummary}.`,
        bindings: [...used.values()].map(({ id, kind, scope, refs }) => ({ id, kind, scope, refs })),
        ...(extensionChecks.length ? {extensions:extensionChecks} : {}),
        timing: { when: exercise ? 'before-exploration' : 'at-point-of-use', basis, selfReport: p.selfReport ? 'Learner report is separate from observations.' : 'not-supplied',
          support: hint ? independent ? 'optional-on-demand' : 'offer-before-task' : p.hint ? 'withheld-unverified-source' : 'none', mastery: 'not-assessed' } } });
      prepared.set(result, freeze(artifact)); return result;
    } catch (e) { return refuse(e instanceof MissingEvidence ? 'no-fit' : 'invalid', e.message); }
  } });
}
export function runtimeSpec(result) {
  check(prepared.has(result), 'Replay from the original host pack and proposal; only a prepared result can be mounted.');
  return structuredClone(prepared.get(result));
}
export const { calculate, readout, evaluateCurve, initialState, restoreState, transition, practice } = kernel;