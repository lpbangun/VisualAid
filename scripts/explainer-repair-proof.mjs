// Before/after notebook journey in real offline Chromium. Same actions on either build.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)));
const site = resolve(process.env.EXPLAINER_PROOF_SITE ?? '.visualaid-build/host/site/explainers');
const proof = resolve(process.argv[2] ?? '.visualaid-build/proof/repair');
await mkdir(proof, { recursive: true });
const browser = await chromium.launch();
const data = { browser: browser.version(), errors: [] };
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1240, height: 950 } });
  page.on('pageerror', e => data.errors.push(String(e)));
  const root = page.locator('#explainer');
  const open = async name => {
    await page.goto(pathToFileURL(join(site, `${name}.html`)).href);
    await page.getByText('Open optional explainer', { exact: true }).press('Enter');
    await root.locator('.vax').waitFor();
  };
  const shot = name => page.screenshot({ path: join(proof, `${name}.png`), fullPage: true });
  const save = () => page.evaluate(() => {
    const { spec, slotId } = JSON.parse(document.querySelector('#data').textContent);
    return JSON.parse(localStorage.getItem(`visualaid:local-notebook:${slotId}:${spec.key}`));
  });
  const metrics = () => root.locator('dl dd').allTextContents();
  const cutaway = async () => ({ metrics: await metrics(), aria: await root.ariaSnapshot(),
    encoding: await root.locator('.vax-cutaway').evaluate(n => n.querySelector('svg')?.outerHTML ?? n.outerHTML),
    bands: await root.locator('.vax-cutaway svg [data-layer]').evaluateAll(ns => ns.map(n => [n.dataset.layer, n.getAttribute('y'), n.getAttribute('height')])) });
  await open('compost');
  data.compost = { initial: await cutaway() }; await shot('compost-desktop-initial');
  await root.getByRole('slider').first().press('End');
  data.compost.changed = await cutaway(); data.compost.saved = await save(); await shot('compost-desktop-changed');
  await page.setViewportSize({ width: 320, height: 844 }); await shot('compost-320-changed');
  data.compost.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await open('photosynthesis');
  const path = root.getByRole('combobox');
  data.flow = [];
  for (const name of ['all', 'carbon', 'light-path']) {
    await path.selectOption(name);
    if (!await root.locator('.vax-figure details').evaluate(n => n.open)) await root.getByText('Read the paths in words', { exact: true }).press('Enter');
    data.flow.push({ name, text: await root.locator('.vax-flow').innerText(), aria: await root.ariaSnapshot(), saved: await save(),
      cycles: await root.locator('.vax-flow .vax-node:visible strong').getByText('Calvin cycle', { exact: true }).count(),
      geometry: await root.locator('.vax-flow .vax-node:visible').evaluateAll(ns => ns.map(n => {
        const {left, top, right, bottom} = n.getBoundingClientRect(); return { label: n.querySelector('strong').textContent, left, top, right, bottom };
      })), overflow: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) });
    await shot(`photosynthesis-320-${name}`);
  }
  await page.setViewportSize({ width: 1240, height: 950 });
  await path.selectOption('carbon'); await shot('photosynthesis-desktop-carbon');
  await open('print-shop');
  const count = root.getByRole('slider').first();
  data.print = { initial: await metrics(), initialGap: await root.locator('.host-cost-gap').innerText() };
  while (Number(await count.inputValue()) < 6) await count.press('ArrowRight');
  data.print.tie = await root.locator('.host-cost-gap').innerText(); data.print.saved = await save(); await shot('print-discovered-tie');
  await open('mirror'); await root.getByRole('button', { name: 'Skip prediction' }).press('Enter');
  const object = root.getByRole('slider').first(); await object.press('ArrowLeft');
  data.mirror = { approximate: await metrics() }; await shot('mirror-desktop-approximate');
  await page.setViewportSize({ width: 320, height: 844 });
  for (let i = 29; i > 10; i--) await object.press('ArrowLeft');
  data.mirror.pole = await metrics(); data.mirror.saved = await save();
  data.mirror.labels = await root.locator('.vax-plot text').allTextContents(); await shot('mirror-320-pole');

  const { initial, changed } = data.compost;
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const checks = {
    'mixture art changes independently of cover': initial.encoding !== changed.encoding && initial.bands.length === 2 &&
      JSON.stringify(initial.bands[0]) === JSON.stringify(changed.bands[0]) && Number(changed.bands[1][2]) > Number(initial.bands[1][2]),
    'cutaway alternative tracks tallies': /4 scoops/.test(initial.aria) && /20 scoops/.test(changed.aria) && /cover.*(unchanged|stays)/is.test(changed.aria),
    'all flow selections retain one shared cycle and energy input': data.flow.every(f => f.cycles === 1 && /ATP and NADPH supply energy and reducing power/.test(f.aria) && /ATP and NADPH supply energy and reducing power/.test(f.text)),
    'no narrow overlap or overflow': data.compost.overflow === 0 && data.flow.every(f => f.overflow === 0 && !f.geometry.some((a, i) => f.geometry.slice(i+1).some(b => overlaps(a,b)))),
    'starts off tie then discovers it': !data.print.initialGap.includes('tie') && data.print.tie === 'The plans tie at $24.',
    'mirror shows rounding and labels focus': data.mirror.approximate[1] === '≈ 15.2632 cm' && data.mirror.labels.includes('f = 10 cm') && /Undefined/.test(data.mirror.pole[1]),
  };
  data.checks = checks;
  for (const [name, passed] of Object.entries(checks)) console.log(`${passed ? 'PASS' : 'FAIL'} ${name}`);
  assert.deepEqual(data.errors, []);
  assert.ok(Object.values(checks).every(Boolean), 'Notebook expectations regressed');
} finally {
  await writeFile(join(proof, 'readback.json'), JSON.stringify(data, null, 2) + '\n');
  await browser.close();
}
