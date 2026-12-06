import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { assets, browserMountSource, compile, kindStyles, registeredKinds, render } from '@visualaid/core/catalog';
import { inlineFrame } from '../../../src/catalog/fonts/inline.mjs';

const path = process.env.PLAYWRIGHT_MODULE || `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const pw = existsSync(path) && await import(pathToFileURL(path));
const css = readFileSync(new URL(assets.tokens), 'utf8') + inlineFrame(new URL(assets.frame)) + kindStyles();
const fixture = (kind, level) => structuredClone(registeredKinds.find(k=>k.id===kind).examples.find(e=>e.level===level));
async function show(page, kind, example) {
  const result = compile(example.brief, example.proposal, {capabilities:['render.interact'], evidence:example.evidence});
  assert.ok(result.ok,JSON.stringify(result.diagnostics));
  await page.setContent(`<style>${css}body{margin:10px}figure{max-width:786px}</style>${render(result)}`);
  await page.evaluate(()=>document.fonts.ready);
  await page.addScriptTag({content:`(${browserMountSource(kind)})(document.querySelector('.va-visual'))`});
}

test('exact tables inspect every cell, with a stable dock and a row cue', {skip:!pw}, async () => {
  const browser = await pw.chromium.launch();
  try {
    for (const width of [390,1200]) {
      const page = await browser.newPage({viewport:{width,height:1000},deviceScaleFactor:2,offline:true});
      for (const level of ['introductory','advanced']) {
        await show(page,'value-table',fixture('value-table',level));
        const host=page.locator('[data-va-inspection]');
        const cells=host.locator('[data-va-part-datum]');
        const original=await host.boundingBox();
        for (const cell of await cells.all()) {
          await cell.hover();
          assert.equal(await cell.getAttribute('data-va-focused'),'');
          const tip=host.locator('.va-inspect-readout[data-va-docked]');
          const dock=await tip.boundingBox(), table=await host.locator('table').boundingBox();
          assert.ok(dock && dock.y>=table.y+table.height);
          const current=await host.boundingBox();
          assert.equal(current.width,original.width);
          assert.equal(current.y,original.y);
          assert.ok(current.height>=original.height, 'A reading may wrap below the exact table');
        }
        await host.focus(); await page.keyboard.press('Home');
        assert.equal(await cells.first().getAttribute('data-va-focused'),'');
        await page.keyboard.press('ArrowRight');
        assert.equal(await cells.nth(1).getAttribute('data-va-focused'),'');
        await page.keyboard.press('Escape');
        assert.equal(await host.locator('[data-va-focused]').count(),0);
      }
      await page.close();
    }
  } finally { await browser.close(); }
});

test('heatmap arrows track columns and rows; coincident scatter samples stay independently pickable with exact readings', {skip:!pw}, async () => {
  const browser=await pw.chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:390,height:850},offline:true});
    await show(page,'heatmap',fixture('heatmap','introductory'));
    await page.locator('[data-va-inspection]').focus();
    await page.keyboard.press('Home');
    const selected=()=>page.locator('[data-va-focused]').evaluate(el=>JSON.parse(el.dataset.vaDatum));
    assert.deepEqual((await selected()).cell,[0,0]);
    await page.keyboard.press('ArrowRight'); assert.deepEqual((await selected()).cell,[1,0]);
    await page.keyboard.press('ArrowDown'); assert.deepEqual((await selected()).cell,[1,1]);
    const scatter=fixture('scatter','advanced');
    scatter.brief.datasets[1].rows[0].y=scatter.brief.datasets[0].rows[0].y;
    await show(page,'scatter',scatter);
    const shared=page.locator('svg[data-va-plot]:visible [data-va-datum*="2 observations"]');
    assert.equal(await shared.count(),2);
    const records=await shared.evaluateAll(list=>list.map(el=>JSON.parse(el.dataset.vaDatum)));
    assert.deepEqual(records[0].rows.slice(0,2),records[1].rows.slice(0,2));
    assert.deepEqual(records.map(r=>[r.x,r.y])[0],records.map(r=>[r.x,r.y])[1]);
    const badge=page.locator('svg[data-va-plot]:visible .q-scatter-count');
    assert.equal(await badge.textContent(),'×2');
    await badge.hover();
    assert.match(await page.locator('.va-inspect-status').textContent(),/2 observations.*Sand, Loam/s);
    await page.locator('[data-va-inspection]').focus();
    await page.keyboard.press('Home');
    const visited=new Set();
    for (let i=0;i<3;i++) {
      const r=await selected();
      if (r.x===records[0].x && r.y===records[0].y) visited.add(r.name);
      await page.keyboard.press('ArrowRight');
    }
    assert.deepEqual([...visited],['Sand','Loam']);
  } finally { await browser.close(); }
});

test('narrow dot strips label repeated signed values and contain multiline series names', {skip:!pw}, async () => {
  const example = fixture('dot-strip', 'introductory');
  const data = example.brief.datasets[0];
  data.rows.forEach((row, index) => { row.y = index % 2 ? 0.05 : -0.05; });
  example.brief.claims.find(claim => claim.id === data.claim).text = 'Signed total for the first rounding method';
  const browser = await pw.chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:390,height:850}, offline:true});
    await show(page, 'dot-strip', example);
    const plot = page.locator('svg[data-va-plot]:visible');
    assert.deepEqual(await plot.locator('.va-axis text').allTextContents(), ['−0.05', '0', '0.05']);
    const fits = await plot.locator('foreignObject').first().evaluate(box => {
      const label = box.querySelector('bdi').getBoundingClientRect();
      const bounds = box.getBoundingClientRect();
      return label.top >= bounds.top - 1 && label.bottom <= bounds.bottom + 1;
    });
    assert.equal(fits, true);
  } finally { await browser.close(); }
});
