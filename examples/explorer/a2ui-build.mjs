import { createHash } from 'node:crypto';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectReplay } from '@visualaid/core/explorer/replay';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const lockSha256 = '0ea8b9408ea1f65cb6e68c1e4d73b74da797f6194ea0423750de643d6da94512';
const replaySha256 = '0128e839112767f664fb852824f23d69ee076345c3f88f98c1bd4a9f23953997';

export async function exploratoryPreview(path) {
  const bytes = await readFile(path);
  if (sha(bytes)!==replaySha256) throw new Error('Expected the exact permitted run 454 bus-upper replay from the human review packet.');
  const replay = JSON.parse(bytes);
  const {host,candidate,digest,revision,outcome} = inspectReplay(replay);
  const projection = host.render(candidate); // Unapproved, human author preview only. Never approve/archive/import.
  if (outcome!=='visual' || projection.audience!=='host-only' || projection.spec.phase!=='preview' || projection.media.length) {
    throw new Error('Expected a vector-only unapproved human preview.');
  }
  const {id,passage,writerPrompt,style,draft,brief:{title,task}} = replay;
  return {id,passage,writerPrompt,style,title,question:task.prompt,gaps:task.gaps??[],declaration:draft,projection,
    origin:{kind:'exploratory-preview'},preview:{digest,revision,inputSha256:replaySha256}};
}

export async function bundleClient(directory) {
  const root = await realpath(directory);
  const lock = await readFile(join(root,'package-lock.json'));
  if (sha(lock)!==lockSha256) throw new Error('Use Coder’s exact admitted A2UI lockfile.');
  const locked = JSON.parse(lock).packages;
  const tool = process.env.A2UI_ESBUILD_MODULE;
  if (!tool) throw new Error('Set A2UI_ESBUILD_MODULE to an existing local esbuild lib/main.js (no install).');
  const {build,version} = (await import(pathToFileURL(resolve(tool)))).default;
  const sourcefile = 'visualaid-a2ui-client.js';
  const result = await build({absWorkingDir:root,stdin:{contents:await readFile(new URL('./a2ui-client.js',import.meta.url),'utf8'),sourcefile,resolveDir:root},
    bundle:true,write:false,metafile:true,minify:true,platform:'browser',format:'iife',target:'es2022',legalComments:'eof',nodePaths:[]});
  const packages = new Set();
  for (const path of Object.keys(result.metafile.inputs)) {
    if (path===sourcefile) continue;
    const dir = /^node_modules\/(?:@[^/]+\/)?[^/]+/.exec(path)?.[0];
    if (!dir || !Object.hasOwn(locked,dir)) throw new Error('Client build resolved outside the admitted dependency graph.');
    packages.add(dir);
  }
  const dependencies = {}, notices = [];
  for (const dir of [...packages].sort()) {
    const location = join(root,dir), name = dir.slice('node_modules/'.length);
    const installed = JSON.parse(await readFile(join(location,'package.json'),'utf8'));
    if (installed.name!==name || installed.version!==locked[dir].version) throw new Error(`Admitted package version mismatch: ${name}.`);
    dependencies[name] = {version:installed.version,integrity:locked[dir].integrity};
    for (const file of (await readdir(location)).filter(name=>/^(license|notice)(\.|$)/i.test(name)).sort()) {
      notices.push(`=== ${name} ${installed.version} / ${file} ===\n${await readFile(join(location,file),'utf8')}`);
    }
  }
  if (dependencies['@a2ui/lit']?.version!=='0.16.0' || dependencies['@a2ui/web_core']?.version!=='0.16.0') {
    throw new Error('The offline client must bundle both official 0.16.0 packages.');
  }
  const script = result.outputFiles[0].text;
  return {script,notices:notices.join('\n\n')+'\n',manifest:{lockSha256,bundleSha256:sha(script),esbuildVersion:version,dependencies}};
}
