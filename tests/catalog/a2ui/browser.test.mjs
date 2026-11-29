import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { catalog, registeredKinds, scriptJSON } from '../../../src/catalog/index.mjs';
import { catalogIds, protocol } from '../../../src/catalog/a2ui/index.mjs';
import { wireJSON } from '../../../src/catalog/a2ui/wire.mjs';
import { bundleClient } from '../../../examples/catalog-a2ui/bundle.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const example = fileURLToPath(new URL('../../../examples/catalog-a2ui/', import.meta.url));
const output = join(example, 'output');
const skip = !playwright && 'Set PLAYWRIGHT_MODULE to an existing local Playwright.';
const url = path => pathToFileURL(path).href;

async function browserTest(t) {
  mkdirSync(output, { recursive: true });
  const work = mkdtempSync(join(output, 'proof-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const { chromium } = await import(url(playwright));
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 320, height: 900 } });
  const errors = [], remote = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (/^https?:/i.test(request.url())) remote.push(request.url()); });
  t.after(() => { assert.deepEqual(errors, []); assert.deepEqual(remote, []); });
  return { page, work };
}

test('offline notebook mounts every registry kind in the official client and supports keyboard and deletion', { skip }, async t => {
  const { page, work } = await browserTest(t);
  execFileSync(process.execPath, [join(example, 'build.mjs'), work]);
  const manifest = JSON.parse(readFileSync(join(work, 'manifest.json'), 'utf8'));
  for (const name of ['@a2ui/web_core', '@a2ui/lit']) assert.equal(manifest.dependencies[name].version, '0.16.0');
  await page.goto(url(join(work, 'index.html')));
  for (const kind of registeredKinds) {
    const slot = page.locator(`[data-slot="${kind.id}"]`);
    await slot.locator(`a2ui-surface va-catalog-${kind.id} .va-visual`).waitFor();
    assert.ok(await slot.locator('.va-alt').textContent());
  }
  const drawing = page.locator('[data-slot="drawing-time"]');
  const tabs = drawing.getByRole('tab');
  await tabs.first().waitFor();
  assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Tab');
  assert.equal(await tabs.first().evaluate(el => document.activeElement === el && el.matches(':focus-visible')), true);
  assert.equal(await tabs.first().evaluate(el => getComputedStyle(el).outlineWidth), '2px');
  await page.keyboard.press('ArrowRight');
  assert.equal(await tabs.last().evaluate(el => document.activeElement === el), true);
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  const visual = drawing.locator('[data-va-kind="bar"]');
  await visual.waitFor();
  await page.keyboard.press('Tab');
  const inspector = visual.locator('[data-va-inspection]');
  assert.equal(await inspector.evaluate(el => document.activeElement === el && el.matches(':focus-visible')), true);
  assert.equal(await visual.getAttribute('tabindex'), null);
  await page.keyboard.press('Home');
  assert.equal(await inspector.locator('[data-va-focused]').count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await inspector.locator('[data-va-focused]').count(), 0);
  await drawing.getByText('Text alternative', { exact: true }).focus();
  await page.keyboard.press('Enter');
  assert.match(await drawing.locator('.va-alt[open]').textContent(), /25 min/);
  const toggle = page.locator('[data-slot="view-toggle"]');
  const button = toggle.getByRole('button', { name: 'Dots' });
  await button.focus();
  await page.keyboard.press('Space');
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  await page.locator('#inspect-slot > summary').press('Enter');
  await page.locator('[data-inspect="view-toggle"]').press('Enter');
  const wire = page.getByLabel('A2UI JSON');
  const batch = JSON.parse(await wire.textContent());
  assert.equal(batch[1].updateComponents.components[0].component, 'VaViewToggle');
  await page.getByRole('button', { name: 'Close selected slot' }).click();
  assert.equal(await toggle.locator('a2ui-surface').count(), 0);
  assert.deepEqual(JSON.parse(await wire.textContent()).at(-1), { version: protocol, deleteSurface: { surfaceId: 'view-toggle' } });
  await page.getByRole('button', { name: 'Reopen selected slot' }).click();
  await button.waitFor();
  assert.equal(await button.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('[data-failed]').count(), 0);
  for (const width of [680, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.A2UI_SCREENSHOTS) {
      await page.locator('[aria-labelledby="workshop-title"]').screenshot({ path: join(output, `workshop-${width}.png`) });
    }
  }
});

test('client refuses unadvertised catalogs and tampering before processing; mixed catalogs resolve local rasters', { skip }, async t => {
  const { page, work } = await browserTest(t);
  // Test-only registrations: there are no media or spatial kind modules on this branch.
  const registrations = [
    { id: catalogIds.media, protocol, components: [{ kind: 'proof-image', name: 'VaProofImage', family: 'image', tagName: 'va-proof-image', requires: ['image.display'] }] },
    { id: catalogIds.spatial, protocol, components: [{ kind: 'proof-model', name: 'VaProofModel', family: 'scene', tagName: 'va-proof-model', requires: ['render.webgl', 'render.interact'] }] },
  ];
  const props = { revision: 'a'.repeat(64), spec: { caption: 'Test component', data: {}, assets: [] }, alt: [{ type: 'paragraph', text: 'Text counterpart.' }] };
  const messages = [
    { version: protocol, createSurface: { surfaceId: 'test', catalogId: catalogIds.media } },
    { version: protocol, updateComponents: { surfaceId: 'test', components: [
      { id: 'root', component: 'Tabs', tabs: [{ title: 'Photo', child: 'photo' }, { title: 'Model', child: 'model' }] },
      { ...props, id: 'photo', component: 'VaProofImage', spec: { ...props.spec, assets: ['proof'] } },
      { ...props, id: 'model', component: 'VaProofModel', '@catalogId': catalogIds.spatial },
    ] } },
  ];
  const deletion = { version: protocol, deleteSurface: { surfaceId: 'test' } };
  const batch = { messages, deletion };
  const seal = value => createHash('sha256').update(wireJSON(value)).digest('hex');
  const malformed = structuredClone(batch);
  malformed.messages[1].updateComponents.components[1].spec.extra = 'not in schema';
  const png = readFileSync(new URL('../../../fixtures/observatory.png', import.meta.url)).toString('base64');
  const { script } = await bundleClient(`
    import { createClient } from '../../src/catalog/a2ui/client.mjs';
    import { renderAnnotationOverlay } from '../../src/catalog/images/annotations.mjs';
    const batch = ${scriptJSON(batch)};
    const malformed = ${scriptJSON(malformed)};
    const approved = ${scriptJSON(seal(batch))};
    const options = {
      catalogs: ${scriptJSON(registrations)},
      families: ${scriptJSON(Object.fromEntries(catalog.families.map(f => [f.id, f])))},
      renderers: {
        'proof-image': { render: (_, {raster}) => '<img alt="The photo" src="' + raster('proof') + '">' + renderAnnotationOverlay([], 30, 30) },
        'proof-model': { render: () => '<p>Test model</p>', mount: root => { root.dataset.mounted = 'true'; return () => { document.body.dataset.cleaned = 'true'; }; } },
      },
    };
    const target = document.getElementById('mount');
    window.tryProof = async mode => {
      delete target.dataset.error;
      const client = createClient(mode === 'unadvertised' ? { ...options, advertisedCatalogs: [${scriptJSON(catalogIds.media)}] } : options);
      const incoming = structuredClone(mode === 'malformed' ? malformed : batch);
      if (mode === 'tampered') incoming.messages[1].updateComponents.components[1].revision = 'b'.repeat(64);
      try {
        const handle = await client.mount(target, incoming, mode === 'malformed' ? ${scriptJSON(seal(malformed))} : approved, {
          raster: id => id === 'proof' && mode !== 'remote' ? 'data:image/png;base64,${png}' : 'https://example.test/unadmitted.png',
          onError: error => { target.dataset.error = error.message; },
        });
        window.closeProof = () => handle.destroy();
        return 'mounted';
      } catch (error) { return error.message; }
    };
  `);
  const path = join(work, 'client-proof.html');
  writeFileSync(path, `<meta charset="utf-8"><main id="mount"></main><script>${script.replace(/<\/script/gi, '<\\/script')}</script>`);
  await page.goto(url(path));
  for (const [mode, pattern] of [['unadvertised', /not advertised.*spatial/], ['tampered', /approved host revision/], ['malformed', /unknown|invalid|additional|unrecognized/i]]) {
    assert.match(await page.evaluate(mode => window.tryProof(mode), mode), pattern);
    assert.equal(await page.locator('a2ui-surface').count(), 0);
  }
  assert.equal(await page.evaluate(() => window.tryProof('remote')), 'mounted');
  await page.locator('#mount[data-error]').waitFor();
  assert.equal(await page.locator('img').count(), 0);
  await page.evaluate(() => window.closeProof());
  assert.equal(await page.evaluate(() => window.tryProof('ok')), 'mounted');
  const pic = page.getByRole('img', { name: 'The photo' });
  await page.waitForFunction(() => document.querySelector('img, #mount[data-error]'));
  assert.equal(await page.locator('#mount').getAttribute('data-error'), null);
  assert.ok(await pic.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
  await page.getByRole('tab', { name: 'Model' }).click();
  await page.locator('[data-va-kind="proof-model"][data-mounted]').waitFor();
  await page.evaluate(() => window.closeProof());
  assert.equal(await page.locator('body').getAttribute('data-cleaned'), 'true');
});
