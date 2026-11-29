import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {compileApprovedAnnotations, layoutAnnotations, renderAnnotationOverlay, renderAnnotationKey} from '../../../src/catalog/images/index.mjs';
import {box, boundEntity} from './fakes.mjs';

const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:320,height:640}});
  await page.route('**/*', route => route.abort());
  const compiled = compileApprovedAnnotations([
    {type:'hotspot',entity:'dome',geometry:box},
    {type:'hotspot',entity:'roof',geometry:{...box,x:.65}},
  ], boundEntity);
  await page.setContent(`<style>body{margin:0;font:16px system-ui}svg{display:block}</style>` +
    renderAnnotationOverlay(compiled, 320, 180) + renderAnnotationKey(compiled, 'example-key'));
  await page.evaluate(readFileSync(new URL('../../../src/catalog/images/hotspots.mjs', import.meta.url), 'utf8')
    .replace('export function', 'function') + '\nwindow.unmount = mountAnnotationHotspots(document.querySelector("svg"), document.querySelector("ol"));');
  const notes = page.locator('details');
  const open = () => notes.evaluateAll(els => els.map(e => e.open));
  const [cx,cy] = layoutAnnotations(compiled, 320, 180)[0].anchor;
  await page.mouse.click(cx,cy);
  await page.waitForFunction(() => document.querySelector('details').open);
  assert.deepEqual(await open(), [true,false]);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.parentElement.dataset.hotspotNote), '2');
  assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'), true);
  await page.keyboard.press('Space');
  assert.deepEqual(await open(), [false,true]);
  const rect = await notes.nth(1).locator('summary').boundingBox();
  assert.ok(rect.height >= 24 && rect.width >= 24);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.emulateMedia({forcedColors:'active'});
  assert.equal(await page.locator('svg').evaluate(el => getComputedStyle(el).forcedColorAdjust), 'none');
  assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'), true);
  await page.evaluate(() => window.unmount());
  await page.mouse.click(cx,cy);
  assert.deepEqual(await open(), [false,true]);
  console.log('Chromium: region click, native keyboard/focus, exclusive disclosure, 24px target, 320px reflow, forced-colours and cleanup pass.');
} finally { await browser.close(); }
