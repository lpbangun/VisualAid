import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const read = url => readFileSync(url, 'utf8');
const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../..', import.meta.url));
const sha = text => createHash('sha256').update(text).digest('hex');

// Renderers can reuse the image annotation helpers. Only replace their exact
// build-time catalog read; retain Node-only hashing as a trap, not a browser polyfill.
const annotationPath = join(repo, 'src/catalog/images/annotations.mjs');
const cryptoOnly = new Set([join(repo, 'src/spec.mjs'), join(repo, 'src/catalog/lib/image/examples.mjs')]);
const browserKindImports = { name: 'browser-kind-imports', setup(builder) {
  builder.onLoad({ filter: /\/annotations\.mjs$/ }, ({ path }) => {
    if (path !== annotationPath) return;
    const source = read(path);
    const replaced = source.replace("import { createRequire } from 'node:module';", '')
      .replace("const catalog = createRequire(import.meta.url)('../catalog.v1.json');", "import catalog from '../catalog.v1.json';");
    if (replaced.includes('createRequire')) throw new Error('Review the browser annotation import.');
    return { contents: replaced };
  });
  builder.onResolve({ filter: /^node:crypto$/ }, ({ importer, path }) => {
    if (cryptoOnly.has(importer)) return { path, namespace: 'va-node-only' };
  });
  builder.onLoad({ filter: /^node:crypto$/, namespace: 'va-node-only' }, () => ({
    contents: 'export function createHash() { throw new Error("Node-only hash called by a browser renderer."); }',
  }));
} };

export async function bundleClient(source) {
  const client = realpathSync(process.env.A2UI_CLIENT_DIR ?? '/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/a2ui-client-0.16.0');
  const tool = process.env.A2UI_ESBUILD_MODULE ?? join(homedir(), 'projects/Absolute Learning/node_modules/esbuild/lib/main.js');
  const lock = read(join(client, 'package-lock.json'));
  const lockSha256 = sha(lock);
  if (lockSha256 !== '0ea8b9408ea1f65cb6e68c1e4d73b74da797f6194ea0423750de643d6da94512') throw new Error('Use the admitted local A2UI 0.16.0 install.');
  const locked = JSON.parse(lock).packages;
  const { build, version: esbuildVersion } = (await import(pathToFileURL(resolve(tool)))).default;
  const built = await build({ absWorkingDir: repo, stdin: { contents: source, sourcefile: 'catalog-a2ui-entry.mjs', resolveDir: here },
    plugins: [browserKindImports], nodePaths: [join(client, 'node_modules')], bundle: true, write: false, metafile: true, minify: true, platform: 'browser', format: 'iife', target: 'es2022', legalComments: 'eof',
  });
  const dependencies = {}, notices = [];
  const containedBy = (parent, path) => {
    const rel = relative(parent, path);
    return rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel);
  };
  for (const input of Object.keys(built.metafile.inputs).sort()) {
    if (resolve(repo, input) === join(here, 'catalog-a2ui-entry.mjs') || input.startsWith('va-node-only:')) continue;
    const path = realpathSync(resolve(repo, input));
    if (containedBy(join(repo, 'src'), path) || containedBy(here, path)) continue;
    const dir = /^node_modules\/(?:@[^/]+\/)?[^/]+/.exec(relative(client, path))?.[0];
    if (!dir || !Object.hasOwn(locked, dir)) throw new Error(`Outside the admitted client graph: ${path}`);
    const name = dir.slice('node_modules/'.length), packageDir = join(client, dir);
    if (Object.hasOwn(dependencies, name)) continue;
    const installed = JSON.parse(read(join(packageDir, 'package.json')));
    if (installed.name !== name || installed.version !== locked[dir].version) throw new Error(`Admitted package mismatch: ${name}`);
    dependencies[name] = { version: installed.version, integrity: locked[dir].integrity };
    for (const file of readdirSync(packageDir).filter(f => /^(license|notice)(\.|$)/i.test(f)).sort()) {
      notices.push(`=== ${name} ${installed.version} / ${file} ===\n${read(join(packageDir, file))}`);
    }
  }
  for (const name of ['@a2ui/lit', '@a2ui/web_core']) {
    if (dependencies[name]?.version !== '0.16.0') throw new Error(`Missing official 0.16.0 package: ${name}`);
  }

  const script = built.outputFiles[0].text;
  return { script, notices: notices.join('\n\n') + '\n', manifest: { lockSha256, esbuildVersion, dependencies, bundleSha256: sha(script) } };
}
