import { createHash } from 'node:crypto';
import { acquireIllustration, prepareIllustration, reviewIllustration } from '../explainer/v2/index.mjs';
import { readFileSync } from 'node:fs';

function freeze(value) {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
  return Object.freeze(value);
}
export const version = 1;
export const defaultStyle = 'field-notes';
export const styles = freeze({
  'field-notes': {
    name: 'Field Notes', revision: 1,
    description: 'A reading plate: serif headlines, a left-hand caption rule, soft washes and rounded forms. Use it to trace a sequence while keeping the prose close.',
    theme: {paper:'#fbfaf7', ink:'#202922', neutral:'#495c51', primary:'#23543d', secondary:'#81501d', tertiary:'#634477'},
    imageDirection: 'Editorial field-guide gouache on warm off-white paper. Use restrained moss and ochre, soft flat washes, rounded silhouettes, and distinct dark contour lines. Place the main subject off-center with generous negative space.'
  },
  'technical-plate': {
    name: 'Technical Plate', revision: 1,
    description: 'A reference plate: system-sans headings, monospaced figure labels, ruled bands and heavier, crisp outlines. Use it when the reader needs to scan structure or compare exact values.',
    theme: {paper:'#f9fbff', ink:'#172839', neutral:'#415269', primary:'#16476e', secondary:'#7b3d32', tertiary:'#594176'},
    imageDirection: 'Technical manual illustration on cool near-white paper. Use navy contour lines, restrained muted rust, flat tonal fills, crisp edges, and an orderly orthogonal composition with a clear subject silhouette.'
  }
});
export const themes = freeze(Object.fromEntries(Object.entries(styles).map(([id, entry]) => [id, entry.theme])));
export const assets = freeze(Object.fromEntries(['browser.js','style.css','manifest.json'].map(name => [name, new URL(name, import.meta.url).href])));
export const manifest = freeze(JSON.parse(readFileSync(new URL(assets['manifest.json']), 'utf8')));

export function getStyle(id = defaultStyle) {
  if (typeof id !== 'string' || !Object.hasOwn(styles, id)) throw new TypeError('Unknown VisualAid style.');
  return styles[id];
}

// The host supplies only a cleared fictional subject, never learner or source records.
function illustrationInput(input) {
  if (!input || Object.getPrototypeOf(input) !== Object.prototype ||
      Object.keys(input).length !== 3 || !['id','subject','style'].every(key => Object.hasOwn(input,key)) ||
      typeof input.style !== 'string' || typeof input.subject !== 'string' || !input.subject.trim() || input.subject.length > 280) {
    throw new TypeError('Supply only id, cleared fictional subject, and named style.');
  }
  const style = getStyle(input.style);
  return { id: input.id, prompt: `${input.subject.trim()} ${style.imageDirection} No text, numbers, labels, or documentary claims.` };
}
export function styledIllustrationRequest(input) {
  return prepareIllustration(illustrationInput(input));
}

// Ask once through the existing gate. No route selection, paid fallback or model-based review.
export async function acquireStyledIllustration(input, imageHost, inspect) {
  const wire = illustrationInput(input);
  const request = prepareIllustration(wire);
  const fallback = status => ({ status, style:input.style, sceneId:request.sceneId, fallback:'Use a vetted diagram or text; no image is displayed.' });
  // Without a reviewer no route is called. Disabled still has its normal gate result.
  if (imageHost && imageHost.route !== 'disabled' && typeof inspect !== 'function') return {...fallback('reviewer-required'), called:false};
  const pending = await acquireIllustration(wire, imageHost);
  if (pending.status !== 'review-required') return {...fallback(pending.status), called:pending.called};
  try {
    const style = getStyle(input.style);
    let reviewBasis;
    const admission = reviewIllustration(pending,(bytes, details) => {
      const origin = details.provenance;
      if (origin.sceneId !== request.sceneId || origin.route !== imageHost.route ||
          origin.adapterId !== imageHost.authorization.adapterId || origin.authorization !== 'granted' ||
          origin.simulation !== (origin.route === 'simulated')) throw new Error('Unverified origin.');
      const review = inspect(bytes,{ ...details, origin:details.provenance, style:input.style, direction:style.imageDirection, subject:input.subject });
      const visuallyChecked = review?.basis === 'host-visual-review' && review.subjectFit === 'checked' && review.styleFit === 'checked';
      const fixtureOnly = review?.basis === 'fixture-identity-only' && origin.simulation === true;
      if (review?.style !== input.style || !(visuallyChecked || fixtureOnly)) throw new Error('Subject and style review are required.');
      const { sha256, reviewer, alt } = review;
      if (typeof alt !== 'string' || !alt.trim()) throw new Error('A descriptive text equivalent is required.');
      reviewBasis = review.basis;
      return {sha256, reviewer, alt};
    });
    return {status:'admitted', called:true, style:input.style, reviewBasis, admission};
  } catch {
    return {...fallback('review-rejected'), called:true};
  }
}

const canonical = value => JSON.stringify(value,(_key, next) => next && typeof next === 'object' && !Array.isArray(next)
  ? Object.fromEntries(Object.keys(next).sort().map(key => [key,next[key]])) : next);
export const replayDigest = value => createHash('sha256').update(canonical(value)).digest('hex');
