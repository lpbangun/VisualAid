// Replay the actual generated review without a server or network access.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.PLAYWRIGHT_MODULE;
if (!modulePath) throw new Error('Set PLAYWRIGHT_MODULE to an already available Playwright index.mjs.');
const { chromium } = await import(pathToFileURL(resolve(modulePath)).href);
const proof = resolve(process.argv[2] ?? '.card/lane-proof');
const review = resolve(process.env.LANE_REVIEW_DIR ?? 'lane-review');
const url = pathToFileURL(join(review, 'index.html')).href;
const read = async name => JSON.parse(await readFile(join(review, `${name}.json`), 'utf8'));
await mkdir(proof, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1152, height: 950 }, offline: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('requestfailed', request => errors.push(`${request.url()} ${request.failure()?.errorText}`));
  page.on('request', request => { if (!request.url().startsWith('file:')) errors.push(`Network request: ${request.url()}`); });
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const current = () => page.locator('[data-case]:visible');
  const pred = () => current().locator('.prediction');
  const reason = () => pred().getByRole('textbox');
  const verdict = () => pred().locator('.feedback');
  const key = name => read(`${name}.artifact`).then(a => a.attemptKey);
  const saved = async name => page.evaluate(key => JSON.parse(localStorage.getItem(key)), await key(name));
  const shot = name => page.screenshot({ path: join(proof, `${name}.png`), fullPage: true });
  const order = () => current().locator('[data-block]').evaluateAll(els => els.map(e => e.dataset.block));
  const activeId = () => page.evaluate(() => document.activeElement.id);
  const visibleName = () => current().getAttribute('data-case');
  const radio = choice => pred().getByRole('radio', { name: `${choice} lane` });
  const press = async (loc, key = 'Enter') => loc.press(key);
  const navigate = async (label, name) => {
    await press(page.getByRole('navigation').getByRole('link', { name: label }));
    await page.locator(`[data-case=${name}]:visible`).waitFor();
    assert.equal(await visibleName(), name);
  };
  const neutral = async expected => {
    assert.equal(await verdict().textContent(), '');
    assert.equal(await pred().locator('svg').getAttribute('aria-hidden'), 'true');
    assert.equal(await pred().locator('svg').getAttribute('aria-label'), null);
    const ax = await pred().ariaSnapshot();
    assert.doesNotMatch(ax, /Lane (blocked|open)\.|The defender’s circle touches or crosses|There is a gap|Closest point on the pass/);
    assert.equal(await pred().locator('.lane-detail').count(), 0);
    const ring = pred().locator('.pitch .defender circle');
    assert.equal(await ring.getAttribute('r'), '8');
    assert.equal(await ring.evaluate(el => getComputedStyle(el).fill), 'none');
    assert.ok((await ring.boundingBox()).width >= 20);
    const roles = ['passer', 'receiver', 'defender'];
    const coords = await pred().locator('.pitch circle').evaluateAll(circles => circles.map(c => ['cx', 'cy'].map(a => Number(c.getAttribute(a)))));
    assert.deepEqual(coords, roles.map(role => expected[role]));
    const line = await pred().locator('.pitch line').evaluate(el => ['x1', 'y1', 'x2', 'y2'].map(a => Number(el.getAttribute(a))));
    assert.deepEqual(line, [...expected.passer, ...expected.receiver]);
    return await pred().locator('.pitch').evaluate(el => ['.segment', '.defender circle'].map(sel => {
      const css = getComputedStyle(el.querySelector(sel));
      return [css.stroke, css.fill, css.strokeDasharray];
    }));
  };
  const scenario = name => read(`${name}.intent`).then(i => i.facts.scenario);
  await page.goto(url);
  assert.equal(await page.getByRole('heading', { name: 'Read the passing lane.' }).count(), 1, 'Generated passing-lane entry is missing');
  assert.match(await page.locator('.simulation').innerText(), /Simulated offline author/);
  assert.equal(await visibleName(), 'unknown');
  assert.deepEqual(await order(), ['support', 'prediction']);
  assert.equal(await saved('unknown'), null);
  const unknownStyle = await neutral(await scenario('unknown'));
  await shot('01-unknown-offer');

  // Optional support followed by the keyboard jump. No diagnostic is required.
  await press(current().getByText('Open the worked example', { exact: true }));
  assert.match(await current().locator('.example-result').innerText(), /Example: open/);
  await press(current().getByRole('link', { name: 'your prediction' }));
  assert.equal(await activeId(), 'unknown-task');
  await page.keyboard.press('Tab'); // Positions summary is next in reading order.
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Pitch positions in words');
  await page.keyboard.press('Enter');
  const table = pred().getByRole('table', { name: 'Marker centres' });
  assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows => rows.map(r => [...r.cells].map(c => c.textContent))),
    [['Passer (P)', '32', '74'], ['Receiver (R)', '208', '74'], ['Defender (D)', '128', '80']]);
  const accessibleBefore = await pred().ariaSnapshot();
  assert.match(accessibleBefore, /radius 8 units/);
  assert.match(accessibleBefore, /Defender \(D\) 128 80/);
  assert.deepEqual(await neutral(await scenario('unknown')), unknownStyle);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.value), 'open');
  await page.keyboard.press('ArrowRight');
  assert.equal(await radio('Blocked').isChecked(), true);
  await press(pred().getByRole('button', { name: 'Reveal after prediction' }));
  assert.equal(await verdict().textContent(), ''); // Choice alone cannot reveal.
  await reason().fill('   ');
  await press(pred().getByRole('button', { name: 'Reveal after prediction' }));
  assert.equal(await verdict().textContent(), '');
  const draftReason = 'The defender is 6 units from the line and the circle reaches 8.';
  await reason().fill(draftReason);
  await press(current().getByRole('button', { name: 'Swap panel order' }));
  assert.deepEqual(await order(), ['prediction', 'support']);
  assert.equal(await reason().inputValue(), draftReason);
  assert.equal(await radio('Blocked').isChecked(), true);
  const draft = await saved('unknown');
  assert.deepEqual(draft, { version: 1, evidenceBasis: { kind: 'unknown' }, route: 'support-first', learnerAction: 'draft',
    supportUsed: { worked: true, hint: false }, choice: 'blocked', reason: draftReason, layoutReversed: true });
  await shot('02-unknown-draft-swapped');
  await page.reload();
  const afterReload = await saved('unknown');
  assert.deepEqual(afterReload, draft);
  assert.deepEqual(await order(), ['prediction', 'support']);
  assert.equal(await reason().inputValue(), draftReason);
  assert.equal(await radio('Blocked').isChecked(), true);
  assert.deepEqual(await neutral(await scenario('unknown')), unknownStyle);
  await shot('03-unknown-draft-restored');
  await press(pred().getByRole('button', { name: 'Reveal after prediction' }));
  assert.match(await verdict().innerText(), /Lane blocked\.\s+The defender’s circle touches or crosses/);
  assert.match(await verdict().innerText(), /matches the toy rule.*not evaluated/);
  assert.equal(await verdict().evaluate(el => el === document.activeElement), true);
  const revealed = await saved('unknown');
  assert.deepEqual(revealed, { ...draft, learnerAction: 'predicted' });
  await page.reload();
  assert.match(await verdict().innerText(), /Lane blocked/);
  assert.equal(await reason().inputValue(), draftReason);
  const closeup = pred().locator('.lane-detail');
  assert.match(await verdict().innerText(), /Closest point on the pass: 6 units.*reach: 8 units/);
  assert.equal(await closeup.locator('.distance-guide').getAttribute('y2'), '80');
  assert.ok((await closeup.locator('.reach-ring').boundingBox()).width > (await pred().locator('.pitch .defender circle').boundingBox()).width);
  await shot('04-unknown-reveal');

  // Fresh task first, no automatic support. Narrow width and keyboard disclosure.
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('04b-unknown-reveal-mobile');
  await navigate('Prior demonstration', 'demonstrated');
  assert.deepEqual(await order(), ['prediction', 'support']);
  assert.equal(await current().locator('[data-support][open]').count(), 0);
  assert.equal(await saved('demonstrated'), null);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(await neutral(await scenario('demonstrated')), unknownStyle);
  await shot('05-demonstrated-mobile');
  await press(current().getByText('Show a hint', { exact: true }));
  await press(current().getByText('Open the worked example', { exact: true }));
  const knownReason = 'The defender is well below the diagonal path.';
  await radio('Blocked').check(); // Intentionally mismatched choice to verify choice-only feedback.
  await reason().fill(knownReason);
  await press(pred().getByRole('button', { name: 'Reveal after prediction' }));
  assert.match(await verdict().innerText(), /Lane open\..*\n[\s\S]*does not match.*not evaluated/);
  const known = await saved('demonstrated');
  assert.deepEqual(known, { version: 1, evidenceBasis: { kind: 'demonstrated', skill: 'marker-overlap-v1', exampleId: 'prior-drill-08' },
    route: 'prediction-first', learnerAction: 'predicted', supportUsed: { worked: true, hint: true }, choice: 'blocked', reason: knownReason, layoutReversed: false });
  await shot('06-demonstrated-reveal');

  await navigate('Changed facts', 'changed');
  assert.equal((await scenario('changed')).id, (await scenario('unknown')).id);
  assert.notEqual(await key('unknown'), await key('changed'));
  assert.equal(await saved('changed'), null);
  assert.equal(await pred().locator('input:checked').count(), 0);
  assert.equal(await reason().inputValue(), '');
  assert.deepEqual(await neutral(await scenario('changed')), unknownStyle);
  await shot('07-changed-fresh');
  await press(pred().getByRole('button', { name: 'Skip to explanation' }));
  assert.match(await verdict().innerText(), /Lane open\.[\s\S]*Explanation only\. No prediction submitted/);
  const skipped = await saved('changed');
  assert.deepEqual(skipped, { ...draft, layoutReversed: false, supportUsed: { worked: false, hint: false }, learnerAction: 'skipped', choice: '', reason: '' });
  await shot('08-skip-explanation');

  for (const [label, name, text, image] of [
    ['Words only', 'words', /The passing-lane rule/, '09-words-only'], ['No fit', 'no-fit', /needs actual match footage/, '10-no-fit'],
  ]) {
    await navigate(label, name);
    assert.equal(await current().locator('svg,form').count(), 0);
    assert.match(await current().innerText(), text);
    assert.equal(await current().getAttribute('data-attempt'), null);
    await shot(image);
  }
  await navigate('Unknown evidence', 'unknown');
  assert.equal(await reason().inputValue(), draftReason);
  assert.match(await verdict().innerText(), /Lane blocked\./);
  assert.deepEqual(await saved('unknown'), revealed);
  const storageKeys = await page.evaluate(() => Object.keys(localStorage).sort());
  assert.deepEqual(storageKeys, (await Promise.all(['unknown', 'demonstrated', 'changed'].map(key))).sort());
  assert.deepEqual(errors, []);
  const report = { browser: `Chromium ${browser.version()}`, transport: 'file://, offline', errors, storageKeys,
    accessibility: { accessibleBefore, narrowWidth: 390, revealMeasurement: { distance: 6, radius: 8, units: 'grid units', beforeReveal: 'not present' } }, storage: { draft, afterReload, revealed, known, skipped },
    layout: 'Panel order swapped and restored; draft never revealed by either action', a2uiRender: 'not run' };
  const evidence = JSON.stringify(report, null, 2) + '\n';
  await writeFile(join(proof, 'browser-readback.json'), evidence);
  console.log('PASS: keyboard prediction + reason, neutral pitch/accessible table, draft reload and swap, choice feedback, changed facts, skip, words-only and no-fit; 0 errors.');
  console.log(`Readback and 11 screenshots: ${proof}`);
} finally { await browser.close(); }
