import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { offlineModuleGraph } from '../../scripts/catalog-browser.mjs';
import { catalogIds } from '../../src/catalog/a2ui/index.mjs';
import { catalog, compile, compileFallback, createCatalogHost, mountPolicy, rasterSource, registeredKinds, render, browserMountSource, scriptJSON } from '@visualaid/core/catalog';
import { createMountRuntime } from '@visualaid/core/catalog/runtime';
import { bindingContext } from '../../src/catalog/bind.mjs';
import { readBrief } from '../../src/explainer/v2/brief.mjs';
import { readEvidence } from '../../src/catalog/evidence.mjs';
import { renderBlock } from '../../src/catalog/frame.mjs';
import { view } from '../../src/catalog/lib/probe/inner.mjs';
import { exampleCandidate } from '../../src/catalog/lib/image/examples.mjs';
import { assertEquivalentFacts } from './image/fallback-facts.mjs';

const capabilities = catalog.capabilities.map(c => c.id);
const byKind = new Map(registeredKinds.map(module => [module.id, module]));
const example = id => byKind.get(id).examples[0];

// Trusted host evidence remains outside the v2 brief and writer proposal.
test('text tables, literal code and matrices bind to checked sources without extending v2', () => {
  const { brief } = structuredClone(example('bar'));
  for (let i = 0; i < 24; i++) brief.claims.push({ ...brief.claims[0], id: `band-${i}`, text: `Band ${i}` });
  const code = '  if (x < 2) return "<b>text</b>";';
  const raw = {
    code: { 'band-0': code },
    textTables: [{ id: 'trace', claim: 'band-1', headers: ['band-2', 'band-3'], rows: [['band-0', 'band-4']] }],
    matrices: [{ id: 'bands', claim: 'band-1', rowLabels: Array.from({ length: 24 }, (_, i) => `band-${i}`),
      columnLabels: ['band-2', 'band-3'], unit: 'Hz', values: Array.from({ length: 24 }, (_, i) => [i, i + .5]) }],
  };
  const data = readBrief(brief);
  const { ctx, bindings } = bindingContext({ ...data, evidence: readEvidence(raw, data) });
  const text = ctx.textTable('trace', '/fields/textTable');
  assert.deepEqual(text, { id: 'trace', title: 'Band 1', headers: ['Band 2', 'Band 3'], rows: [[code, 'Band 4']] });
  const alt = renderBlock({ type: 'table', headers: text.headers, rows: text.rows });
  assert.match(alt, /if \(x &lt; 2\)/);
  assert.doesNotMatch(alt, /<b>text<\/b>/);
  assert.equal(ctx.matrix('bands', '/fields/matrix').values.at(-1)[1], 23.5);
  assert.deepEqual(bindings().textTables, ['trace']);
  assert.deepEqual(bindings().matrices, ['bands']);
  assert.deepEqual(bindings().code, ['band-0']);
  assert.throws(() => createCatalogHost({ ...brief, evidence: raw }), /Unsupported field/);
  const corrupt = structuredClone(raw);
  corrupt.matrices[0].values[5].pop();
  assert.throws(() => createCatalogHost(brief, { evidence: corrupt }), /items/);
  brief.sources[0].status = 'withdrawn';
  const withdrawn = readBrief(brief);
  const blocked = bindingContext({ ...withdrawn, evidence: readEvidence(raw, withdrawn) }).ctx;
  for (const [key, id] of [['textTable', 'trace'], ['matrix', 'bands'], ['code', 'band-0']]) {
    assert.throws(() => blocked[key](id, '/fields/ref'), error => error.issue.code === 'source-unverified');
  }
});

test('literal code stays escaped and preserved through both the trace and the exact text table', () => {
  const { brief, proposal, evidence } = structuredClone(example('code-trace'));
  const line = '\t  if (x < 2) write("<b>text</b>");  ';
  evidence.code = { 'line-0-code': line };
  const primary = compile(brief, proposal, { evidence });
  const fallback = compileFallback(brief, proposal, { evidence });
  assert.equal(primary.spec.lines[0].code, line);
  assert.deepEqual(fallback.bindings.code, ['line-0-code']);
  assert.deepEqual(fallback.bindings.textTables, ['exact-rows']);
  assert.deepEqual(fallback.alt, primary.alt);
  assert.equal(fallback.spec.blocks[1].rows[0][0], line);
  for (const result of [primary, fallback]) {
    assert.match(render(result), /\t  if \(x &lt; 2\) write\(&quot;&lt;b&gt;text&lt;\/b&gt;&quot;\);  /);
    assert.doesNotMatch(render(result), /<b>text<\/b>/);
  }
  evidence.textTables[0].rows.reverse();
  assert.equal(compile(brief, proposal, { evidence }).diagnostics.at(-1).code, 'text-table-mismatch');
});

test('admitted sourced and generated handles use the public compiler and cannot be copied', () => {
  const { brief, proposal, assets } = example('sourced-photo');
  assert.equal(assets.length, 2);
  const result = compile(brief, proposal, { capabilities, assets });
  const fallback = compileFallback(brief, proposal, { capabilities, assets });
  assert.equal(result.kind, 'sourced-photo');
  assert.equal(fallback.kind, 'generated-illustration');
  assertEquivalentFacts(result, fallback);
  assert.match(JSON.stringify(fallback.alt), /Generated illustration · not evidence/);
  assert.doesNotMatch(JSON.stringify(fallback.alt), /Found for this passage|Creator:/);
  assert.deepEqual(fallback.refs, result.refs);
  assert.notEqual(rasterSource(result, result.media[0].id), rasterSource(fallback, fallback.media[0].id));
  assert.match(render(fallback), /Generated illustration · not evidence/);
  assert.throws(() => createCatalogHost(brief, { assets: structuredClone(assets) }), /live passing image acquisition/);
  assert.throws(() => rasterSource(result, 'unbound'), /Only rasters bound/);
});

test('public image acquisition searches once, then retries a generated fallback at most once', async () => {
  const { brief, proposal, imageFixture } = example('sourced-photo');
  const events = [];
  let attempts = 0;
  const pass = { pass: true, reason: 'Offline fixture only.' };
  const adapters = {
    search: async () => { events.push('search'); return exampleCandidate(imageFixture.image, 'sourced'); },
    generate: async () => { events.push('generate'); return exampleCandidate('lever', 'generated'); },
    evaluate: async ({ lane, subject }) => JSON.stringify({
      subject: lane === 'generated' && ++attempts === 2 ? pass : { ...pass, pass: false }, suitable: pass,
      ...(lane === 'generated' && { noText: pass, style: pass }), parts: subject.parts.map(({ id }) => ({ id, visible: true, location: null })),
    }),
    recordVerdict: async ({ lane, pass }) => events.push(`${lane}:${pass}`),
    storeImage: async (_, { asset }) => asset,
  };
  const result = await createCatalogHost(brief, { capabilities }).compileImage(proposal, imageFixture.request, adapters);
  assert.equal(result.kind, 'generated-illustration', JSON.stringify(result.diagnostics));
  assert.deepEqual(events, ['search', 'sourced:false', 'generate', 'generated:false', 'generate', 'generated:true']);
  assert.match(render(result), /Generated illustration · not evidence/);
});

function expressionProbe() {
  const fixture = structuredClone(example('function-plot'));
  const { brief, proposal } = fixture;
  brief.claims.push({ ...brief.claims[0], id: 'lower', text: 'Y-axis lower bound' });
  return { brief, proposal: { ...proposal, kind: 'parameter-probe', fields: { view: view('function-plot', proposal.fields),
    parameters: [{ label: 'lower', pointer: '/yDomain/0', min: -8, max: -4, step: 2, initial: -6 }], datasets: ['samples'] } } };
}

test('expression probe negotiates child capabilities and replays only bound recipes', () => {
  const { brief, proposal } = expressionProbe();
  const result = compile(brief, proposal, { capabilities: ['render.interact', 'compute.expr'] });
  assert.equal(result.kind, 'parameter-probe', JSON.stringify(result.diagnostics));
  assert.deepEqual(mountPolicy(result).required, ['render.interact', 'compute.expr']);
  const reduced = compile(brief, proposal, { capabilities: ['render.interact'] });
  assert.equal(reduced.kind, 'value-table', JSON.stringify(reduced.diagnostics));
  assert.match(reduced.diagnostics[0].path, /\/view\/kind$/);
  const entry = { requires: ['compute.expr'], module: byKind.get('function-plot') };
  const entries = new Map([['function-plot', entry]]);
  const runtime = createMountRuntime({ entries, capabilities: ['compute.expr'] });
  const panel = result.spec.panels[0];
  assert.deepEqual(runtime.recompile(panel.replay).spec, panel.spec);
  const invalid = structuredClone(panel.replay);
  invalid.fields.curves[0].formula = 'not-bound';
  assert.throws(() => runtime.recompile(invalid), /Unbound replay evidence/);
  assert.throws(() => createMountRuntime({ entries }).recompile(panel.replay), /No permitted expression compiler/);
});

test('mount dispatch inherits capabilities, returns cleanup, and gates live compute', async () => {
  const called = [];
  const node = {};
  const entries = new Map([
    ['optional', { requires: [], module: { mount: () => { called.push('optional'); return () => called.push('cleanup'); } } }],
    ['demo', { requires: ['render.interact', 'compute.live'], module: { mount: (root, spec, runtime) => {
      root.reply = runtime.computeLive('learner input', { mode: 'words' });
      return runtime.mountKind('optional', root, spec);
    } } }],
  ]);
  assert.equal(createMountRuntime({ entries }).mountKind('optional', node, {}), undefined);
  assert.equal(createMountRuntime({ entries, capabilities: ['render.interact', 'compute.live'] }).mountKind('demo', node, {}), undefined);
  const runtime = createMountRuntime({ entries, capabilities: ['render.interact', 'compute.live'], computeLive: async (text, context) => {
    called.push(text);
    return [context.kind, context.mode];
  } });
  const destroy = runtime.mountKind('demo', node, {});
  assert.deepEqual(await node.reply, ['demo', 'words']);
  destroy();
  assert.deepEqual(called, ['learner input', 'optional', 'cleanup']);
});

const playwright = process.env.PLAYWRIGHT_MODULE;
test('Chromium runs expression replay on a keyboard slider and routes notebook media and spatial kinds offline',
  { skip: !playwright && 'Set PLAYWRIGHT_MODULE to an existing local Playwright.' }, async t => {
    const { chromium } = await import(pathToFileURL(playwright).href);
    const work = mkdtempSync(join(tmpdir(), 'va-int-registry-'));
    t.after(() => rmSync(work, { recursive: true, force: true }));
    const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    t.after(() => browser.close());
    const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 800 } });
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('request', request => { if (/^https?:/i.test(request.url())) failures.push(request.url()); });

    const { brief, proposal } = expressionProbe();
    const caps = ['render.interact', 'compute.expr'];
    const result = compile(brief, proposal, { capabilities: caps });
    const graph = offlineModuleGraph();
    const runtimeModule = graph.module('runtime.mjs');
    const expressionModule = graph.module('kinds/space/function-plot.mjs');
    const family = catalog.families.find(f => f.id === 'space');
    const sliderPage = join(work, 'slider.html');
    writeFileSync(sliderPage, `<!doctype html><meta charset="utf-8">${render(result)}
      <script type="importmap">${graph.map()}</script>
      <script type="module">
        import { createMountRuntime } from ${runtimeModule};
        import * as plot from ${expressionModule};
        const spec = ${scriptJSON(result.spec)};
        const entries = new Map([
          ['function-plot', { requires: ['compute.expr'], family: ${scriptJSON(family)}, module: { ...plot,
            compile(fields, ctx) { document.body.dataset.sampled = fields.yDomain[0]; return plot.compile(fields, ctx); } } }],
          ['parameter-probe', { requires: ['render.interact'], module: { mount: ${browserMountSource('parameter-probe')} } }],
        ]);
        createMountRuntime({ entries, capabilities: ${scriptJSON(caps)} }).mountKind('parameter-probe', document.querySelector('.va-visual'), spec);
      </script>`);
    await page.goto(pathToFileURL(sliderPage).href);
    const slider = page.getByRole('slider', { name: 'Y-axis lower bound' });
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('body').getAttribute('data-sampled'), '-4');
    assert.match(await page.locator('[data-va-setting]').textContent(), /-4/);

    const live = example('live-input');
    const liveResult = compile(live.brief, live.proposal, { capabilities });
    const livePage = join(work, 'live.html');
    writeFileSync(livePage, `<!doctype html><meta charset="utf-8">${render(liveResult)}
      <script type="importmap">${graph.map()}</script>
      <script type="module">
        import { createMountRuntime } from ${runtimeModule};
        const entries = new Map([['live-input', { requires: ['render.interact', 'compute.live'], module: { mount: ${browserMountSource('live-input')} } }]]);
        window.calls = [];
        window.pending = {};
        const root = document.querySelector('.va-visual');
        const spec = ${scriptJSON(liveResult.spec)};
        const capabilities = ['render.interact', 'compute.live'];
        createMountRuntime({ entries, capabilities }).mountKind('live-input', root, spec);
        window.wasStatic = root.querySelector('[data-va-live-editor]').hidden;
        window.cleanup = createMountRuntime({ entries, capabilities, computeLive(input, context) {
          calls.push([input, context]);
          return new Promise((resolve, reject) => { pending[input] = { resolve, reject }; });
        } }).mountKind('live-input', root, spec);
      </script>`);
    await page.goto(pathToFileURL(livePage).href);
    const input = page.getByRole('textbox', { name: 'Try your own text' });
    await input.waitFor();
    assert.deepEqual(await page.evaluate(() => [wasStatic, calls]), [true, []]);
    await input.fill('first');
    await input.fill('second');
    assert.deepEqual(await page.evaluate(() => calls), ['first', 'second'].map(text => [text, { mode: 'words', kind: 'live-input' }]));
    const strip = page.locator('.va-live-strip');
    await page.evaluate(() => {
      pending.second.resolve([{ code: 'P', name: 'Symbol', display: '<b>trusted reply as literal text</b>' }]);
      pending.first.resolve([{ code: 'W', name: 'Word', display: 'stale reply' }]);
    });
    assert.match(await strip.textContent(), /<b>trusted reply as literal text<\/b>/);
    assert.equal(await strip.locator('b').count(), 0);
    assert.doesNotMatch(await strip.textContent(), /stale/);
    await input.fill('invalid');
    await page.evaluate(() => pending.invalid.resolve([{ code: 'X', name: 'Unknown', display: 'invalid' }]));
    assert.match(await page.getByRole('status').textContent(), /Could not segment/);
    await input.fill('rejected');
    await page.evaluate(() => pending.rejected.reject(new Error('offline test')));
    assert.match(await page.getByRole('status').textContent(), /Could not segment/);
    await input.fill('unmounted');
    await page.evaluate(() => {
      cleanup();
      pending.unmounted.resolve([{ code: 'W', name: 'Word', display: 'late reply' }]);
    });
    assert.equal(await input.isVisible(), false);
    assert.doesNotMatch(await strip.textContent(), /late reply/);

    execFileSync(process.execPath, ['examples/catalog-a2ui/build.mjs', work]);
    await page.goto(pathToFileURL(join(work, 'index.html')).href);
    const data = JSON.parse(await page.locator('#notebook-data').textContent());
    for (const [id, group] of [['source-photo', 'media'], ['sourced-photo', 'media'], ['generated-illustration', 'media'], ['model-3d', 'spatial']]) {
      assert.equal(data[id].batch.messages[0].createSurface.catalogId, catalogIds[group]);
      const kind = page.locator(`[data-slot="${id}"] va-catalog-${id}`);
      if (group === 'media') {
        const image = kind.locator('img');
        await image.waitFor();
        assert.ok(await image.evaluate(async element => { await element.decode(); return element.naturalWidth; }));
      } else {
        const canvas = kind.locator('canvas.sp-canvas');
        await canvas.waitFor();
        assert.ok(await canvas.evaluate(element => element.getContext('webgl') && element.width > 1));
        await canvas.focus();
        await page.keyboard.press('ArrowLeft');
      }
      assert.ok(await kind.locator('.va-alt').textContent());
    }
    assert.deepEqual(failures, []);
  });
