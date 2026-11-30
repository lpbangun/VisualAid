// Recreate visual regression specimens from the archived writer proposals, offline.
import { mkdtemp, mkdir, copyFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capture, launchBrowser, widths } from '../../scripts/bench/browser.mjs';
import { cellPage } from '../../scripts/bench/pages.mjs';
import { assess, loadCell, readJSON, root } from '../../scripts/bench/run.mjs';

const specimens = [
  ['rounding-scatter', 'arithmetic/university', 1], ['rounding-playback', 'arithmetic/university', 3],
  ['discount-bars', 'arithmetic/secondary', 1], ['insertion-stages', 'computer-science/secondary', 1],
  ['seed-stages', 'biology/primary', 1], ['fibonacci-slope', 'computer-science/university', 3],
  ['triangle-schematic', 'geometry/secondary', 2], ['tax-functions', 'economics/university', 1],
  ['tax-lines', 'economics/university', 3], ['charging-stat', 'physics/university', 3],
  ['spinner-split', 'statistics/primary', 2], ['leaf-photo', 'biology/secondary', 1],
  ['charging-function', 'physics/university', 1],
];
const inspect = process.argv.includes('--hover');
const out = fileURLToPath(new URL(inspect ? './screenshots/merge/' : './screenshots/', import.meta.url));
const scratch = await mkdtemp(join(tmpdir(), 'visualaid-specimens-'));
const browser = await launchBrowser();
try {
  await mkdir(out, { recursive: true });
  for (const [name, id, index] of specimens) {
    const cell = await loadCell(id);
    const archived = await readJSON(join(root, 'out', 'claude-r2', id, 'run.json'));
    const { proposal } = archived.slots[index - 1].at(-1);
    const slots = assess(cell, [{ raw: JSON.stringify([proposal, null]) }]).slice(0, 1);
    if (!slots[0].at(-1).ok) throw Error(`${name} no longer compiles`);
    await writeFile(join(scratch, 'index.html'), cellPage(cell, { slots }));
    const result = await capture(browser, scratch, [1], { inspect });
    if (inspect && result.diagnostics.length) throw Error(`${name}: ${result.diagnostics.join(' ')}`);
    for (const width of widths) await copyFile(join(scratch, 'screenshots', `1-${width}.png`), join(out, `${name}-${width}.png`));
    console.log(name, JSON.stringify(result));
  }
} finally {
  await browser.close();
  await rm(scratch, { recursive: true, force: true });
}
