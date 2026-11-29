import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { assets, browserMountSource, catalog, compile, kindStyles, registeredKinds, render, scriptJSON } from '@visualaid/core/catalog';

import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;

const screenshots = process.env.VA_PROBE_SCREENSHOTS;
const capabilities = catalog.capabilities.map(({ id }) => id);
const root = (page, kind, i = 0) => page.locator(`#probe .va-visual[data-va-kind="${kind}"]`).nth(i);

async function load(page, atlas) {
  await page.goto(atlas.href);
  assert.equal(await page.locator('#probe > .kind').count(), 7, 'Regenerate the atlas before running browser tests.');
}

async function press(locator, key = 'Enter') {
  await locator.focus();
  await locator.press(key);
}

async function reflow(page) {
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#probe .va-frame')]
    .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.querySelector('.va-caption').textContent)), []);
}

test('probe atlas: keyboard, replay, motion changes, reflow, forced colours and script-free content', { skip: !playwright && 'Set PLAYWRIGHT_MODULE to the local Playwright.' }, async t => {
  const atlas = await familyAtlas(t);
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 680, height: 900 }, offline: true });
    const errors = [], remote = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
    await load(page, atlas);
    for (const width of [680, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await reflow(page);
      if (screenshots) {
        mkdirSync(screenshots, { recursive: true });
        const sections = page.locator('#probe > .kind');
        for (let i = 0; i < await sections.count(); i++) {
          const section = sections.nth(i);
          const kind = await section.locator('.va-visual').first().getAttribute('data-va-kind');
          await section.screenshot({ path: join(screenshots, `${kind}-${width}.png`) });
        }
      }
    }

    const slider = root(page, 'parameter-probe').getByRole('slider', { name: 'Ramp angle (°)' });
    await slider.focus();
    assert.equal(await slider.evaluate(el => getComputedStyle(el).outlineWidth), '2px');
    assert.ok(await slider.evaluate(el => el.getBoundingClientRect().height >= 24));
    await slider.press('ArrowRight');
    assert.equal(await root(page, 'parameter-probe').locator('[data-va-setting]').textContent(), 'Ramp angle (°): 15');
    assert.equal(await root(page, 'parameter-probe').locator('.q-value:visible').first().textContent(),'30');
    assert.equal(await slider.getAttribute('aria-valuetext'),'15 °');
    assert.equal(await root(page, 'parameter-probe').locator('.probe-changed:visible').count(),2);
    assert.match(await root(page, 'parameter-probe', 1).locator('[data-va-setting]').textContent(), /North schedule: 0/);
    const second = root(page, 'parameter-probe', 1).getByRole('slider', { name: 'Central schedule' });
    await press(second, 'ArrowRight');
    assert.match(await root(page, 'parameter-probe', 1).locator('[data-va-setting]').textContent(), /Central schedule: 1/);
    assert.match(await root(page, 'parameter-probe', 1).locator('[data-va-current]').textContent(), /Central \/ Revised/);

    const sampler = root(page, 'sampler');
    const draw = sampler.getByRole('button', { name: 'Draw', exact: true });
    const drawCount = async n => { for (let i = 0; i < n; i++) await press(draw, 'Space'); };
    await drawCount(8);
    const trail = sampler.locator('[data-va-trail] li');
    const first = await trail.allTextContents();
    assert.deepEqual(first, ['A', 'A', 'B', 'A', 'A', 'A', 'B', 'A']);
    assert.deepEqual(await sampler.locator('[data-va-tally] dd').allTextContents(),['6 · 75%','2 · 25%','0 · 0%','0 · 0%']);
    await drawCount(2);
    assert.equal(await trail.count(), 8);
    assert.equal(await sampler.locator('[data-va-trail]').getAttribute('start'), '3');
    await press(sampler.getByRole('button', { name: 'Restart seed' }));
    await drawCount(8);
    assert.deepEqual(await trail.allTextContents(), first);

    const prediction = root(page, 'predict-reveal');
    assert.equal(await prediction.getByRole('heading', { name: 'Answer' }).isVisible(), false);
    assert.equal(await prediction.getByRole('button', { name:'Reveal answer' }).isDisabled(),true);
    await press(prediction.getByRole('button', { name:'Flat sheet' }));
    await press(prediction.getByRole('button', { name: 'Reveal answer' }));
    assert.equal(await prediction.getByRole('heading', { name: 'Answer' }).isVisible(), true);
    assert.match(await prediction.locator('[data-va-predict-status]').textContent(), /Your prediction: Flat sheet.*Difference: 190 g/);
    assert.match(await prediction.locator('[data-va-measured]:visible').allTextContents().then(v=>v.join(' ')), /210 g/);
    assert.equal(await prediction.locator('.va-predict-track [data-va-measured]:visible').count(),3);
    await press(prediction.getByRole('button', { name: 'Hide answer' }));
    assert.equal(await prediction.getByRole('heading', { name: 'Answer' }).isVisible(), false);

    const live = root(page, 'live-input');
    const input = live.getByRole('textbox');
    await input.focus();
    await input.press('Control+A');
    await page.keyboard.insertText('Try 9.5 <tag>');
    assert.equal(await live.locator('.va-live-count').textContent(), '7 segments');
    assert.deepEqual(await live.locator('.va-live-strip bdi').allTextContents(), ['Try', '⎵', '9.5', '⎵', '<', 'tag', '>']);
    await press(live.getByRole('button', { name: 'Reset text' }));
    assert.equal(await input.inputValue(), 'Wait, don’t run!');

    const player = root(page, 'playback');
    const position = player.getByRole('slider', { name: 'Position' });
    const status = player.locator('[data-va-player-status]');
    const play = player.getByRole('button', { name: 'Play', exact: true });
    const pause = player.getByRole('button', { name: 'Pause' });
    await press(player.getByRole('button', { name: 'Step' }));
    assert.match(await status.textContent(), /Step 2 of 3/);
    assert.ok(await player.locator('.probe-previous:visible').count() >= 1);
    await press(position, 'Home');
    assert.match(await position.getAttribute('aria-valuetext'), /Step 1/);
    await press(play);
    await page.waitForFunction(() => document.querySelector('[data-va-player-status]').textContent.startsWith('Step 2'));
    await press(pause);
    assert.equal(await pause.getAttribute('aria-disabled'), 'true');
    assert.match(await status.textContent(), /Step 2 of 3/);
    await press(play);
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    await play.waitFor({ state: 'hidden' });
    assert.equal(await player.locator('[data-va-frames] > li:visible').count(), 3);
    assert.equal(await position.evaluate(el => el === document.activeElement), true);
    await press(position, 'End');
    assert.match(await status.textContent(), /Step 3 of 3/);
    assert.equal(await player.locator('[data-va-frames] > li:visible').count(), 3);
    assert.ok(await sampler.locator('.va-sample-chart .q-bar:visible').first().evaluate(e => getComputedStyle(e).stroke !== 'none'));
    await page.locator('#probe .va-alt').evaluateAll(details => details.forEach(d => { d.open = true; }));
    await reflow(page);
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);

    const noJS = await browser.newPage({ javaScriptEnabled: false, offline: true, viewport: { width: 320, height: 800 } });
    await load(noJS, atlas);
    assert.equal(await root(noJS, 'parameter-probe').getByRole('slider').count(), 0);
    assert.equal(await root(noJS, 'parameter-probe').locator('.q-value:visible').first().textContent(),'20');
    assert.equal(await root(noJS, 'sampler').locator('[data-va-trail] li').count(), 8);
    assert.equal(await root(noJS, 'playback').locator('[data-va-frames] > li:visible').count(), 3);
    assert.equal(await root(noJS, 'playback').getByRole('button').count(), 0);
    assert.equal(await root(noJS, 'predict-reveal').getByRole('heading', { name: 'Answer' }).isVisible(), true);
    assert.equal(await root(noJS, 'live-input').locator('.va-live-strip li').count(), 7);
  } finally { await browser.close(); }
});

test('probe mounts clean up and delegate leaf mounting when a trusted host supplies a dispatcher', { skip: !playwright && 'Set PLAYWRIGHT_MODULE to the local Playwright.' }, async () => {
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    const modules = new Map(registeredKinds.map(module => [module.id, module]));
    const { brief, proposal } = structuredClone(modules.get('parameter-probe').examples[0]);
    proposal.fields.view.kind = 'view-toggle';
    const result = compile(brief, proposal, { capabilities });
    assert.equal(result.ok, true);
    const css = Object.values(assets).map(url => readFileSync(new URL(url), 'utf8')).join('\n') + kindStyles();
    await page.setContent(`<style>${css}</style>${render(result)}`);
    const visual = page.locator('.va-visual');
    const before = await visual.innerHTML();
    await page.addScriptTag({ content: `window.dispose = ${browserMountSource(result.kind)}(document.querySelector('.va-visual'), ${scriptJSON(result.spec)}, {
      mountKind(kind, root, spec) { if (kind === 'view-toggle') return ${browserMountSource('view-toggle')}(root, spec); }
    });` });
    await press(visual.getByRole('button', { name: 'Dots' }));
    assert.equal(await visual.getByRole('button', { name: 'Dots' }).getAttribute('aria-pressed'), 'true');
    await press(visual.getByRole('slider'), 'ArrowRight');
    assert.equal(await visual.getByRole('button', { name: 'Dots' }).getAttribute('aria-pressed'), 'false');
    await page.evaluate(() => window.dispose());
    assert.equal(await visual.innerHTML(), before);
  } finally { await browser.close(); }
});
