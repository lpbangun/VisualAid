import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
const site = resolve('.visualaid-build/host/site');
const proof = resolve(process.argv[2] ?? '.visualaid-build/proof/al-reader');
await mkdir(proof, { recursive: true });
const read = async name => JSON.parse(await readFile(join(site, `${name}.json`), 'utf8'));
const browser = await chromium.launch();
const report = { browser: browser.version(), transport: 'file://, offline', storage: {}, errors: [], audits: {} };
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 950 } });
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(String(e)));
  page.on('console', e => { if (e.type() === 'error') report.errors.push(e.text()); });
  page.on('requestfailed', e => report.errors.push(e.url()));
  page.on('request', e => { if (!e.url().startsWith('file:')) report.errors.push(e.url()); });
  const go = async name => { await page.goto(pathToFileURL(join(site, `${name}.html`)).href); };
  const shot = (name, loc) => loc ? loc.screenshot({ path: join(proof, `${name}.png`) }) : page.screenshot({ path: join(proof, `${name}.png`), fullPage: true });
  const opt = page.getByRole('checkbox');
  const reach = page.getByRole('button', { name: 'Offer at this block' });
  const aid = page.locator('[data-al-view] .va-root');
  const route = page.locator('[data-al-view]');
  const lesson = () => page.locator('.al-lesson').innerText();
  const width = async w => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), w);
  const offer = async () => {
    await reach.press('Enter');
    assert.equal(await aid.isVisible(), false);
    await page.getByText('Open optional support', { exact: true }).press('Enter');
    await aid.waitFor();
  };
  const order = () => aid.locator('.va-row > *').evaluateAll(els => els.map(el => el.className));
  const assertUnwrappedTicks = async () => assert.equal(await aid.locator('.va-ticks > div span').last().evaluate(el => {
    const r = document.createRange(); r.selectNodeContents(el);
    return r.getClientRects().length;
  }), 1, 'A multi-digit tick must stay on one line');
  const counts = () => aid.locator('tbody tr').evaluateAll(rows => rows.map(r => [...r.cells].map(c => c.textContent)));
  const storage = () => page.evaluate(() => Object.keys(localStorage));
  await go('index');
  await page.getByRole('link', { name: /Absolute Learning–shaped reader/ }).press('Enter');
  await page.waitForURL('**/al-reader.html');
  const canonical = await lesson();
  assert.match(canonical, /Read the tray record[\s\S]*Closing tally[\s\S]*Green tray: 12/);
  assert.match(await route.innerText(), /Unknown.*did not authorize[\s\S]*Optional hint first/);
  assert.match(await page.locator('.al-controls').innerText(), /Self-report \(not an attempt\)/);
  assert.equal(await aid.isVisible(), false);
  assert.equal(await opt.isChecked(), false);
  await shot('01-released-lesson-before-offer');
  await offer();
  assert.deepEqual(await order(), ['va-hint', 'va-chart']);
  assert.equal(await aid.locator('.va-hint').getAttribute('open'), null);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Optional hint');
  assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const snapshot = await aid.ariaSnapshot();
  assert.match(snapshot, /row "Green tray 12"/);
  assert.deepEqual(await counts(), [['Blue tray', '7'], ['Green tray', '12'], ['Orange tray', '0']]);
  assert.equal(await aid.locator('.va-bar-row rect').first().evaluate(el => getComputedStyle(el).fill), 'rgb(37, 99, 235)');
  await assertUnwrappedTicks();
  await shot('02-host-skinned-chart-and-table');
  await page.getByRole('button', { name: 'Continue without the aid' }).press('Enter');
  assert.equal(await aid.isVisible(), false);
  assert.equal(await lesson(), canonical);
  await opt.press('Space');
  assert.match(await route.innerText(), /Observed.*independent first attempt[\s\S]*Task first/);
  assert.equal(await aid.isVisible(), false, 'Consent is not a display decision');
  await offer();
  assert.deepEqual(await order(), ['va-chart', 'va-hint']);
  await page.setViewportSize({ width: 390, height: 844 }); await width(390);
  await assertUnwrappedTicks();
  await shot('03-consented-observed-mobile');
  await opt.press('Space');
  assert.equal(await aid.isVisible(), false);
  assert.match(await route.innerText(), /Unknown.*did not authorize/);
  assert.deepEqual(await storage(), []);
  await page.reload();
  assert.equal(await opt.isChecked(), false);
  assert.equal(await aid.isVisible(), false);
  report.storage.afterReload = await storage();

  await go('al-assisted'); await opt.press('Space');
  assert.match(await route.innerText(), /Observed.*assisted attempt; independent evidence remains unknown/);
  await offer(); assert.deepEqual(await order(), ['va-hint', 'va-chart']);
  await shot('04-assisted-not-independent');
  await go('al-new-release'); await opt.press('Space');
  assert.match(await route.innerText(), /Unknown.*no relevant, current-release attempt/);
  await offer();
  assert.deepEqual(await counts(), [['Main desk', '3'], ['Mobile cart', '3'], ['Annex', '14']]);
  await width(390);
  await shot('05-unseen-release-mobile');
  await go('al-table'); await offer();
  assert.equal(await aid.locator('svg, form').count(), 0);
  assert.match(await aid.ariaSnapshot(), /row "Orange tray 0"/);
  await shot('06-table-preference');
  for (const [name, reason] of [['al-prose', /prose only/], ['al-citation-only', /Citation-only/], ['al-conflict', /Conflicting/], ['al-missing-binding', /per-element/]]) {
    await go(name);
    assert.ok(await reach.isDisabled());
    assert.equal(await aid.count(), 0);
    assert.match(await route.innerText(), reason);
    const receipt = await read(`${name}.receipt`);
    assert.equal(receipt.withoutConsent.chosen, 'No aid');
    assert.match(receipt.withoutConsent.rationale, reason);
  }
  await shot('07-missing-binding-no-fit');
  await go('al-reader');
  await page.getByText('Inspect host cases and compatibility').press('Enter');
  assert.match(await page.locator('.al-inspect').innerText(), /asset-ID placeholder[\s\S]*does not wire interaction callbacks or response IDs/);
  await shot('08-unsupported-in-reader');
  assert.equal(await lesson(), canonical);
  report.receipts = {};
  for (const name of ['al-reader', 'al-assisted', 'al-new-release', 'al-table', 'al-prose', 'al-citation-only', 'al-conflict', 'al-missing-binding']) {
    const receipt = await read(`${name}.receipt`);
    assert.equal(receipt.release.fixture_digest_after, receipt.release.fixture_digest_before);
    assert.equal(receipt.release.visual_decision.kind, 'none');
    report.receipts[name] = receipt;
  }
  assert.notEqual(report.receipts['al-reader'].release.fixture_digest_after, report.receipts['al-new-release'].release.fixture_digest_after);
  const spec = await read('al-reader.spec-proposal');
  assert.deepEqual(spec.payload.series[0].points.map(p => p.y), [7, 12, 0]);
  assert.equal(spec.element_bindings.length, 6);
  assert.equal(spec.interaction.kind, 'none');
  report.specBindings = spec.element_bindings;
  report.storage.atEnd = await storage();
  assert.deepEqual(report.storage, { afterReload: [], atEnd: [] });
  assert.doesNotMatch(await page.content(), /synthetic-learner|Synthetic private response|criterion_evidence|attempt-independent/);
  report.a11y = { tableSnapshot: snapshot, widths: [390, 1280], keyboard: 'native buttons, disclosure, consent and hint focus; visible focus verified' };

  await page.setViewportSize({ width: 1280, height: 950 });
  await offer();
  await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
  await width(1280);
  await shot('09-reader-200-percent-css-zoom');
  assert.deepEqual(report.errors, []);
  const axe = process.env.AXE_SCRIPT;
  // Axe may try to re-read the already loaded stylesheets. The fixture's CSP
  // denies those requests; product journeys above run with the same CSP.
  const auditRequests = [];
  report.auditBlockedStylesheetReads = auditRequests;
  if (axe) {
    const audit = async name => {
      const result = await page.evaluate(async code => {
        // DevTools evaluation supplies the already installed local audit function; no network and no product script change.
        (0, eval)(code);
        const { violations, incomplete } = await window.axe.run();
        return { violations: violations.map(({ id, nodes }) => ({ id, targets: nodes.map(n => n.target) })), incomplete: incomplete.map(x => x.id) };
      }, await readFile(axe, 'utf8'));
      report.audits[name] = result;
      assert.deepEqual(result.violations, [], name);
    };
    await audit('al-chart-200-percent');
    for (const id of ['earthrise', 'observatory', 'trays']) {
      await page.setViewportSize({ width: 390, height: 844 }); await go(id);
      await page.getByText('Open optional lesson aid').press('Enter');
      await width(390); await audit(id);
    }
    await page.goto(pathToFileURL(resolve('lane-review/index.html')).href);
    await width(390); await audit('lane-before');
    await page.locator('[data-case=unknown] [data-skip]').press('Enter');
    await audit('lane-after');
    const localStyle = /^file:\/\/.*\/(?:host|visualaid|lane)\.css$/;
    for (const message of report.errors.splice(0)) {
      const blocked = /^Connecting to '(file:\/\/[^']+)' violates .*Content Security Policy directive: "default-src 'none'"/.exec(message);
      assert.ok(localStyle.test(blocked?.[1] ?? message), `Unexpected error during audit: ${message}`);
      auditRequests.push(blocked?.[1] ?? message);
    }
  }
  assert.deepEqual(report.errors, []);
  await writeFile(join(proof, 'browser-readback.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`PASS (AL-shaped reader, offline Chromium): consent/timing, no learner writes, pinned releases, source gates, exact native chart proposal, keyboard/ARIA, 200% CSS zoom; axe states: ${Object.keys(report.audits).length}. Evidence: ${proof}`);
} finally { await browser.close(); }
