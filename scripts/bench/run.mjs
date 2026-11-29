import { readdir, readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog, createCatalogHost } from '../../src/catalog/index.mjs';
import { parseResponse } from './writers.mjs';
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
  return { id, brief, passage, task, host, discovery, clearance };
}

export function promptFor(cell, repair) {
  return `Produce ${repair ? `exactly ${repair.failed.length} replacement proposal(s), in the listed order` : '2 or 3 proposals'} as a JSON array. Each proposal must independently answer the question at the learner's level. Choose different kinds, preferably different families; prefer a purposeful visual or interaction over a second presentation of the same table. Use only built, available discovery kinds. No markup, SVG, scripts, A2UI, URLs, invented labels or invented facts. All named facts must be references to cleared IDs. A proposal has exactly version (1), task (the cleared task ID), kind, caption (a cleared claim ID), and fields (matching the selected kind schema). Bind the primary dataset and each keep ID if present. Use the source data, not invented values.\n\nTASK\n${cell.task}\nPASSAGE\n${cell.passage}\nCLEARED EVIDENCE IDS\n${JSON.stringify(cell.clearance)}\nDISCOVERY\n${JSON.stringify(cell.discovery)}${repair ? `\nREPAIR\nThese kinds already succeeded and cannot be reused: ${JSON.stringify(repair.used)}. Fix or replace the following entries:\n${JSON.stringify(repair.failed)}` : ''}`;
}

const error = (code, path, message, repair) => ({ code, path, severity: 'error', message, repair });
const shapeError = count => error('response-shape', '', `Expected ${count} proposals as one JSON array.`, 'Return an array with exactly the requested number of proposals.');
export function evaluate(cell, candidate, used) {
  let result;
  try { result = cell.host.compile(candidate); } catch {
    return { ok: false, requestedKind: null, kind: null, diagnostics: [error('compiler-exception', '', 'Compiler threw unexpectedly.', 'Try a different representation.')] };
  }
  const diagnostics = [...result.diagnostics];
  if (result.ok && result.media.some(m => !cell.clearance.assets.some(a => a.id === m.id))) {
    diagnostics.push(error('uncleared-asset', '/fields', 'No such raster is cleared for the writer.', 'Select a non-image kind.'));
  }
  if (result.ok && used.has(result.requestedKind)) diagnostics.push(error('duplicate-kind', '/kind', 'This kind already succeeded in another slot.', 'Choose a different kind.'));
  const ok = result.ok && !diagnostics.some(d => d.severity === 'error');
  if (ok) used.add(result.requestedKind);
  return { ok, requestedKind: result.requestedKind, kind: ok ? result.kind : null, ...(ok ? { revision: result.revision } : {}), diagnostics };
}

// Reuse expected slot count and ordering identically for live assessment and replay.
export function assess(cell, turns) {
  const slots = [];
  for (const [turn, { raw }] of turns.entries()) {
    const candidates = parseResponse(raw);
    const valid = Array.isArray(candidates) && (turn === 0 ? [2, 3].includes(candidates.length) : candidates.length === slots.filter(s => !s.at(-1).ok).length);
    if (turn === 0) for (let i = 0; i < (valid ? candidates.length : 2); i++) slots.push([]);
    const open = slots.filter(s => !s.at(-1)?.ok);
    const used = new Set(slots.filter(s => s.at(-1)?.ok).map(s => s.at(-1).requestedKind));
    for (const [i, slot] of open.entries()) {
      const proposal = valid ? candidates[i] : null;
      slot.push({ turn, proposal, ...(valid ? evaluate(cell, proposal, used) : { ok: false, requestedKind: null, kind: null,
        diagnostics: [shapeError(turn === 0 ? '2 or 3' : open.length)] }) });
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
  const run = await optionalJSON(path) ?? { format: 1, cell: cell.id, fingerprint, turns: [], slots: [] };
  if (run.fingerprint !== fingerprint) throw new Error('Cell inputs changed; move its output directory aside before rerunning.');
  run.slots = assess(cell, run.turns);
  while (run.turns.length < 3 && (!run.turns.length || run.slots.some(s => !s.at(-1).ok))) {
    const final = run.slots.map(s => s.at(-1));
    const repair = run.turns.length ? { used: final.filter(s => s.ok).map(s => s.requestedKind), failed: final.filter(s => !s.ok).map(s => ({
      proposal: cleanValue(s.proposal),
      diagnostics: s.diagnostics.map(d => ({ ...d, path: clean(d.path), message: clean(d.message), repair: clean(d.repair) })),
    })) } : null;
    run.turns.push(await writer(promptFor(cell, repair)));
    run.slots = assess(cell, run.turns);
    await writeJSON(path, run);
  }
  return run;
}
