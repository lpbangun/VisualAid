import { esc } from './view.mjs';
import { checkLaneArtifact, checkLaneReceipt } from './lane-compose.mjs';
import mechanics from '../browser/lane-rule.js';

const { rule, evaluate, mechanism } = mechanics;
const labels = { unknown: 'Unknown evidence', demonstrated: 'Prior demonstration', changed: 'Changed facts', words: 'Words only', 'no-fit': 'No fit' };
const routeLabels = { 'support-first': 'Support offered first', 'prediction-first': 'Prediction first', 'words-only': 'Words only', 'no-fit': 'No fit' };
const players = [['Passer', 'passer', 'P'], ['Receiver', 'receiver', 'R'], ['Defender', 'defender', 'D']];

function field(s, openTable = false) {
  const [ax, ay] = s.passer;
  const [bx, by] = s.receiver;
  return `<figure class="field">
<svg viewBox="0 0 ${rule.width} ${rule.height + 15}" aria-hidden="true" focusable="false" class="pitch">
<rect x="4" y="4" width="232" height="132" rx="5" class="boundary"/>
<path d="M120 4v132 M4 43h22v54H4 M236 43h-22v54h22" class="markings"/>
<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="segment"/>
${players.map(([, role, letter]) => {
  const [x, y] = s[role];
  const defender = role === 'defender';
  return `<g class="marker ${role}" data-x="${x}" data-y="${y}"><circle cx="${x}" cy="${y}" r="${defender ? rule.radius : 6}"/><text x="${x}" y="${defender ? (y > 114 ? y - 11 : y + 17) : y + 2.8}">${letter}</text></g>`;
}).join('')}
<path class="scale" d="M7 143v6m0 -3h40m0 -3v6"/><text class="scale-label" x="51" y="149">40 units</text>
</svg><figcaption><span><b>P</b> Passer</span><span><b>R</b> Receiver</span><span><b>D</b> Defender · ring = 8-unit reach</span><span><i aria-hidden="true"></i> Straight pass</span></figcaption></figure>
<details class="positions"${openTable ? ' open' : ''}><summary>Pitch positions in words</summary>
<p>Grid: ${rule.width} by ${rule.height} units. Start at the top left: x increases right; y increases down. The pass is the segment from P to R. The defender’s circle has radius ${rule.radius} units.</p>
<table><caption>Marker centres</caption><thead><tr><th scope="col">Marker</th><th scope="col">x</th><th scope="col">y</th></tr></thead><tbody>
${players.map(([label, role, letter]) => `<tr><th scope="row">${label} (${letter})</th><td>${s[role][0]}</td><td>${s[role][1]}</td></tr>`).join('')}
</tbody></table></details>`;
}
function support(block, name) {
  const result = evaluate(block.scenario);
  return `<aside class="card support" data-block="support"><p class="kicker">OPTIONAL SUPPORT</p><h3>See how the rule works</h3>
${block.offer ? `<p>Start with a worked example, or go straight to <a href="#${name}-task">your prediction</a>. Either is fine.</p>` : '<p>Use these if you get stuck. You can predict without opening either.</p>'}
<details data-support="worked"><summary>Open the worked example</summary><p class="example-id">Example pitch · different positions from your task</p>
${field(block.scenario)}<p class="example-result"><strong>Example: ${result}.</strong> ${esc(mechanism(result))}</p></details>
<details data-support="hint"><summary>Show a hint</summary><p>${esc(rule.hint)}</p></details>
</aside>`;
}
function prediction(block, name) {
  return `<section class="card prediction" data-block="prediction"><p class="kicker">YOUR TASK</p><h3 tabindex="-1" id="${name}-task">Predict and explain</h3>
<p>If the pass travels straight from P to R, does the defender’s 8-unit circle touch or cross the segment?</p>
${field(block.scenario)}
<noscript><p>JavaScript is required to save your prediction or reveal feedback. The pitch and position facts remain available above.</p></noscript>
<form hidden><fieldset><legend>Your prediction</legend><div class="choices">
<label><input type="radio" name="${name}-choice" value="open" required> Open lane</label>
<label><input type="radio" name="${name}-choice" value="blocked" required> Blocked lane</label>
</div></fieldset>
<label class="reason-label" for="${name}-reason">Why? <span>Use something you notice about the positions.</span></label>
<textarea id="${name}-reason" required rows="2" maxlength="500"></textarea>
<p class="reason-note">Your reason is saved on this device, not graded.</p>
<div class="actions"><button type="submit">Reveal after prediction</button><button class="secondary" type="button" data-skip>Skip to explanation</button></div></form>
<div class="feedback" role="status" aria-atomic="true"></div>
<p class="storage" role="status"></p></section>`;
}
function recordLinks(name, visual) {
  return `<details class="records"><summary>Inspect this composition</summary><ul>
<li><a href="${name}.intent.json">Host input</a></li><li><a href="${name}.artifact.json">Declarative artifact</a></li><li><a href="${name}.receipt.json">Route receipt</a></li>
${visual ? `<li><a href="${name}.a2ui.json">A2UI mapping</a> <span>(checked locally; render not run)</span></li>` : ''}</ul></details>`;
}
function caseSection({ name, artifact, receipt }) {
  const visual = 'attemptKey' in artifact;
  return `<section class="case" id="${name}" data-case="${name}"${visual ? ` data-attempt="${artifact.attemptKey}" data-evidence="${esc(JSON.stringify(receipt.evidenceBasis))}" data-route="${artifact.route}"` : ''}>
<header class="case-head"><div><p class="kicker">${routeLabels[artifact.route]}</p><h2 id="${name}-heading" tabindex="-1">${labels[name] ?? 'Host input'}</h2><p>${esc(receipt.reason)}</p></div>
${visual ? '<button class="secondary" type="button" data-rearrange hidden>Swap panel order</button>' : ''}</header>
${name === 'changed' ? '<p class="change-note">Same scenario ID as Unknown evidence, new defender position. Make a new prediction from these facts.</p>' : ''}
${visual ? `<details class="rule-brief"><summary>Read the toy rule</summary><p>${esc(rule.statement)}</p></details>` : ''}
<div class="${visual ? 'composition' : 'control'}">${artifact.blocks.map(b => {
  if (b.kind === 'prediction') return prediction(b, name);
  if (b.kind === 'support') return support(b, name);
  if (b.kind === 'rule') return `<div class="card"><h3>The passing-lane rule</h3><p>${esc(rule.statement)}</p><p>No diagram or prediction is needed just to state the rule.</p></div>`;
  return `<div class="card"><h3>No aid composed</h3><p>${esc(receipt.reason)}</p><p>No substitute visual or learner attempt was generated.</p></div>`;
}).join('\n')}</div>${recordLinks(name, visual)}</section>`;
}

export function renderLaneReview(cases) {
  if (!cases.length || new Set(cases.map(c => c.name)).size !== cases.length) throw new TypeError('Expected distinct review cases.');
  for (const { name, input, artifact, receipt } of cases) {
    if (!/^[a-z][a-z0-9-]{0,59}$/.test(name)) throw new TypeError('Invalid case name.');
    checkLaneArtifact(input, artifact);
    checkLaneReceipt(input, artifact, receipt);
  }
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'">
<title>Read the passing lane · VisualAid</title><link rel="stylesheet" href="lane.css">
<script src="lane-rule.js" defer></script><script src="lane-session.js" defer></script></head>
<body><header class="top"><div class="wrap mast"><strong>◈ VisualAid</strong><span>OFFLINE TEACHING LAB / 02</span></div></header>
<main class="wrap"><header class="hero"><p class="kicker">FOOTBALL · SPATIAL REASONING</p><h1>Read the passing lane<span>.</span></h1>
<p>Same rule, different support. Predict what happens in an illustrative pitch, not a real match.</p>
<p class="simulation"><strong>Simulated offline author</strong> · A fixed local policy composes these cases from typed host inputs. No model or learner-level inference.</p></header>
${cases.length > 1 ? `<nav aria-label="Review cases">${cases.map(c => `<a href="#${c.name}">${esc(labels[c.name] ?? c.name)}</a>`).join('')}</nav>` : ''}
${cases.map(caseSection).join('\n')}</main><footer class="wrap foot"><p>Standalone prototype · not a lesson host or learner record.</p><p>Mechanical checks are not a teaching verdict.</p></footer></body></html>\n`;
}
