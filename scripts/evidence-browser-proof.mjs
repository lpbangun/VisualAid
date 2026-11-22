// Run after ./scripts/build-library <caller-intent.json>. Offline, no server.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [proof, name] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
const site = new URL('../.visualaid-build/host/site/', import.meta.url);
const result = JSON.parse(await readFile(new URL('your-lesson.result.json', site), 'utf8'));
const input = JSON.parse(await readFile(new URL('your-lesson.input.json', site), 'utf8'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true, viewport: name === 'assisted' ? { width: 390, height: 844 } : { width: 1024, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith('file:')) errors.push(request.url()); });
  await page.goto(new URL('index.html', site).href);
  await page.getByRole('link', { name: /Caller-supplied/ }).click();
  const slot = page.getByText('Open optional lesson aid', { exact: true });
  const report = { browser: browser.version(), ...input, result, slotAvailable: !!await slot.count(), errors };
  if (report.slotAvailable) {
    await slot.press('Enter');
    await page.getByRole('radio', { name: 'Higher' }).waitFor();
    report.hintCount = await page.locator('.va-hint').count();
    report.hintOpen = await page.locator('.va-hint[open]').count();
    report.feedbackBefore = await page.locator('.va-feedback').isVisible();
  }
  report.route = await page.locator('.decision').innerText();
  if (name === 'withheld') {
    const html = await page.content();
    assert.ok(!html.includes(input.input.facts[1].text));
    assert.ok(!html.includes(input.input.sources[1].citation));
  }
  await page.screenshot({ path: join(proof, `${name}.png`), fullPage: true });
  if (report.slotAvailable) {
    await page.getByRole('radio', { name: 'Higher' }).check();
    await page.getByRole('textbox').fill('Practice: I compared the endpoints.');
    await page.getByRole('button', { name: 'Compare with the data' }).click();
    report.feedbackAfter = await page.locator('.va-feedback').innerText();
    report.storage = await page.evaluate(() => Object.entries(localStorage).map(([key, value]) => [key, JSON.parse(value)]));
    await page.reload();
    await slot.press('Enter');
    await page.getByText(report.feedbackAfter, { exact: true }).waitFor();
    report.feedbackAfterReload = await page.locator('.va-feedback').innerText();
    assert.equal(report.feedbackBefore, false);
    assert.match(report.feedbackAfterReload, /Your reason was not evaluated/);
    assert.deepEqual(report.storage, [[`field-notes:anonymous-practice:${result.artifact.attemptKey}`,
      { version: 1, action: 'predicted', choice: 'higher', reason: 'Practice: I compared the endpoints.' }]]);
  }
  await writeFile(join(proof, `${name}.json`), JSON.stringify(report, null, 2) + '\n');
  assert.deepEqual(errors, []);
  if (process.env.EXPECT_EVIDENCE_FIX === '1') {
    assert.equal(result.outcome, 'visual');
    assert.equal(report.hintOpen, 0);
    if (name === 'assisted') {
      assert.match(report.route, /solution was shown .* independent demonstration remains unknown/i);
      assert.equal(report.hintCount, 1);
    } else {
      assert.match(report.route, /Hint withheld: .* unverified source/);
      assert.equal(report.hintCount, 0);
    }
  }
  console.log(`${name}: ${result.outcome}; scaffold=${result.receipt.timing?.scaffold ?? 'absent'}; reported hints=${JSON.stringify(result.receipt.support?.hints ?? null)}; opened hint count=${report.hintOpen ?? 'n/a'}; saved records=${report.storage?.length ?? 'n/a'}`);
} finally { await browser.close(); }
