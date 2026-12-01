import { readdir, readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog, createCatalogHost } from '../../src/catalog/index.mjs';
import { parseResponse } from './writers.mjs';
import { canonical } from '../../src/explainer/v2/validate.mjs';
import { readAssets } from '../../src/explainer/v2/images.mjs';

export const root = fileURLToPath(new URL('../../benchmarks/subjects/', import.meta.url));
export const levels = ['primary', 'secondary', 'university'];
export const capabilities = ['render.interact', 'render.motion', 'render.math', 'compute.expr'];
export const readJSON = async path => JSON.parse(await readFile(path, 'utf8'));
export async function optionalJSON(path) {
  try { return await readJSON(path); } catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}
export async function writeJSON(path, data) {
  await writeFile(`${path}.tmp`, JSON.stringify(data, null, 2) + '\n');
  await rename(`${path}.tmp`, path);
}
export const kinds = new Map(catalog.kinds.map(k => [k.id, k]));
export async function listCells() {
  const entries = await readdir(root, { withFileTypes: true });
  return entries.filter(e => e.isDirectory() && e.name !== 'out' && /^[a-z][a-z-]*$/.test(e.name))
    .map(e => e.name).sort().flatMap(subject => levels.map(level => `${subject}/${level}`));
}

export async function loadCell(id) {
  const dir = join(root, id);
  const [brief, passage, task, local] = await Promise.all([readJSON(join(dir, 'brief.json')),
    readFile(join(dir, 'passage.md'), 'utf8'), readFile(join(dir, 'task.md'), 'utf8'), optionalJSON(join(dir, 'asset.json'))]);
  const assets = [];
  if (local) {
    if (!/^[a-z0-9-]+\.(jpg|png)$/.test(local.file)) throw new Error('Expected a local raster filename.');
    const { file, ...admission } = local;
    assets.push({ ...admission, bytes: await readFile(join(dir, file)) });
  }
  const admissible = [...readAssets(assets).values()].filter(a => a.status === 'admitted' &&
    a.rights.display.status === 'allow' && a.rights.modelIngestion.status === 'allow');
  if (assets.length !== admissible.length) throw new Error('Local raster did not pass source admission and clearance.');
  const host = createCatalogHost(brief, { capabilities: [...capabilities, ...(admissible.length ? ['image.display'] : [])], assets });
  const discovery = host.discover();
  const checked = new Set(brief.sources.filter(s => s.status === 'checked').map(s => s.id));
  const claims = new Set(brief.claims.filter(c => c.modelInput === 'allow' && c.sources.every(id => checked.has(id))).map(c => c.id));
  const entities = new Set(brief.entities.filter(e => claims.has(e.label) && claims.has(e.description)).map(e => e.id));
  const clearance = { task: brief.task.id, claims: [...claims], entities: [...entities],
    relationships: brief.relationships.filter(r => claims.has(r.claim) && entities.has(r.from) && entities.has(r.to)).map(r => r.id),
    datasets: brief.datasets.filter(d => claims.has(d.claim) && d.rows.every(r => !r.entity || entities.has(r.entity))).map(d => d.id),
    assets: admissible.map(({ id, basis: { sha256, width, height } }) => ({ id, basis: { sha256, width, height } })),
    keep: brief.task.keep, ...(brief.task.dataset ? { primaryDataset: brief.task.dataset } : {}) };
  // Proposal authors need endpoint semantics and binding values, not just IDs.
  const evidence = { claims: Object.fromEntries(brief.claims.filter(c => claims.has(c.id)).map(c => [c.id, c.text])),
    entities: brief.entities.filter(e => entities.has(e.id)),
    relationships: brief.relationships.filter(r => clearance.relationships.includes(r.id)),
    datasets: brief.datasets.filter(d => clearance.datasets.includes(d.id)) };
  return { id, brief, passage, task, host, discovery, clearance, evidence };
}

export function promptFor(cell, repair) {
  const discovery = { ...cell.discovery, kinds: cell.discovery.kinds.filter(k => k.available)
    .map(({ id, schema, useWhen, notWhen, mustShow, relations }) => {
      if (!relations) return { id, schema, useWhen, notWhen, mustShow };
      const { relations: relationSchema, ...properties } = schema.properties;
      return { id, schema: { ...schema, properties:{...properties, relations:id==='staged-scene' ?
        'Array of legacy part relation IDs and/or up to five annotation records' : 'Optional array of 1–5 annotation records'} }, useWhen, notWhen, mustShow, relations };
    }) };
  return `${repair ? `Return a JSON array of exactly ${repair.failed.length} replacement proposals, in order.` : 'Follow discovery.plan. Return {"figures":[{"readerMustSee":"The reader must see …","proposal":{...}}, ...]} with 1–3 figures; prefer one strong figure. readerMustSee must end with → followed by comma-separated relation types or built-in.'} Each figure must independently answer the question at the learner’s level. When the objective requires spatial form or a changing physical state, draw the actual boundary, path, arrangement or visible state in an available Space, Scene, Image or staged kind; a labelled box or quantities alone do not stand in for it. For advanced tasks expose the checked mechanism, derivation, rate or change in a distribution when requested, not just its result. Check every clause in the objective: a caption or alternative cannot do the work of a missing mark. Repeating a kind is allowed for genuinely different content, not for the same picture with a different caption. The plan stays in this transport, never in a proposal. Use only the available kinds below. No markup, SVG, scripts, A2UI, URLs, invented labels or invented facts. A proposal has exactly version (1), task (cleared task ID), kind, caption (cleared claim ID), and fields (matching its schema). Bind the primary dataset and each keep ID if present.\n\nTASK\n${cell.task}\nPASSAGE\n${cell.passage}\nCLEARED IDS\n${JSON.stringify(cell.clearance)}\nCLEARED EVIDENCE\n${JSON.stringify(cell.evidence)}\nDISCOVERY\n${JSON.stringify(discovery)}${repair ? `\nREPAIR\nThese figures succeeded and are locked: ${JSON.stringify(repair.used)}. Fix or replace these entries:\n${JSON.stringify(repair.failed)}` : ''}`;
}

const error = (code, path, message, repair) => ({ code, path, severity: 'error', message, repair });
const shapeError = count => error('response-shape', '', `Expected ${count} proposals as one JSON array.`, 'Return an array with exactly the requested number of proposals.');
export function evaluate(cell, candidate, used, format = 3) {
  let result;
  try { result = cell.host.compile(candidate); } catch {
    return { ok: false, requestedKind: null, kind: null, diagnostics: [error('compiler-exception', '', 'Compiler threw unexpectedly.', 'Try a different representation.')] };
  }
  const diagnostics = [...result.diagnostics];
  if (result.ok && !modelClear(cell, result)) {
    diagnostics.push(error('uncleared-evidence', '/fields', 'Not all compiled content is cleared for model input.', 'Bind only cleared claims, datasets, entities, relations and assets.'));
  }
  const identity = result.ok && format >= 4 ? createHash('sha256').update(canonical([result.kind, result.spec])).digest('hex') : result.requestedKind;
  if (result.ok && used.has(identity)) diagnostics.push(format >= 4 ?
    error('duplicate-figure', '/fields', 'This rendered content already succeeded in another slot; changing only the caption does not distinguish it.', 'Show a different relation or choose a distinct view.') :
    error('duplicate-kind', '/kind', 'This kind already succeeded in another slot.', 'Choose a different kind.'));
  const ok = result.ok && !diagnostics.some(d => d.severity === 'error');
  if (ok) used.add(identity);
  return { ok, requestedKind: result.requestedKind, kind: ok ? result.kind : null, ...(ok ? { revision: result.revision, ...(format>=4 && {identity}) } : {}), diagnostics };
}

export function modelClear(cell, result) {
  return ['claims', 'entities', 'relationships', 'datasets'].every(k => result.bindings[k].every(id => cell.clearance[k].includes(id))) &&
    ['textTables', 'matrices', 'code'].every(k => !result.bindings[k].length) &&
    result.media.every(m => cell.clearance.assets.some(a => a.id === m.id));
}

export function proposalsFrom(raw, planned = false) {
  const response = parseResponse(raw);
  if (!planned) return response;
  if (Object.keys(response ?? {}).length !== 1 || !Array.isArray(response.figures) || response.figures.some(f =>
    Object.keys(f ?? {}).length !== 2 || !Object.hasOwn(f, 'proposal') || typeof f.readerMustSee !== 'string' ||
    !/^The reader must see [^\n\r<>]{3,220}$/i.test(f.readerMustSee.trim()))) return null;
  return response.figures.map(f => f.proposal);
}

// Reuse expected slot count and ordering identically for live assessment and replay.
export function assess(cell, turns, format = 1) {
  const slots = [];
  for (const [turn, { raw }] of turns.entries()) {
    const candidates = proposalsFrom(raw, turn === 0 && format >= 2);
    const counts=format>=3 ? [1,2,3] : [2,3];
    const valid = Array.isArray(candidates) && (turn === 0 ? counts.includes(candidates.length) : candidates.length === slots.filter(s => !s.at(-1).ok).length);
    const plan = turn===0 && format>=3 && valid ? parseResponse(raw).figures.map(f=>f.readerMustSee) : [];
    if (turn === 0) for (let i = 0; i < (valid ? candidates.length : format>=3 ? 1 : 2); i++) slots.push([]);
    const open = slots.filter(s => !s.at(-1)?.ok);
    const used = new Set(slots.filter(s => s.at(-1)?.ok).map(s => s.at(-1).identity ?? s.at(-1).requestedKind));
    for (const [i, slot] of open.entries()) {
      const proposal = valid ? candidates[i] : null;
      const line=plan[i];
      const types = line?.split('→').at(1)?.trim().split(/\s*,\s*/);
      const actual = proposal?.fields?.relations;
      const marks = Array.isArray(actual) ? [...new Set(actual.filter(r=>r && typeof r==='object').map(r=>r.type))] : [];
      const planMismatch=line && (!types || line.split('→').length!==2 || (marks.length ? types.length!==marks.length || !marks.every(type=>types.includes(type)) : types.join('')!=='built-in'));
      slot.push({ turn, proposal, ...(line && {readerMustSee:line}), ...(valid && !planMismatch ? evaluate(cell, proposal, used, format) : { ok: false, requestedKind: null, kind: null,
        diagnostics: [planMismatch ? error('relation-plan-mismatch','','The plan line must name the types actually used.','Use a matching plan and relation types.') : shapeError(turn === 0 ? (format>=3 ? '1–3' : '2 or 3') : open.length)] }) });
    }
  }
  return slots;
}

// Diagnostics can quote arbitrary invalid inputs. Only use them in a repair if
// those strings do not appear to contain path/URL or email-like input.
const clean = text => text.replace(/[\w.+-]+@[\w.-]+|(?:https?:\/\/|\/(?:home|Users|tmp|root)\/)[^\s"']+/g, '[redacted]');
const cleanValue = value => typeof value === 'string' ? clean(value) : Array.isArray(value) ? value.map(cleanValue) :
  value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, val]) => [clean(key), cleanValue(val)])) : value;
export async function author(cell, writer, dir) {
  await mkdir(dir, { recursive: true });
  const path = join(dir, 'run.json');
  const fingerprint = createHash('sha256').update(promptFor(cell)).digest('hex');
  const run = await optionalJSON(path) ?? { format: 4, cell: cell.id, fingerprint, turns: [], slots: [] };
  if (run.fingerprint !== fingerprint) throw new Error('Cell inputs changed; move its output directory aside before rerunning.');
  run.slots = assess(cell, run.turns, run.format);
  while (run.turns.length < 3 && (!run.turns.length || run.slots.some(s => !s.at(-1).ok))) {
    const final = run.slots.map(s => s.at(-1));
    const repair = run.turns.length ? { used: final.filter(s => s.ok).map(s => s.proposal), failed: final.filter(s => !s.ok).map(s => ({
      proposal: cleanValue(s.proposal), readerMustSee: s.readerMustSee ? clean(s.readerMustSee) : undefined,
      diagnostics: s.diagnostics.map(d => ({ ...d, path: clean(d.path), message: clean(d.message), repair: clean(d.repair) })),
    })) } : null;
    run.turns.push(await writer(promptFor(cell, repair)));
    run.slots = assess(cell, run.turns, run.format);
    await writeJSON(path, run);
  }
  const figures = readyForSelfCheck(cell, run.slots);
  if (figures.length && !run.selfCheck) {
    run.selfCheck = await writer(`${promptFor(cell)}\n\nSELF-CHECK (supersedes earlier output instructions)\nFor each supplied figure, compare the relation types actually used and the bound text alternative against its readerMustSee line, mustShow, the task and other figures. Identify the mark that actually makes the answer visible. If a figure misses the relation, is misleading, or repeats another view, revise once. Return an ordered JSON array, one entry per supplied slot: {"slot":1,"action":"confirm"} or {"slot":1,"action":"revise","proposal":{...}}. Do not add or remove slots.\n${JSON.stringify(figures)}`);
    replaySelfCheck(cell, run);
    await writeJSON(path, run);
  } else replaySelfCheck(cell, run);
  return run;
}

function readyForSelfCheck(cell, slots) {
  return slots.flatMap((history, i) => {
    const last = history.at(-1);
    if (!last.ok) return [];
    const result = cell.host.compile(last.proposal);
    if (!result.ok || !modelClear(cell, result)) return [];
    return [{ slot: i + 1, proposal: last.proposal, renderedKind: result.kind, alt: result.alt,
      ...(history[0].readerMustSee && {readerMustSee:history[0].readerMustSee}),
      mustShow: cell.discovery.kinds.find(k=>k.id===result.kind)?.mustShow ?? kinds.get(last.requestedKind).mustShow }];
  });
}

// A failed revision never overwrites the last renderable proposal. Keep the
// original or revised proposal and the check outcome separately for audit.
export function replaySelfCheck(cell, run) {
  if (!run.selfCheck) return;
  const checks = parseResponse(run.selfCheck.raw);
  const ready = readyForSelfCheck(cell, run.slots);
  const identity = ({slot,proposal}) => run.slots[slot-1].at(-1).identity ?? proposal.kind;
  const used = new Set(ready.map(identity));
  run.checks = ready.map(({ slot, proposal }, i) => {
    const entry = Array.isArray(checks) && checks.length === ready.length ? checks[i] : null;
    if (entry?.slot === slot && entry.action === 'confirm' && Object.keys(entry).length === 2) return { slot, status: 'confirmed' };
    if (entry?.slot !== slot || entry.action !== 'revise' || Object.keys(entry).length !== 3 || !Object.hasOwn(entry, 'proposal')) return { slot, status: 'invalid-response' };
    const prior = identity({slot,proposal});
    used.delete(prior);
    const revised = evaluate(cell, entry.proposal, used, run.format);
    if (!revised.ok) {
      used.add(prior);
      return { slot, status: 'rejected', diagnostics: revised.diagnostics };
    }
    if (revised.revision === run.slots[slot - 1].at(-1).revision) return { slot, status: 'unchanged' };
    run.slots[slot - 1].push({ ...revised, proposal: entry.proposal, turn: run.turns.length, selfCheck: true });
    return { slot, status: 'revised' };
  });
}
