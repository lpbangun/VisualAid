import { readFileSync } from 'node:fs';
import { assets, browserMountSource, catalog, kindStyles, mountPolicy, render, scriptJSON } from '../../src/catalog/index.mjs';
import { escape } from '../../src/catalog/drawing.mjs';
import { offlineModuleGraph } from '../catalog-browser.mjs';
import { fontNotice, inlineFrame } from '../../src/catalog/fonts/inline.mjs';

// Screen styling for the reading page only. The figures retain library styles.
const shell = `<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' data:; img-src data:; font-src data:">`;
const tokens = readFileSync(new URL(assets.tokens), 'utf8');
const styles = `${tokens}
body { margin: 0; background: var(--va-paper-2); color: var(--va-ink); font: 1rem/1.55 system-ui, sans-serif; }
main { max-width: 65rem; margin-inline: auto; padding: clamp(.75rem,4vw,3rem); }
main > header { max-width: 65ch; margin-bottom: 2rem; }
h1 { font: 500 clamp(2rem, 5vw, 3.5rem)/1.05 Georgia, serif; margin: .5em 0 .35em; }
a { color: var(--va-blue-ink); text-underline-offset: .2em; }
a:focus-visible, summary:focus-visible { outline: 2px solid var(--va-ink); outline-offset: 2px; }
.eyebrow { text-transform: uppercase; font-size: .8rem; font-weight: 650; letter-spacing: .08em; color: var(--va-ink-3); }
main > article { margin-block: 1.5rem; }
.source { background: var(--va-paper); border: 1px solid var(--va-grid); border-radius: .4rem; padding: .7rem 1rem; }
.source > summary { cursor: pointer; min-block-size: 24px; font-weight: 650; }
.source-body { max-width: 70ch; }
.source-body table { border-collapse: collapse; }
.source-body :is(th, td) { text-align: start; padding: .25em .7em; border-bottom: 1px solid var(--va-grid); }
.subjects { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit,minmax(min(100%,16rem),1fr)); }
.subjects section { background: var(--va-paper); padding: 1rem; border: 1px solid var(--va-grid); border-radius: .4rem; }
.subjects h2 { font: 500 1.35rem Georgia, serif; margin-top: 0; }
.subjects ul { margin-bottom: 0; padding-inline-start: 1.25rem; }
`;
const figureStyles = `${inlineFrame(new URL(assets.frame))}\n${kindStyles()}`;
function page(title, content, withFigures = false) {
  return `<!doctype html>\n<html lang="en"><meta charset="utf-8">${shell}\n<title>${escape(title)}</title>\n<style>${styles}${withFigures ? figureStyles : ''}</style>${withFigures ? `\n<!-- ${fontNotice} -->` : ''}\n<main>${content}</main></html>\n`;
}
function mountScript(instances, discovery) {
  if (!instances.length) return '<script>document.documentElement.dataset.ready = "";</script>';
  const graph = offlineModuleGraph();
  const runtime = graph.module('runtime.mjs');
  // Composite replays may reference any of the trusted expression views; register
  // the built-in mount table the same way as the atlas, never from response data.
  const entries = discovery.kinds.filter(k => k.built).map((k, i) => {
    const expression = k.requires.includes('compute.expr');
    const name = `e${i}`;
    return { imp: expression ? `import * as ${name} from ${graph.module(`kinds/${k.family}/${k.id}.mjs`)};` : '',
      value: `[${scriptJSON(k.id)}, { family: ${scriptJSON(catalog.families.find(f => f.id === k.family))}, requires: ${scriptJSON(k.requires)}, module: ${expression ? name : `{ mount: ${browserMountSource(k.id) ?? 'undefined'} }`} }]` };
  });
  return `<script type="importmap">${graph.map()}</script>
<script type="module">
  import { createMountRuntime } from ${runtime};
  ${entries.map(e => e.imp).join('\n  ')}
  const entries = new Map([${entries.map(e => e.value).join(',\n  ')}]);
  const payloads = ${scriptJSON(instances)};
  for (const { slot, kind, capabilities, spec } of payloads) {
    const root = document.querySelector('[data-slot="' + slot + '"] .va-visual');
    createMountRuntime({ entries, capabilities }).mountKind(kind, root, spec);
  }
  document.documentElement.dataset.ready = '';
</script>`;
}

// Parse only the corpus' fixed paragraph, list and table conventions. All
// source text stays escaped, including the machine expression excerpts.
function sourceReading(passage) {
  return passage.trim().split(/\n\n+/).slice(1).map(block => {
    const lines = block.split('\n');
    if (lines.every(line => line.startsWith('- '))) return `<ul>${lines.map(line => `<li>${escape(line.slice(2))}</li>`).join('')}</ul>`;
    if (lines.every(line => line.startsWith('| ' ) || line.startsWith('|---'))) {
      const row = (line, tag) => `<tr>${line.split('|').slice(1, -1).map(cell => `<${tag}>${escape(cell.trim())}</${tag}>`).join('')}</tr>`;
      return `<table><thead>${row(lines[0], 'th')}</thead><tbody>${lines.slice(2).map(line => row(line, 'td')).join('')}</tbody></table>`;
    }
    return `<p>${escape(block.replace(/^\*\*(.*)\*\* \(`([^`]*)`\)$/, '$1'))}</p>`;
  }).join('\n');
}

export function cellPage(cell, run, writerIssue = null) {
  const instances = [];
  const cards = run.slots.map((history, index) => {
    const slot = index + 1, final = history.at(-1);
    if (!final.ok) return `<article><h2>Proposal ${slot}: did not compile</h2><ul>${final.diagnostics.map(d => `<li>${escape(d.code)} ${escape(d.path)}: ${escape(d.message)}</li>`).join('')}</ul></article>`;
    const result = cell.host.compile(final.proposal);
    if (!result.ok || result.revision !== final.revision) throw new Error('Committed proposal changed under replay.');
    if (browserMountSource(result.kind) || result.spec.relationMarks || result.spec.relationTracks) instances.push({ slot, kind: result.kind, spec: result.spec, capabilities: mountPolicy(result).capabilities });
    return `<article aria-label="Proposal ${slot}" data-slot="${slot}"><p class="eyebrow">Proposal ${slot} · ${escape(result.kind)}${result.kind !== result.requestedKind ? ` (from ${escape(result.requestedKind)})` : ''}</p>${render(result)}</article>`;
  }).join('\n');
  return page(cell.brief.title, `<header><a href="../../index.html">All benchmark lessons</a><p class="eyebrow">${escape(cell.id.replace('/', ' · '))}</p>
<h1>${escape(cell.brief.title)}</h1><p>${escape(cell.brief.objective)}</p><p><strong>${escape(cell.brief.task.prompt)}</strong></p></header>
<details class="source"><summary>Read the source passage</summary><div class="source-body">${sourceReading(cell.passage)}</div></details>\n${writerIssue ? `<p><strong>Writer unavailable:</strong> ${escape(writerIssue.message)}</p>` : ''}\n${cards}\n${mountScript(instances, cell.discovery)}`, true);
}

export function indexPage(writer, scores) {
  const subjects = Object.keys(scores.familyCoverage).map(subject => `<section><h2>${escape(subject.replaceAll('-', ' '))}</h2><ul>${Object.entries(scores.cells)
    .filter(([id]) => id.startsWith(subject + '/')).map(([id, cell]) => `<li><a href="${escape(id)}/index.html">${escape(id.split('/')[1])}</a> · ${cell.compiledFirstTry + cell.compiledAfterRepair}/${cell.attempted}</li>`).join('')}</ul></section>`);
  return page(`${writer} · Subject benchmark`, `<header><p class="eyebrow">Writer benchmark · ${escape(writer)}</p><h1>Subject × level</h1>
<p>${scores.totals.cells} lessons · ${scores.totals.compileRate === null ? 'No proposals compiled' : `${(100 * scores.totals.compileRate).toFixed(1)}% compiled`}. Successful binding is not a measure of teaching quality.</p><p><a href="report.md">Read the report</a></p></header><div class="subjects">${subjects.join('\n')}</div>`);
}
