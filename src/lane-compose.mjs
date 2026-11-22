import { isDeepStrictEqual as equal } from 'node:util';
import { sha256 } from './spec.mjs';
import { Buffer } from 'node:buffer';
import mechanics from '../browser/lane-rule.js';

/** @typedef {[number, number]} Point */
/** @typedef {{id: string, passer: Point, receiver: Point, defender: Point}} Scenario */
/** @typedef {{kind: 'unknown'} | {kind: 'demonstrated', skill: 'marker-overlap-v1', exampleId: string}} Evidence */
/** @typedef {{version: 1, evidence: Evidence, constraints: {offline: true, allowDiagram: boolean, reveal: 'after-prediction-or-skip'}} & (
 * {objective: 'predict-passing-lane', facts: {rule: 'marker-overlap-v1', scenario: Scenario}} |
 * {objective: 'state-passing-lane-rule' | 'inspect-match-footage', facts: {rule: 'marker-overlap-v1'}})} LaneIntent */
/** @typedef {{kind: 'support', offer: boolean, scenario: Scenario} | {kind: 'prediction', scenario: Scenario} | {kind: 'rule'} | {kind: 'no-fit'}} Block */
/** @typedef {{version: 1, rule: 'marker-overlap-v1'} & (
 * {route: 'support-first' | 'prediction-first', attemptKey: string, blocks: Block[]} |
 * {route: 'words-only' | 'no-fit', blocks: Block[]})} LaneArtifact */

const { rule } = mechanics;
const examples = [
  { id: 'worked-1', passer: [44, 60], receiver: [192, 60], defender: [102, 75] },
  { id: 'worked-2', passer: [38, 54], receiver: [194, 54], defender: [108, 89] },
];
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,59}$/.test(value);
const fail = message => { throw new TypeError(message); };
function fields(record, expected, name) {
  if (!record || typeof record !== 'object' || Array.isArray(record) ||
      !equal(Object.keys(record).sort(), expected.split(' ').sort())) fail(`${name}: expected fields ${expected}.`);
}
function checkIntent(input) {
  fields(input, 'version objective evidence facts constraints', 'intent');
  if (input.version !== 1) fail('Unsupported intent version.');
  if (!['predict-passing-lane', 'state-passing-lane-rule', 'inspect-match-footage'].includes(input.objective)) fail('Unsupported objective.');
  const predict = input.objective === 'predict-passing-lane';
  fields(input.facts, predict ? 'rule scenario' : 'rule', 'facts');
  if (input.facts.rule !== rule.id) fail('Unsupported lane rule.');
  if (predict) {
    const scenario = input.facts.scenario;
    fields(scenario, 'id passer receiver defender', 'scenario');
    if (!id(scenario.id)) fail('Invalid scenario id.');
    for (const role of ['passer', 'receiver', 'defender']) {
      const p = scenario[role];
      if (!Array.isArray(p) || p.length !== 2 || ![0, 1].every(i => Number.isInteger(p[i]) && p[i] >= 16 && p[i] <= (i ? rule.height : rule.width) - 16)) fail(`Invalid ${role} position.`);
    }
    if (equal(scenario.passer, scenario.receiver)) fail('The segment must have distinct endpoints.');
  }
  if (input.evidence?.kind === 'unknown') fields(input.evidence, 'kind', 'unknown evidence');
  else if (input.evidence?.kind === 'demonstrated') {
    fields(input.evidence, 'kind skill exampleId', 'demonstrated evidence');
    if (input.evidence.skill !== rule.id || !id(input.evidence.exampleId) || input.evidence.exampleId === input.facts.scenario?.id) fail('Expected relevant prior demonstration on a different scenario.');
  } else fail('Provide task-specific demonstrated evidence or explicit unknown.');
  const policy = input.constraints;
  fields(policy, 'offline allowDiagram reveal', 'constraints');
  if (policy.offline !== true || typeof policy.allowDiagram !== 'boolean' || policy.reveal !== 'after-prediction-or-skip') fail('Unsupported constraints: require offline, a diagram permission and prediction-or-skip reveal.');
}

export function laneAttemptKey(ruleId, { id: scenarioId, passer, receiver, defender }) {
  return `visualaid:lane:v1:${sha256(Buffer.from(JSON.stringify([ruleId, scenarioId, passer, receiver, defender])))}`;
}
const workedFor = s => examples.find(example => !['passer', 'receiver', 'defender'].every(role => equal(example[role], s[role])));

// Simulated offline authorship: chooses allowlisted blocks, never emits facts, code or prose.
function surrogate({ objective, constraints, evidence }) {
  if (objective === 'state-passing-lane-rule') return { route: 'words-only', layout: ['rule'] };
  if (objective === 'inspect-match-footage' || !constraints.allowDiagram) return { route: 'no-fit', layout: ['no-fit'] };
  if (evidence.kind === 'unknown') return { route: 'support-first', layout: ['support', 'prediction'] };
  return { route: 'prediction-first', layout: ['prediction', 'support'] };
}

const reasons = {
  'support-first': 'No task-specific evidence was supplied. Offer a separate worked example or let the learner go straight to predicting.',
  'prediction-first': 'The host reports a relevant prior demonstration. Start with a fresh prediction and leave support available.',
  'words-only': 'The task is to state the rule. A diagram adds no required evidence.',
};
function receiptFor(input, route) {
  const reason = route !== 'no-fit' ? reasons[route] : input.objective === 'inspect-match-footage'
    ? 'This objective needs actual match footage. The offline toy pitch is not evidence of what happened in a match.'
    : 'The host disallows a diagram. This prototype has no standalone words-only prediction component.';
  return {
    version: 1, author: { kind: 'simulated-offline', id: 'lane-layout-policy-v1', liveCalls: false },
    route, reason, objective: input.objective, evidenceBasis: structuredClone(input.evidence),
    validation: 'mechanically-checked', review: 'unreviewed', scope: 'illustrative; not a mastery verdict',
  };
}

/** @param {LaneIntent} input */
export function composeLane(input) {
  checkIntent(input);
  const { route, layout } = surrogate(input);
  const scenario = input.facts.scenario;
  const artifact = {
    version: 1, rule: rule.id, route,
    ...(layout.includes('prediction') ? { attemptKey: laneAttemptKey(rule.id, scenario) } : {}),
    blocks: layout.map(kind => kind === 'prediction' ? { kind, scenario: structuredClone(scenario) }
      : kind === 'support' ? { kind, offer: route === 'support-first', scenario: structuredClone(workedFor(scenario)) } : { kind }),
  };
  checkLaneArtifact(input, artifact);
  return { artifact, receipt: receiptFor(input, route) };
}

// Independently enforce the host's boundaries when consuming composed data.
/** @param {LaneIntent} input @param {LaneArtifact} artifact */
export function checkLaneArtifact(input, artifact) {
  checkIntent(input);
  const visual = input.objective === 'predict-passing-lane' && input.constraints.allowDiagram;
  fields(artifact, visual ? 'version rule route attemptKey blocks' : 'version rule route blocks', 'artifact');
  if (artifact.version !== 1 || artifact.rule !== input.facts.rule) fail('Artifact changes the version or rule.');
  if (!Array.isArray(artifact.blocks)) fail('Expected artifact blocks.');
  if (!visual) {
    const [route, kind] = input.objective === 'state-passing-lane-rule' ? ['words-only', 'rule'] : ['no-fit', 'no-fit'];
    if (artifact.route !== route || !equal(artifact.blocks, [{ kind }])) fail('Artifact violates objective or diagram constraints.');
  } else {
    const unknown = input.evidence.kind === 'unknown';
    const scenario = input.facts.scenario;
    const kinds = unknown ? ['support', 'prediction'] : ['prediction', 'support'];
    if (artifact.route !== (unknown ? 'support-first' : 'prediction-first') || !equal(artifact.blocks.map(b => b?.kind), kinds)) fail('Artifact does not follow evidence-based ordering.');
    const [support, prediction] = unknown ? artifact.blocks : [...artifact.blocks].reverse();
    if (!equal(prediction, { kind: 'prediction', scenario }) || artifact.attemptKey !== laneAttemptKey(rule.id, scenario)) fail('Artifact changes assessed facts or attempt key.');
    if (!equal(support, { kind: 'support', offer: unknown, scenario: workedFor(scenario) })) fail('Artifact changes optional support or worked-example facts.');
  }
  return true;
}

export function checkLaneReceipt(input, artifact, receipt) {
  if (!equal(receipt, receiptFor(input, artifact.route))) fail('Receipt does not match the checked composition.');
}
