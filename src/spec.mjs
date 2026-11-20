import { createHash } from 'node:crypto';

/** @typedef {{version:1, id:string, title:string}} Base */
/** @typedef {'outside'|'inside'} Side */
/** @typedef {Base & (
 * {objective:'compare-legibility', caption:string} |
 * {objective:'trace-crossing', before:{striped:Side, plain:Side}, after:{striped:Side, plain:Side}} |
 * {objective:'adjust-volume', mixtureUnit:'L', coverUnit:'cm', greens:number, browns:number, coverDepth:number} |
 * {objective:'compare-counts', unit:'books', rows:{label:string,value:number}[]} |
 * {objective:'inspect-real-photo', assetId:string} |
 * {objective:'imagine-fictional-scene', sceneId:string, purpose:'fictional-illustration'} |
 * {objective:'state-a-rule', rule:string}
 * )} Spec */

const objectives = new Map([
  ['compare-legibility', ['typed', 'The same frame needs a controlled comparison, not two newly composed images.', ['caption']]],
  ['trace-crossing', ['typed', 'Exact token positions on both sides of a boundary are the evidence.', ['before', 'after']]],
  ['adjust-volume', ['typed', 'Counts, units and an adjustable total need deterministic rendering.', ['mixtureUnit', 'coverUnit', 'greens', 'browns', 'coverDepth']]],
  ['compare-counts', ['typed', 'A common scale and exact values are better served by a chart and table.', ['unit', 'rows']]],
  ['inspect-real-photo', ['sourced', 'The learner must inspect a real view; a generated substitute would change the task.', ['assetId']]],
  ['imagine-fictional-scene', ['generated', 'Composition and visual depth contribute to this fictional scene; it is not evidence.', ['sceneId', 'purpose']]],
  ['state-a-rule', ['text', 'Reading the rule directly is easier than decoding a visual that adds no relationship.', ['rule']]],
]);

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const isRecord = x => x !== null && typeof x === 'object' && !Array.isArray(x);
export const isId = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(x);
export const isText = (x, max = 200) => typeof x === 'string' && x.length <= max && x.trim() === x && x.length > 0 && !/[<>\u0000-\u001f\u007f]/u.test(x);
export const integer = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
export const exact = (x, keys) => isRecord(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
const state = (x, striped, plain) => exact(x, ['striped', 'plain']) && x.striped === striped && x.plain === plain;

/** Validate untrusted JSON before rendering or dispatching. Never confers approval. */
export function validateSpec(input) {
  const stop = (validation, issue) => ({ validation, issue });
  if (!isRecord(input) || !Number.isInteger(input.version)) return stop('invalid', 'Expected an object with an integer version.');
  if (input.version !== 1) return stop('unsupported', 'Only spec version 1 is supported.');
  if (!isId(input.id) || !isText(input.title, 80) || typeof input.objective !== 'string') return stop('invalid', 'Invalid id, title or objective. Use plain text, not markup.');
  const choice = objectives.get(input.objective);
  if (!choice) return stop('unsupported', 'No component for this objective.');
  if (!exact(input, ['version', 'id', 'title', 'objective', ...choice[2]])) return stop('invalid', 'Unexpected or missing fields for this objective.');
  let issue;
  switch (input.objective) {
    case 'compare-legibility':
      if (!isText(input.caption, 64)) issue = 'Supply one plain-text caption shared by both treatments.';
      break;
    case 'trace-crossing':
      if (!state(input.before, 'outside', 'outside') || !state(input.after, 'inside', 'outside')) issue = 'Both must start outside; only the striped token enters.';
      break;
    case 'adjust-volume':
      if (input.mixtureUnit !== 'L' || input.coverUnit !== 'cm') issue = 'Mixture uses L; cover depth uses cm, not a volume.';
      else if (!integer(input.greens, 0, 6) || !integer(input.browns, 0, 6) || !integer(input.coverDepth, 1, 10)) issue = 'Use integer counts from 0–6 and a cover depth from 1–10 cm.';
      break;
    case 'compare-counts':
      if (input.unit !== 'books' || !Array.isArray(input.rows) || !integer(input.rows.length, 2, 6) ||
          !input.rows.every(row => exact(row, ['label', 'value']) && isText(row.label, 25) && integer(row.value, 0, 100)) ||
          new Set(input.rows.map(row => row.label)).size !== input.rows.length) issue = 'Expected 2–6 uniquely labeled counts of books (integers 0–100).';
      break;
    case 'inspect-real-photo':
      if (!isId(input.assetId)) issue = 'Use a local asset identifier, not a URL or filename.';
      break;
    case 'imagine-fictional-scene':
      if (input.purpose !== 'fictional-illustration' || !isId(input.sceneId)) issue = 'Only registered fictional illustrations are eligible; not documentary or high-stakes evidence.';
      break;
    case 'state-a-rule':
      if (!isText(input.rule, 260)) issue = 'Supply a plain-text rule.';
      break;
  }
  if (issue) return stop('invalid', issue);
  return { validation: 'valid', route: choice[0], reason: choice[1], spec: /** @type {Spec} */ (input) };
}

// Stable key ordering for review receipts; input has already passed the exact spec checks.
const canonical = x => Array.isArray(x) ? x.map(canonical) : isRecord(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canonical(x[k])])) : x;
export const reviewKey = (spec, media = null) => sha256(JSON.stringify(['visualaid-render-v1', canonical(spec), canonical(media)]));
