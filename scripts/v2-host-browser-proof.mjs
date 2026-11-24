import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2]);
const proof = join(root, 'browser-proof');
await mkdir(proof);
const playwright = process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const { chromium } = await import(pathToFileURL(playwright));
const paths = async name => JSON.parse((await readFile(join(root, `${name}.ndjson`), 'utf8')).trim().split('\n').at(-1));
const initial = await paths('v2-host/initial');
const revised = await paths('v2-host/revised');
const noFit = await paths('v2-host/no-fit');
const words = await paths('v2-host/words');
const tiles = await paths('al-v2-admission/tiles');

const browser = await chromium.launch({ args: ['--disable-background-networking'] });
try {
  for (const width of [1280, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
    let nonFile = 0, errors = 0;
    await context.route('**/*', route => {
      if (route.request().url().startsWith('file:')) return route.continue();
      nonFile++;
      return route.abort();
    });
    context.on('request', request => { if (!request.url().startsWith('file:')) nonFile++; });
    const page = await context.newPage();
    page.on('pageerror', () => { errors++; });
    page.on('console', message => { if (message.type() === 'error') errors++; });
    const open = path => page.goto(pathToFileURL(path).href);
    const tall = async (name) => {
      const path = join(proof, `${width}-${name}.png`);
      await page.screenshot({ path, fullPage: true });
      return path;
    };
    const noOverflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const enter = async locator => { await locator.focus(); await page.keyboard.press('Enter'); };
    const offer = page.locator('#offer'), inspect = page.locator('#inspect'), status = page.locator('#status');
    const focus = page.getByLabel('Focus of the view');

    await open(initial.human);
    assert(await page.getByText('A blank tag has just arrived. Where does it go before it can be hung?').isVisible());
    assert.equal(await page.locator('#slot > *').count(), 0);
    await noOverflow();
    const before = await tall('01-before-optional-aid');
    await page.keyboard.press('Tab');
    assert.equal(await offer.evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Enter');
    assert.equal(await offer.getAttribute('aria-expanded'), 'true');
    assert.equal(await focus.inputValue(), 'whole-route');
    await focus.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await focus.inputValue(), 'before-hanging');
    const hint = page.getByText('A hint', { exact: true });
    await enter(hint);
    assert.equal(await page.getByText('Start at the intake tray and follow the first arrow.').isVisible(), true);
    await enter(inspect);
    const uiReadback = await status.textContent();
    assert.equal(uiReadback, 'Preview only · focus: before-hanging · optional support opened: hint · not saved.');
    await noOverflow();
    const during = await tall('02-stage-and-hint');
    await enter(offer);
    assert.equal(await page.locator('#slot > *').count(), 0);
    assert(await page.locator('#prompt').isVisible());
    await enter(offer);
    await enter(inspect);
    const reopened = await status.textContent();
    assert.equal(reopened, 'Preview only · focus: whole-route · optional support opened: none · not saved.');
    await page.reload();
    assert.equal(await page.locator('#slot > *').count(), 0);

    // Re-mount the same public projection in an isolated, temporary slot; count real callbacks
    // and adapter calls. Return only scalars, not the rendered DOM, AX or the projection.
    const guards = async () => page.evaluate(async () => {
      const { projection, audience } = JSON.parse(document.getElementById('input').textContent);
      const runtime = globalThis.VisualAidExplainerV2;
      const slot = document.createElement('div');
      document.querySelector('main').append(slot);
      let events = 0, writes = 0, reads = 0, rejectsWriterRestore = null;
      const handle = runtime.mount(slot, projection, { onEvent: () => { events++; } });
      const baseline = handle.snapshot();
      const select = slot.querySelector('select');
      select.value = 'before-hanging';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const state = handle.snapshot();
      const observation = handle.inspect();
      const saved = await handle.save({ read() { reads++; }, compareAndSwap() { writes++; } }, 'preview-only', null);
      handle.destroy();
      if (audience === 'writer') {
        try { runtime.mount(slot, projection, { state: baseline }); rejectsWriterRestore = false; }
        catch { rejectsWriterRestore = true; }
      }
      slot.remove();
      return { audience, stage: state.stage, key: state.stateKey, phase: observation.phase, events, reads, writes,
        saveCode: saved.code, rejectsWriterRestore, associationVerified: observation.labels.every(x => x.association.verified) };
    });
    const checkGuards = ({ audience, key, phase, events, reads, writes, saveCode, stage, rejectsWriterRestore, associationVerified }, expected) => {
      assert.equal(audience, expected);
      assert.match(key, /^vax2-[a-f0-9]{64}$/);
      assert.equal(phase, 'preview');
      assert.equal(stage, 'before-hanging');
      assert.deepEqual([events, reads, writes, saveCode], [0, 0, 0, 'not-live']);
      assert.equal(rejectsWriterRestore, expected === 'writer' ? true : null);
      assert.equal(associationVerified, true);
    };
    const humanGuards = await guards();
    checkGuards(humanGuards, 'host-only');
    await open(revised.writer);
    await enter(offer);
    assert.equal(await focus.inputValue(), 'whole-route');
    await focus.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await focus.inputValue(), 'before-hanging');
    await noOverflow();
    const writerShot = await tall('03-revised-writer-preview');
    const writerGuards = await guards();
    checkGuards(writerGuards, 'writer');
    assert.notEqual(writerGuards.key, humanGuards.key);

    await open(words.human);
    await enter(offer);
    assert(await page.getByText('Move the stamped tag from the press to the hanging rail.', { exact: true }).isVisible());
    assert.equal(await page.locator('#slot svg').count(), 0);
    await noOverflow();
    const wordsShot = await tall('04-words-alternative');
    await open(noFit.human);
    assert.equal(await offer.isVisible(), false);
    assert.equal(await page.locator('#slot > *').count(), 0);
    assert(await page.getByText('The workshop notes specify which step comes first, but provide no waiting times or measurements.').isVisible());
    await noOverflow();
    const noFitShot = await tall('05-no-fit');

    await open(tiles.human);
    assert(await page.getByText('A blank tile arrives. Where does it go before it is stacked?').isVisible());
    await enter(offer);
    assert(await page.getByText('Move a marked tile from the ink table to the stack shelf.', { exact: true }).first().isVisible());
    assert.equal(await focus.count(), 0); // deliberately static narrow AL mapping
    await noOverflow();
    const tilesShot = await tall('06-al-shaped-human-preview');
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    assert.deepEqual([errors, nonFile], [0, 0]);
    await context.close();
    console.log(JSON.stringify({ width, browser: browser.version(), screenshots: [before, during, writerShot, wordsShot, noFitShot, tilesShot],
      keyboard: true, noPageOverflow: true, uiReadback, reopened, humanGuards, writerGuards, errors, nonFile,
      localStorageEntries: 0, sessionStorageEntries: 0 }));
  }
} finally { await browser.close(); }
