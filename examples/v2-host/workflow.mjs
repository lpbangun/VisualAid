import { createExplainerHost, readStored, writeStored } from '@visualaid/core/explainer/v2';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';

export function prepare(brief, draft, edit) {
  const host = createExplainerHost(brief);
  const initial = host.compile(draft);
  const result = edit === undefined || !initial.artifact ? initial : host.revise(initial, initial.artifact.revision, edit);
  return { host, initial, result };
}

export const summary = ({ outcome, artifact, diagnostics, retained }) => ({
  outcome, revision: artifact?.revision ?? null, parent: artifact?.parent ?? null,
  stateKey: artifact?.stateKey ?? null, diagnostics, review: artifact ? 'required-before-release' : 'no-candidate',
  ...(retained !== undefined ? { retained } : {}),
});

// Host-only reconstruction input, NOT the model-cleared authorBrief(). Keep
// the source facts and decisions that affect identity, not live learner context.
function authorWork({ version, id, title, objective, task, policy, claims, sources, entities, relationships, datasets, supports }) {
  const { visuals, interaction, preferWords, followUp } = policy;
  return { version, id, title, objective, task,
    policy: { visuals, interaction, preferWords, followUp, observationConsent: false }, // schema constant, not actual consent
    claims, sources, entities, relationships,
    ...(datasets === undefined ? {} : { datasets }), ...(supports === undefined ? {} : { supports }) };
}

function branch(brief, draft, edit, prepared) {
  return { kind: 'unapproved-author-branch', approval: null,
    brief, draft, ...(edit === undefined ? {} : { edit }), prepared };
}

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

export async function saveAuthor(store, { brief, draft, edit, result }) {
  const prepared = summary(result);
  const value = branch(authorWork(brief), draft, edit, prepared);
  const key = prepared.revision;
  const prior = await readStored(store, key);
  if (!prior.ok) throw new Error(prior.message);
  if (prior.record) {
    if (prior.record.token !== key || !isDeepStrictEqual(prior.record.value, value)) {
      throw new Error('Existing author record differs; keep it unchanged. The host decides retention.');
    }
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
  try {
    const brief = authorWork(value.brief);
    const { result } = prepare(brief, value.draft, value.edit);
    const prepared = summary(result);
    if (token === revision && prepared.revision === revision &&
        isDeepStrictEqual(value, branch(brief, value.draft, value.edit, prepared))) {
      return { kind: value.kind, token, ...prepared, approval: null };
    }
  } catch {
    // Do not echo diagnostics from untrusted saved input; even a field name could contain learner data.
  }
  throw new Error('Author record is not reconstructible author work; keep it unchanged. The host decides retention.');
}
