import { join } from 'node:path';
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import { composeLane } from './lane-compose.mjs';
import { renderLaneReview } from './lane-view.mjs';
import { mapLaneToA2UI } from './lane-a2ui.mjs';

const bundle = ['unknown', 'demonstrated', 'changed', 'words', 'no-fit'];
const assets = ['lane.css', 'lane-rule.js', 'lane-session.js'];
const pretty = value => JSON.stringify(value, null, 2) + '\n';
async function compile(name, inputPath) {
  const raw = await readFile(inputPath, 'utf8');
  const input = JSON.parse(raw);
  return { name, raw, input, ...composeLane(input) };
}
async function writeReview(cases, out) {
  const page = renderLaneReview(cases);
  const records = cases.flatMap(({ name, raw, artifact, receipt }) => [
    [`${name}.intent.json`, raw], [`${name}.artifact.json`, pretty(artifact)], [`${name}.receipt.json`, pretty(receipt)],
    ...('attemptKey' in artifact ? [[`${name}.a2ui.json`, pretty(mapLaneToA2UI(artifact))]] : []),
  ]);
  await mkdir(out, { recursive: true });
  for (const file of assets) await copyFile(new URL(`../browser/${file}`, import.meta.url), join(out, file));
  for (const [file, content] of records) await writeFile(join(out, file), content);
  await writeFile(join(out, 'index.html'), page);
}

try {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'compose' && args.length === 2) {
    const [inputPath, out] = args;
    const result = await compile('case', inputPath);
    await writeReview([result], out);
    process.stdout.write(pretty(result.receipt));
  } else if (cmd === 'review' && args.length <= 1) {
    const out = args[0] ?? 'lane-review';
    const cases = await Promise.all(bundle.map(name => compile(name, new URL(`../examples/lane/${name}.json`, import.meta.url))));
    await writeReview(cases, out);
    console.log(`Built ${cases.length} simulated offline compositions: ${join(out, 'index.html')}`);
  } else {
    console.error('Usage: node src/lane-cli.mjs compose INTENT.json OUT_DIR | review [OUT_DIR]');
    process.exitCode = 1;
  }
} catch (error) {
  if (error instanceof TypeError || error instanceof SyntaxError) {
    console.error(pretty({ status: 'rejected', issue: error.message }).trimEnd());
    process.exitCode = 2;
  } else {
    console.error(error.message);
    process.exitCode = 1;
  }
}
