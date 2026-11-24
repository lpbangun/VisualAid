import { assets } from '@visualaid/core/explainer/v2';
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { authorStore, prepare, readAuthor, saveAuthor, summary } from './workflow.mjs';

const output = new URL('./output/', import.meta.url);
const store = authorStore(new URL('author/', output));
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const print = value => console.log(JSON.stringify(value));
const [command, input, revisionFile] = process.argv.slice(2);

try {
  if (command === 'read' && input && !revisionFile) {
    print(await readAuthor(store, input));
  } else if (command === 'prepare' && input && process.argv.length <= 5) {
    const { brief, draft } = await json(input);
    const edit = revisionFile ? await json(revisionFile) : undefined;
    const { host, initial, result } = prepare(brief, draft, edit);
    print({ package: import.meta.resolve?.('@visualaid/core/explainer/v2'), ...summary(result) });
    if (result.outcome === 'invalid' || (revisionFile && !initial.artifact)) process.exitCode = 1;
    else {
      const artifact = result.artifact;
      if (artifact) {
        await saveAuthor(store, { brief, draft, edit, result });
        print(await readAuthor(store, artifact.revision));
      }
      // Context-dependent advice is for the live host, not the author surfaces or CLI logs.
      const { recommendation, ...authorInput } = host.authorBrief();
      const { receipt, ...authorResult } = result;
      const { timing, ...authorReceipt } = receipt ?? {};
      const writer = { audience: 'writer', discovery: host.discover(), authorInput,
        result: { ...authorResult, ...(receipt ? { receipt: authorReceipt } : {}) },
        projection: artifact ? host.authorPreview(result) : null };
      const human = { audience: 'host-only', lesson: { title: brief.title, objective: brief.objective,
        prompt: brief.task.prompt, gaps: brief.task.gaps ?? [] }, projection: artifact ? host.render(result) : null };
      await mkdir(output, { recursive: true });
      // Fresh path every run; never switch a served release or overwrite a previous preview.
      const run = pathToFileURL((await mkdtemp(fileURLToPath(new URL('run-', output)))) + '/');
      await writeSurface(new URL('human/', run), human);
      await writeSurface(new URL('writer/', run), writer);
      print({ human: fileURLToPath(new URL('human/index.html', run)), writer: fileURLToPath(new URL('writer/index.html', run)) });
    }
  } else {
    console.error('Usage: node build.mjs prepare lesson.json [edited-proposal.json] | node build.mjs read REVISION');
    process.exitCode = 1;
  }
} catch (error) {
  const issue = error.issue;
  // JSON parser errors and learner-field diagnostics can quote caller input.
  const message = error instanceof SyntaxError ? 'Expected valid JSON input.' :
    /^\/(observation|selfReport|policy\/observationConsent)(\/|$)/.test(issue?.path) ? 'Invalid live learner context.' : null;
  console.error(JSON.stringify(message ? { message } : issue ?? { message: error.message }));
  process.exitCode = 1;
}

async function writeSurface(dir, data) {
  const writer = data.audience === 'writer';
  await mkdir(dir, { recursive: true });
  for (const [name, from] of Object.entries({ 'runtime.js': assets.runtime, 'store.js': assets.store, 'figure.css': assets.style })) {
    await copyFile(new URL(from), new URL(name, dir));
  }
  await copyFile(new URL('reader.js', import.meta.url), new URL('reader.js', dir));
  if (writer) await writeFile(new URL('bundle.json', dir), JSON.stringify(data, null, 2));
  const input = writer ? { audience: data.audience, lesson: data.authorInput, projection: data.projection } : data;
  const embedded = JSON.stringify(input).replaceAll('<', '\\u003c');
  await writeFile(new URL('index.html', dir), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>VisualAid local consumer · ${writer ? 'Writer' : 'Host'}</title>
<link rel="stylesheet" href="figure.css">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #f5f3ed; color: #232723; font: 1rem/1.5 system-ui, sans-serif; }
  main { width: min(52rem, 100%); margin: auto; padding: clamp(12px, 4vw, 36px); overflow-wrap: anywhere; }
  header { padding-bottom: .6rem; border-bottom: 2px solid #527367; color: #294d43; font-weight: 700; }
  h1 { line-height: 1.13; margin: 1.1rem 0 .7rem; }
  p { margin: .6rem 0; } .note { border-inline-start: 3px solid #527367; padding-inline-start: .75rem; }
  button { background: #294d43; color: #fff; border: 0; border-radius: .35rem; padding: .55rem .8rem; font: inherit; cursor: pointer; }
  :focus-visible { outline: 3px solid #907022; outline-offset: 3px; }
  #slot { margin-top: 1rem; } .actions { display: flex; flex-wrap: wrap; gap: .55rem; }
</style>
<main>
  <header>${writer ? 'Isolated writer surface' : 'Lesson host · local authoring'}</header>
  <h1 id="title"></h1><p id="objective"></p><p id="prompt"></p>
  <p class="note" id="notice"></p><ul id="gaps" hidden></ul>
  <div class="actions"><button id="offer" aria-controls="slot" aria-expanded="false" hidden></button>
  <button id="inspect" hidden>Read preview state</button></div>
  <p id="status" role="status"></p><div id="slot"></div>
</main>
<script type="application/json" id="input">${embedded}</script>
<script defer src="store.js"></script><script defer src="runtime.js"></script><script defer src="reader.js"></script></html>\n`);
}
