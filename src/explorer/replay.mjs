import { createExplainerHost } from '../explainer/v2/index.mjs';
import { getStyle, replayDigest, themes } from './index.mjs';

const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const plain = value => value && Object.getPrototypeOf(value) === Object.prototype;
function shape(value, required, optional = []) {
  return plain(value) && required.every(k => Object.hasOwn(value,k)) && Object.keys(value).every(k => required.includes(k) || optional.includes(k));
}
const prose = (value, length) => typeof value === 'string' && value.length <= length && !!value.trim() && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
function requireMatch(condition, message) { if (!condition) throw new TypeError(message); }

export function inspectReplay(replay, { assets = [], extensions = [] } = {}) {
  requireMatch(shape(replay,['id','origin','passage','writerPrompt','style','brief','draft'],['photos']), 'Invalid replay fields.');
  const {id, origin, passage, writerPrompt, style, brief, draft} = replay;
  requireMatch(typeof id === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(id) && prose(passage,12000) && prose(writerPrompt,16000), 'Invalid replay ID, passage or writer prompt.');
  requireMatch(origin?.kind === 'fixture' ? shape(origin,['kind']) : shape(origin,['kind','evidenceId','sha256']) && origin.kind === 'external-writer' &&
    typeof origin.evidenceId === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/.test(origin.evidenceId) && hex(origin.sha256), 'External replays need an evidence ID and receipt digest.');
  const styleDefinition = getStyle(style);
  requireMatch(typeof style === 'string' && plain(brief) && plain(draft) && !Object.hasOwn(brief,'observation') && !Object.hasOwn(brief,'selfReport') &&
    brief.policy?.observationConsent === false, 'Exclude learner context from replay bundles.');
  requireMatch(draft.mode !== 'visual' || draft.theme === style, 'The writer declaration must select the exact named style in theme.');
  const photos = replay.photos ?? [];
  requireMatch(Array.isArray(photos) && photos.length <= 4, 'Supply at most four admitted local photo records.');
  const photoAssets = photos.map(photo => {
    requireMatch(shape(photo,['id','manifest','rights','base64']) && typeof photo.base64 === 'string' && photo.base64.length <= 11_200_000 &&
      /^[A-Za-z0-9+/]+=*$/.test(photo.base64) && photo.rights?.display?.status === 'allow', 'Photo replay needs host display permission, pinned metadata and local base64 bytes.');
    const bytes = Buffer.from(photo.base64,'base64');
    requireMatch(bytes.toString('base64') === photo.base64, 'Expected canonical base64 photo bytes.');
    return {id:photo.id, kind:'photo', manifest:photo.manifest, rights:photo.rights, bytes};
  });
  // Fresh host on reopen; no artifact or render projection is trusted from the file.
  const hostOptions = {themes, assets:[...assets,...photoAssets], extensions};
  const host = createExplainerHost(brief, hostOptions), candidate = host.compile(draft);
  requireMatch(candidate.outcome === draft.mode && (candidate.artifact || (draft.mode === 'no-fit' && !candidate.diagnostics.length)),
    `Replay did not compile as declared (${candidate.diagnostics[0]?.code ?? candidate.outcome}).`);
  const digest = replayDigest({replay,styleRevision:styleDefinition.revision});
  return {digest, revision:candidate.artifact?.revision ?? null, outcome:candidate.outcome, diagnostics:candidate.diagnostics, host, hostOptions, candidate};
}

export function importReplay(bundle, options) {
  requireMatch(shape(bundle,['version','replay','review']) && bundle.version === 1, 'Expected a version 1 replay bundle with separate host review.');
  const {replay, review} = bundle;
  const {host, hostOptions, candidate, digest, revision, outcome} = inspectReplay(replay, options);
  requireMatch(shape(review,['replaySha256','revision','reviewer','display','writerPrompt','sourceFit','pixels','instruction']) &&
    review.replaySha256 === digest && review.revision === revision && prose(review.reviewer,80) &&
    review.display === 'cleared' && review.writerPrompt === 'cleared' && review.sourceFit === 'checked' &&
    review.instruction === 'checked' && review.pixels === (outcome === 'visual' ? 'checked' : 'not-applicable'), 'Exact replay and compiled revision require a cleared host review.');
  let projection = null;
  if (revision) {
    const {reviewer, sourceFit, pixels, instruction} = review;
    const archive = host.archive(host.approve(candidate,{revision, reviewer, sourceFit, pixels, instruction}));
    const freshHost = createExplainerHost(replay.brief, hostOptions);
    const reopened = freshHost.reopen(archive);
    requireMatch(reopened.ok, 'Approved archive did not reopen on a fresh host.');
    projection = freshHost.render(reopened.release);
  }
  const {id, origin, passage, writerPrompt, style, draft, brief:{title,task}} = replay;
  return {id, origin, passage, writerPrompt, style, declaration:structuredClone(draft), title, question:task.prompt, gaps:task.gaps ?? [],
    projection, approval:{revision, replaySha256:digest, reviewer:review.reviewer}, outcome};
}
