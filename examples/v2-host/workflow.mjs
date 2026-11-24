import { createExplainerHost, readStored, writeStored } from '@visualaid/core/explainer/v2';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';

export function prepare(brief, draft, edit) {
  const host = createExplainerHost(brief);
  const initial = host.compile(draft);
  const result = edit === undefined || !initial.artifact ? initial : host.revise(initial, initial.artifact.revision, edit);
  return { host, initial, result };
}

export const summary = ({ outcome, artifact, diagnostics, receipt, retained }) => ({
  outcome, revision: artifact?.revision ?? null, parent: artifact?.parent ?? null,
  stateKey: artifact?.stateKey ?? null, diagnostics, review: artifact ? 'required-before-release' : 'no-candidate',
  ...(receipt ? { timing: receipt.timing } : {}), ...(retained !== undefined ? { retained } : {}),
});

// Single local author, immutable files. Not a production store, crash-safe write, or cross-process lock.
export function authorStore(dir) {
  function file(key) {
    if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Use an exact prepared revision as the author key.');
    return new URL(`${key}.json`, dir);
  }
  return {
    async read(key) {
      try { return JSON.parse(await readFile(file(key), 'utf8')); }
      catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    },
    async compareAndSwap(key, expected, value) {
      if (expected !== null) return { status: 'conflict' }; // never replace history
      await mkdir(dir, { recursive: true });
      try { await writeFile(file(key), JSON.stringify({ token: key, value }, null, 2) + '\n', { flag: 'wx' }); }
      catch (error) { if (error.code === 'EEXIST') return { status: 'conflict' }; throw error; }
      return { status: 'written', token: key };
    },
  };
}

export async function saveAuthor(store, value) {
  const key = value.prepared.revision;
  const prior = await readStored(store, key);
  if (!prior.ok) throw new Error(prior.message);
  if (prior.record) {
    if (!isDeepStrictEqual(prior.record.value, value)) throw new Error('Existing author record differs; keep it and investigate.');
    return prior.record;
  }
  const saved = await writeStored(store, key, null, value);
  if (!saved.ok) throw new Error(saved.message);
  return saved.record;
}

export async function readAuthor(store, revision) {
  const got = await readStored(store, revision);
  if (!got.ok || !got.record) throw new Error(`Cannot read author record: ${got.code ?? 'not-found'}`);
  const { value, token } = got.record;
  if (value.kind !== 'unapproved-author-branch' || value.approval !== null) throw new Error('Not an unapproved author record.');
  const { result } = prepare(value.brief, value.draft, value.edit);
  const prepared = summary(result);
  if (prepared.revision !== revision || token !== revision || !isDeepStrictEqual(prepared, value.prepared)) {
    throw new Error('Author record does not reconstruct to the stored revision. Keep it and investigate.');
  }
  return { kind: value.kind, token, ...prepared, approval: null };
}
