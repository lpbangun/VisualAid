import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)));
const site = resolve('.visualaid-build/host/site/explainers');
const proof = resolve(process.argv[2] ?? '.visualaid-build/proof/explainer');
await mkdir(proof, { recursive: true });
const browser = await chromium.launch();
const notes = { browser: browser.version(), transport: 'offline file://', errors: [], storage: {}, values: {}, receipts: {} };
try {
  const ctx = await browser.newContext({ offline: true, viewport: { width: 1240, height: 960 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => notes.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') notes.errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file:')) notes.errors.push(`Unexpected network: ${r.url()}`); });
  page.on('requestfailed', r => notes.errors.push(r.url()));
  const go = id => page.goto(pathToFileURL(join(site, `${id}.html`)).href);
  const shot = name => page.screenshot({ path: join(proof, `${name}.png`), fullPage: true });
  const root = page.locator('#explainer');
  const open = async () => { await page.getByText('Open optional explainer', { exact: true }).press('Enter'); await root.locator('.vax').waitFor(); };
  const saved = () => page.evaluate(() => {
    const { spec, slotId } = JSON.parse(document.querySelector('#data').textContent);
    return JSON.parse(localStorage.getItem(`visualaid:local-notebook:${slotId}:${spec.key}`));
  });
  const ctrl = name => root.getByRole('slider', { name });
  const aria = () => root.ariaSnapshot();
  const text = s => root.getByText(s, { exact: true });
  const widths = async w => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), w);
    assert.ok(await root.evaluate(n => n.scrollWidth <= n.clientWidth));
  };
  const metrics = () => root.locator('dl dd').allTextContents();
  const btn = name => root.getByRole('button', { name });
  const desktop = () => page.setViewportSize({ width: 1240, height: 960 });
  const mobile = (width = 390) => page.setViewportSize({ width, height: 844 });
  const near = (a, b) => assert.ok(Math.abs(a-b) < .002, `${a} != ${b}`);
  notes.a11y = {}; notes.auditBlockedStylesheetReads = [];
  const audit = async label => {
    if (!process.env.AXE_SCRIPT) return;
    assert.deepEqual(notes.errors, []);
    notes.a11y[label] = await page.evaluate(async source => {
      if (!window.axe) (0, eval)(source);
      const { violations, incomplete } = await window.axe.run();
      return { violations: violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })), incomplete: incomplete.map(v => v.id) };
    }, await readFile(process.env.AXE_SCRIPT, 'utf8'));
    assert.deepEqual(notes.a11y[label].violations, [], `axe violations: ${label}`);
    // Same strict product CSP as the uninstrumented journey. Axe tries to read
    // already rendered local CSS via fetch; only those audit-time denials belong here.
    const styles = ['reader.css', 'explainer.css'].map(name => pathToFileURL(join(site, name)).href);
    for (const error of notes.errors.splice(0)) {
      const denial = /^Connecting to '(file:\/\/[^']+)' violates .*Content Security Policy directive: "default-src 'none'"/.exec(error);
      assert.ok(styles.includes(denial?.[1] ?? error), `Unexpected audit error: ${error}`);
      notes.auditBlockedStylesheetReads.push(error);
    }
  };

  await go('index'); await shot('00-notebook');
  await page.getByRole('link', { name: 'Inside a compost bin' }).press('Enter'); await page.waitForURL('**/compost.html');
  assert.equal(await root.locator('.vax').count(), 0, 'Host has not inserted anything');
  await open(); assert.deepEqual(await root.locator('.vax-layer-key strong').allTextContents(), ['Separate dry-leaf cover', 'Mixture inside the bin']);
  assert.match(await aria(), /4–8 inches.*browns/);
  const bands = () => root.locator('.vax-bin [data-layer]').evaluateAll(nodes => nodes.map(n => [n.dataset.layer, +n.getAttribute('y'), +n.getAttribute('height')]));
  const [cover, mixture] = await bands();
  assert.ok(cover[1] < mixture[1]);
  assert.deepEqual(await metrics(), ['1 scoop', '3 scoops', '4 scoops']);
  await ctrl(/Scraps in the mix/).press('ArrowRight'); await ctrl(/Scraps in the mix/).press('ArrowRight');
  assert.deepEqual(await metrics(), ['3 scoops', '9 scoops', '12 scoops']);
  const [currentCover, currentMix] = await bands(); assert.deepEqual(currentCover, cover); assert.ok(currentMix[2] > mixture[2]);
  const ratio = root.getByRole('combobox', { name: 'Dry-leaf scoops per scrap scoop' });
  await ratio.selectOption('2'); assert.deepEqual(await metrics(), ['3 scoops', '6 scoops', '9 scoops']);
  assert.deepEqual((await saved()).parameters, { greens: 3, browns: 2 });
  assert.match(await aria(), /Mixture inside the bin.*9 scoops/s);
  assert.deepEqual((await bands())[0], cover); assert.ok((await bands())[1][2] < currentMix[2]);
  await ratio.selectOption('3');
  notes.storage.compost = await saved(); assert.deepEqual(notes.storage.compost.parameters, { greens: 3, browns: 3 });
  await audit('compost desktop'); await shot('01-compost-desktop');
  await page.reload(); await open(); assert.deepEqual(await metrics(), ['3 scoops', '9 scoops', '12 scoops']);
  await mobile(320); await widths(320); await shot('02-compost-narrow');
  await btn('Reset controls').press('Enter'); assert.deepEqual((await saved()).parameters, { greens: 1, browns: 3 });

  await desktop(); await go('photosynthesis'); await open();
  assert.equal(await root.locator('.vax-flow .vax-input:visible').count(), 2);
  assert.equal(await root.locator('.vax-flow .vax-node strong').getByText('Calvin cycle', {exact:true}).count(), 1);
  await shot('03-photosynthesis-desktop');
  await mobile(); const route = root.getByRole('combobox', { name: 'Path to trace' });
  await route.press('ArrowDown'); await route.press('Enter'); assert.equal(await route.inputValue(), 'carbon');
  assert.equal(await root.locator('.vax-flow .vax-input:visible').count(), 2);
  assert.match(await root.locator('.vax-flow .vax-input.vax-emphasis').innerText(), /Carbon dioxide/);
  assert.match(await root.locator('.vax-join-tail').innerText(), /Calvin cycle.*Sugar precursor/s);
  await root.getByText('Read the paths in words', { exact: true }).press('Enter');
  assert.match(await aria(), /CO₂ is fixed.*ATP and NADPH supply energy and reducing power.*Some G3P leaves the cycle/s);
  await widths(390); await audit('photosynthesis narrow'); await shot('04-photosynthesis-narrow-carbon');
  notes.storage.photosynthesis = await saved(); assert.equal(notes.storage.photosynthesis.parameters.path, 'carbon');
  await route.press('Home'); await route.press('Enter');
  assert.equal(await root.locator('.vax-flow .vax-emphasis').count(), 0);
  assert.match(await aria(), /CO₂ is fixed.*Energy is absorbed.*ATP and NADPH supply energy and reducing power.*Some G3P leaves the cycle/s);
  await go('photosynthesis-words'); await open();
  assert.equal(await root.locator('svg,.vax-canvas,select').count(), 0); assert.match(await aria(), /ATP and NADPH supply energy and reducing power/);
  await go('photosynthesis-unchecked'); assert.equal(await page.getByText('No aid inserted', { exact: true }).count(), 1);
  assert.equal(await page.locator('#data').count(), 0); await shot('05-unchecked-source');
  await go('words-sufficient'); assert.equal(await page.locator('#data').count(), 0);

  await desktop(); await go('mirror'); await open();
  assert.equal(await root.locator('svg').count(), 0); assert.equal(await root.getByRole('slider').count(), 0);
  const hiddenAnswer = /denominator shrinks|raises v from 15 to 20/i;
  assert.doesNotMatch(await aria(), hiddenAnswer); assert.doesNotMatch(await root.textContent(), hiddenAnswer);
  assert.equal(await saved(), null); await audit('mirror prediction'); await shot('06-mirror-predict');
  const prediction = root.getByRole('textbox').first();
  await prediction.fill('Larger, because the object is closer to the focus.'); await btn('Record prediction').press('Enter');
  assert.equal(await root.locator('.vax-status').evaluate(e => document.activeElement === e), true);
  assert.equal((await saved()).prediction.supportBefore, false);
  assert.deepEqual(await metrics(), ['30 cm', '15 cm']);
  assert.doesNotMatch(await root.textContent(), hiddenAnswer);
  const object = ctrl(/Object distance/), focus = ctrl(/Focal length/);
  for (let i = 0; i < 10; i++) await object.press('ArrowLeft');
  assert.deepEqual(await metrics(), ['20 cm', '20 cm']);
  notes.values.mirrorChanged = await metrics();
  const plot = root.locator('.vax-plot'); const geometry = await plot.evaluate(g => {
    const [,,w,h] = g.getAttribute('viewBox').split(' ').map(Number);
    const point = g.querySelector('[data-point=image]');
    const pole = g.querySelector('[data-pole]');
    return { w, h, point: [point.cx.baseVal.value, point.cy.baseVal.value], pole: pole.x1.baseVal.value,
      top: pole.y1.baseVal.value, runs: [...g.querySelectorAll('[data-series=image]')].map(p => [p.points.getItem(0).x,p.points.getItem(p.points.numberOfItems - 1).x]) };
  });
  near(geometry.point[0], 64 + 18 / 40 * (geometry.w - 16 - 64));
  near(geometry.point[1], geometry.h - 31 - 80 / 120 * (geometry.h - 31 - geometry.top));
  assert.equal(geometry.runs.length, 2); assert.ok(geometry.runs[0][1] < geometry.pole && geometry.runs[1][0] > geometry.pole);
  notes.values.geometry = geometry;
  await shot('07-mirror-linked');
  await mobile();
  for (let i = 0; i < 10; i++) await object.press('ArrowLeft');
  assert.match((await metrics())[1], /Undefined here; approaches -∞ from the left and \+∞ from the right/);
  assert.equal(await plot.locator('[data-point=image]').count(), 0);
  assert.equal(await object.getAttribute('aria-valuetext'), '10 cm');
  await root.getByText('Read the values as a table', { exact: true }).press('Enter');
  assert.match(await aria(), /row "10 cm Undefined here; approaches -∞ from the left and \+∞ from the right"/);
  await widths(390); await audit('mirror focal boundary'); await shot('08-mirror-narrow-pole');
  await object.press('ArrowRight'); assert.match((await metrics())[1], /110 cm · outside plot/);
  await object.press('Home'); assert.deepEqual(await metrics(), ['2 cm', '-2.5 cm']);
  await focus.press('End'); assert.equal(await focus.getAttribute('aria-valuetext'), '16 cm');
  await root.getByRole('textbox', { name: /What happens at the focus/ }).fill('The denominator is zero at focus and changes sign across it.');
  await btn('Read the model explanation').press('Enter'); assert.match(await aria(), hiddenAnswer);
  await btn('Ask about this setup').press('Enter');
  assert.match(await page.locator('#follow-up').innerText(), /Object distance: 2 cm.*Focal length: 16 cm.*Nothing sent/);
  notes.storage.mirror = await saved();
  assert.deepEqual(notes.storage.mirror.parameters, { object: 2, focus: 16 });
  assert.equal(notes.storage.mirror.modelNoteRead, true);
  assert.equal(notes.storage.mirror.prediction.supportBefore, false);
  await page.getByRole('button', { name: 'Switch plot and controls order' }).press('Enter');
  assert.match(await root.locator('.vax-row').first().innerText(), /Image distance/);
  assert.deepEqual(await saved(), notes.storage.mirror);
  assert.equal(await root.getByRole('textbox', {name: /What happens at the focus/}).inputValue(), notes.storage.mirror.explanation);
  await page.reload(); await open();
  assert.deepEqual(await saved(), notes.storage.mirror);
  await btn('Reset controls').press('Enter');
  assert.deepEqual(await metrics(), ['30 cm','15 cm']);
  notes.storage.mirrorReset = await saved();
  assert.deepEqual(notes.storage.mirrorReset, { ...notes.storage.mirror, parameters: { object: 30, focus: 10 } });
  await shot('09-mirror-explain-reset');

  await go('mirror-prior'); await open();
  assert.equal(await saved(), null);
  assert.equal(await root.locator('.vax-hint').getAttribute('open'), null);
  assert.equal(await root.locator('.vax').evaluate(n => [...n.children].at(-1).classList.contains('vax-hint')), true);
  await root.getByText('Optional hint', { exact: true }).press('Enter');
  await root.getByText(/Keep the focal length fixed\. Think/).waitFor({state:'visible'});
  await root.getByRole('textbox').first().fill('I used the denominator hint.'); await btn('Record prediction').press('Enter');
  assert.match(await root.locator('.vax-status').innerText(), /· assisted.*Nothing is graded/);
  notes.storage.assisted = await saved(); assert.equal(notes.storage.assisted.prediction.supportBefore, true);
  await shot('10-mirror-prior-assisted');
  // Fresh isolated host mount to exercise Skip and inspect exact event payload, not just the status copy.
  notes.receipts.hook = await page.evaluate(() => {
    const spec = JSON.parse(document.querySelector('#data').textContent).spec;
    const isolated = document.createElement('div'); document.querySelector('article').append(isolated);
    const events = [];
    const handle = VisualAidExplainerV1.mount(isolated, spec, {onEvent: e => events.push(e)});
    [...isolated.querySelectorAll('button')].find(b => b.textContent === 'Skip prediction').click();
    [...isolated.querySelectorAll('button')].find(b => b.textContent === 'Ask about this setup').click();
    handle.destroy(); isolated.remove(); return events;
  });
  assert.equal(notes.receipts.hook[0].practice.condition, 'skipped');
  assert.deepEqual(Object.keys(notes.receipts.hook[1]).sort(), ['aid','key','parameters','type','version']);

  await desktop(); await go('print-shop'); await open();
  assert.deepEqual(await metrics(), ['4 booklets', '$16', '$20']);
  assert.equal(await text('Plan A · walk-up costs $4 less at this run size.').isVisible(), true);
  await ctrl(/Number of booklets/).press('ArrowRight'); await ctrl(/Number of booklets/).press('ArrowRight');
  assert.deepEqual(await metrics(), ['6 booklets', '$24', '$24']);
  assert.equal(await text('The plans tie at $24.').isVisible(), true);
  await ctrl(/Plan B set-up fee/).press('ArrowRight'); await ctrl(/Plan B set-up fee/).press('ArrowRight');
  assert.equal(await text('Plan A · walk-up costs $2 less at this run size.').isVisible(), true);
  await ctrl(/Number of booklets/).press('ArrowRight'); assert.equal(await text('The plans tie at $28.').isVisible(), true);
  notes.storage.printShop = await saved(); await shot('11-print-shop-extension');
  await mobile(320); await widths(320);
  await ctrl(/Number of booklets/).press('Home'); await ctrl(/Plan B set-up fee/).press('Home');
  assert.deepEqual(await metrics(), ['0 booklets','$0','$0']);
  await go('caller-input'); await open();
  assert.equal(await saved(), null); assert.deepEqual(await metrics(), ['9 programs','$45','$47']);
  await ctrl(/Number of programs/).press('ArrowRight'); assert.deepEqual(await metrics(), ['10 programs','$50','$50']);
  notes.storage.externalCaller = await saved(); assert.notEqual(notes.storage.externalCaller.key, notes.storage.printShop.key);
  assert.equal(await text('The plans tie at $50.').isVisible(), true); await widths(320); await audit('external caller narrow'); await shot('12-external-caller-narrow');

  for (const id of ['mirror', 'mirror-prior', 'photosynthesis-words', 'photosynthesis-unchecked', 'words-sufficient']) notes.receipts[id] = JSON.parse(await readFile(join(site, `${id}.receipt.json`), 'utf8'));
  assert.equal(notes.receipts['mirror-prior'].timing.support, 'optional-on-demand');
  assert.deepEqual(notes.errors, []);
  console.log(`Explainer browser proof PASS: cutaway, selected process, model gate/pole/reset, preserved practice, extension and changed caller. ${proof}`);
} finally {
  await writeFile(join(proof, 'browser-readback.json'), JSON.stringify(notes, null, 2) + '\n');
  await browser.close();
}
