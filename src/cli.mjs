#!/usr/bin/env node
import { mkdir, copyFile, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validateSpec } from './spec.mjs';
import { admitSource } from './media.mjs';
import { generateScene } from './generate.mjs';
import { render } from './render.mjs';
import { catalog, gallery } from './view.mjs';
import { local, jsonFile, example, photoFixture, simulatedHost } from './fixtures.mjs';

const help = `Usage: node src/cli.mjs COMMAND\n  validate SPEC.json\n  route SPEC.json\n  admit MANIFEST.json ASSET\n  render SPEC.json OUT_DIR [--simulate]\n  preview [OUT_DIR]\n\nAll commands use local files only. --simulate opts into the offline artwork adapter.\n`;
const format = value => JSON.stringify(value, null, 2) + '\n';
const print = value => process.stdout.write(format(value));
const write = (dir, name, text) => writeFile(join(dir, name), text);
async function setup(dir) {
  await mkdir(dir, { recursive: true });
  await Promise.all(['studio.css', 'compost.js'].map(name => copyFile(local(`browser/${name}`), join(dir, name))));
}
async function emit(dir, output, name = output.receipt.id) {
  if (output.mediaFile) await write(dir, output.mediaFile.name, output.mediaFile.bytes);
  await write(dir, `${name}.html`, output.html);
  await write(dir, `${name}.json`, format(output.receipt));
}
async function readSpec(path) {
  try { return await jsonFile(path); }
  catch (err) { if (err instanceof SyntaxError) return null; throw err; }
}
async function run([cmd, ...args]) {
  if (!cmd || (cmd === '--help' && !args.length)) { process.stdout.write(help); return; }
  if ((cmd === 'validate' || cmd === 'route') && args.length === 1) {
    const { spec, ...receipt } = validateSpec(await readSpec(args[0]));
    const { route, reason, ...validation } = receipt;
    print(cmd === 'route' ? receipt : validation);
    return spec ? 0 : 2;
  }
  if (cmd === 'admit' && args.length === 2) {
    const { artifact, ...receipt } = admitSource(await readSpec(args[0]), await readFile(args[1]));
    if (artifact) { const { bytes, ...metadata } = artifact; receipt.artifact = metadata; }
    print(receipt);
    return artifact ? 0 : 2;
  }
  if (cmd === 'render' && (args.length === 2 || (args.length === 3 && args[2] === '--simulate'))) {
    const [path, dir, simulation] = args;
    const spec = await readSpec(path);
    const choice = validateSpec(spec);
    const source = choice.route === 'sourced' && spec.assetId === 'earthrise' ? await photoFixture() : undefined;
    const output = await render(spec, { source, imageHost: simulation ? simulatedHost() : undefined });
    print(output.receipt);
    if (!output.html) return 2;
    await setup(dir);
    await emit(dir, output);
    return 0;
  }
  if (cmd === 'preview' && args.length <= 1) {
    const dir = args[0] ?? 'preview';
    await setup(dir);
    let count = 0;
    for (const [id] of catalog) {
      const output = await render(await example(id), { source: id === 'photo' ? await photoFixture() : undefined, imageHost: id === 'scene' ? simulatedHost() : undefined, navigation: true });
      await emit(dir, output);
      count++;
    }
    for (const mode of ['disabled', 'unavailable', 'unverified', 'no-consent']) {
      const name = `scene-${mode}`;
      await emit(dir, await render(await example('scene'), { imageHost: simulatedHost(mode), filename: name, navigation: true }), name);
      count++;
    }
    await write(dir, 'wrong-objective.json', format(await generateScene(await example('photo'), simulatedHost())));
    await write(dir, 'index.html', gallery());
    console.log(`Built ${count} lessons/policy states, receipts and index: ${join(dir, 'index.html')}`);
    return 0;
  }
  process.stderr.write(help);
  return 2;
}
try { process.exitCode = (await run(process.argv.slice(2))) ?? 0; }
catch (error) { console.error(error.message); process.exitCode = 1; }
