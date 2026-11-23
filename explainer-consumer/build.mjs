// External host, run outside the source package against the unpacked npm tarball.
import { mkdir, readFile, copyFile, writeFile } from 'node:fs/promises';
import { assets, createExplainerHost, runtimeSpec } from '@visualaid/core/explainer';
import { costGap } from './cost-gap.mjs';
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const at = file => new URL(`../site/explainers/${file}`, import.meta.url);
const write = (name, data) => writeFile(at(name), data);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = x => JSON.stringify(x).replace(/</g, '\\u003c');
const csp = "default-src 'none'; script-src 'self' file:; style-src 'self' file:; base-uri 'none'; form-action 'none'; object-src 'none'";
const doc = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${esc(title)} · VisualAid</title><link rel="stylesheet" href="reader.css"><link rel="stylesheet" href="explainer.css"><script defer src="kernel.js"></script><script defer src="runtime.js"></script><script defer src="cost-gap.js"></script><script defer src="reader.js"></script></head><body><header class="host-top"><a href="index.html">VisualAid <span> / </span> Notebook</a><span>Local host example</span></header><main>${body}</main><footer>Standalone. No grades, chat messages or learner records are sent anywhere.</footer></body></html>\n`;
await mkdir(at(''), { recursive: true });
for (const [from, to] of [[assets.kernel, 'kernel.js'], [assets.runtime, 'runtime.js'], [assets.style, 'explainer.css'], ...['cost-gap.js', 'reader.js', 'reader.css'].map(n => [new URL(n, import.meta.url), n])]) await copyFile(new URL(from), at(to));
const names = ['compost', 'photosynthesis', 'mirror', 'print-shop'];
const byName = Object.fromEntries(await Promise.all(names.map(async n => [n, await read(new URL(`./packs/${n}.json`, import.meta.url))])));
const variant = (name, base, mutate) => { const v = structuredClone(byName[base]); mutate(v); byName[name] = v; };
variant('mirror-prior', 'mirror', ({ pack }) => { pack.policy.observationConsent = true; pack.observation = { task: pack.id, condition: 'unassisted', outcome: 'matched' }; });
variant('photosynthesis-words', 'photosynthesis', ({ pack }) => { pack.policy.preferText = true; pack.policy.allowInteraction = false; });
variant('photosynthesis-unchecked', 'photosynthesis', ({ pack }) => { pack.sources[2].status = 'unverified'; });
variant('words-sufficient', 'compost', ({ pack }) => { pack.task.need = 'none'; pack.lesson.title = 'When words are enough'; pack.lesson.context = 'For this recall task, keep the lesson’s own wording.'; pack.task.prompt = 'State what the term means in one sentence.'; });
if (process.argv[2]) byName['caller-input'] = await read(process.argv[2]);
for (const [name, { pack, proposal }] of Object.entries(byName)) {
  const host = createExplainerHost(pack, { extensions: [costGap] });
  const result = host.compose(proposal);
  if (names.includes(name) && result.outcome !== 'visual') throw new Error(`${name}: ${result.receipt.reason}`);
  const spec = result.artifact ? runtimeSpec(result) : null;
  // A second valid ordering with exactly the same facts/state identity, not a modified answer.
  const revised = name === 'mirror' ? runtimeSpec(host.compose({ version: 1, rows: [proposal.rows[1], proposal.rows[0], ...proposal.rows.slice(2)] })) : null;
  const decision = `<details class="host-decision"><summary>Inspect the host decision</summary><p>${esc(result.receipt.reason)}</p>${result.receipt.timing ? `<p>${esc(result.receipt.timing.basis)} Suggested timing: ${esc(result.receipt.timing.when)}. Support: ${esc(result.receipt.timing.support)}. This does not assess mastery.</p>` : ''}</details>`;
  await write(`${name}.html`, doc(pack.lesson.title, `<nav class="host-back" aria-label="Notebook"><a href="index.html">← All explainers</a></nav><article><header class="host-intro"><p class="host-kind">${esc(({ parts: 'Parts and layers', sequence: 'Process and flow', data: 'Explore a model', none: 'Read the lesson' })[pack.task.need] ?? 'Lesson aid')}</p><h1>${esc(pack.lesson.title)}</h1><p class="host-lead">${esc(pack.lesson.context)}</p></header>
${spec ? `<p class="host-objective"><strong>Goal</strong> ${esc(pack.lesson.objective)}</p><details class="host-slot"><summary>Open optional explainer</summary><h2 class="host-sr">Interactive aid</h2><p class="host-task">${esc(pack.task.prompt)}</p><div id="explainer"></div>${revised ? '<button type="button" id="revise">Switch plot and controls order</button>' : ''}<p id="follow-up" role="status" hidden></p></details><script id="data" type="application/json">${json({ spec, revised, slotId: name })}</script>` : `<section class="host-objective"><h2>${result.outcome === 'no-fit' ? 'No aid inserted' : 'Proposal not accepted'}</h2><p>${esc(result.receipt.reason)}</p></section>`}
${decision}</article>`));
  // Receipt excludes the gated model note, learner state and private observation conditions.
  await write(`${name}.receipt.json`, JSON.stringify(result.receipt, null, 2) + '\n');
}
const cards = [...names, ...('caller-input' in byName ? ['caller-input'] : [])].map((id, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><div><a href="${id}.html">${esc(byName[id].pack.lesson.title)}</a><p>${esc(byName[id].pack.lesson.objective)}</p></div></li>`).join('');
await write('index.html', doc('Interactive explainers', `<header class="host-intro"><p class="host-kind">VisualAid · Composition v1</p><h1>Interactive explainers</h1><p class="host-lead">Open an aid when a relationship is easier to see, trace or change than to read about.</p></header><ol class="host-list">${cards}</ol><section class="host-review"><h2>Review the host choices</h2><ul><li><a href="mirror-prior.html">Mirror with a prior unassisted observation</a></li><li><a href="photosynthesis-words.html">Photosynthesis in words</a></li><li><a href="photosynthesis-unchecked.html">Photosynthesis with an unchecked source</a></li><li><a href="words-sufficient.html">No aid for simple recall</a></li><li><a href="../index.html">Earlier VisualAid image, chart and reader examples</a></li></ul></section>`));
console.log(`Packaged explainer consumer built ${Object.keys(byName).length} offline cases: ${at('index.html').pathname}`);
