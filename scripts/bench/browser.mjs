import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const widths = [1200, 390];
export const fontFloor = 12;
export async function launchBrowser() {
  const module = process.env.PLAYWRIGHT_MODULE ?? join(homedir(), 'projects/Absolute Learning/node_modules/playwright/index.mjs');
  const { chromium } = await import(pathToFileURL(module));
  return chromium.launch({ args: ['--disable-background-networking'],
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}) });
}

// Viewport CSS pixels. The ranges exclude wrapper box padding; SVG text uses
// per-element layout boxes and the current screen transform for font scaling.
export function measure(figure, floor) {
  const viewport = figure.getBoundingClientRect();
  const round = value => Math.round(value * 100) / 100;
  const snap = rect => [rect.left, rect.top, rect.right, rect.bottom];
  const clipped = (rect, bounds, axes = [true, true]) => axes.some((on, i) => on &&
    (rect[i] < bounds[i] - 1 || rect[i + 2] > bounds[i + 2] + 1));
  const visible = el => !el.closest('defs, clipPath, mask, marker, template, [hidden]') &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true }) &&
    !el.closest('.sr-only, .va-sr-only');
  const box = el => snap(el.getBoundingClientRect());
  const labels = [], marks = [], invalidImages = [];
  const add = (el, text, rect, size) => {
    if (rect.right > rect.left && rect.bottom > rect.top) labels.push({ el, text: text.trim().slice(0, 100), rect: snap(rect), size });
  };
  const html = document.createTreeWalker(figure, NodeFilter.SHOW_TEXT);
  for (let node; (node = html.nextNode());) {
    const el = node.parentElement;
    if (!node.textContent.trim() || el.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !visible(el) || el.matches('script, style')) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    for (const rect of range.getClientRects()) add(el, node.textContent, rect, parseFloat(getComputedStyle(el).fontSize));
  }
  for (const el of figure.querySelectorAll('svg text')) {
    if (!visible(el)) continue;
    const matrix = el.getScreenCTM();
    if (matrix && el.textContent.trim()) add(el, el.textContent, el.getBoundingClientRect(),
      parseFloat(getComputedStyle(el).fontSize) * Math.hypot(matrix.c, matrix.d));
  }
  for (const el of figure.querySelectorAll('path, line, rect, circle, ellipse, polygon, polyline, use, img, canvas, .va-bar, .va-zero-value')) {
    if (!visible(el)) continue;
    const rect = box(el);
    if (rect[2] > rect[0] || rect[3] > rect[1]) marks.push({ el, rect, text: el.localName });
    if (el.localName === 'img' && (!el.complete || !el.naturalWidth)) invalidImages.push(el.alt);
  }
  const overlaps = [];
  for (const [i, a] of labels.entries()) for (const b of labels.slice(i + 1)) {
    const x = Math.min(a.rect[2], b.rect[2]) - Math.max(a.rect[0], b.rect[0]);
    const y = Math.min(a.rect[3], b.rect[3]) - Math.max(a.rect[1], b.rect[1]);
    if (x > 1 && y > 1) overlaps.push([a.text, b.text]);
  }
  const clips = [];
  const view = figure.querySelector('.va-visual') ?? figure;
  for (const { el, text, rect } of [...labels, ...marks]) {
    if (clipped(rect, snap(viewport))) { clips.push({ item: text, at: 'figure' }); continue; }
    for (let p = el.parentElement; p && p !== figure; p = p.parentElement) {
      const style = getComputedStyle(p);
      if (clipped(rect, box(p), [style.overflowX, style.overflowY].map(value => ['hidden', 'clip'].includes(value)))) {
        clips.push({ item: text, at: p.localName }); break;
      }
    }
  }
  const textSizes = labels.map(label => label.size).filter(Number.isFinite);
  const minFontPx = textSizes.length ? round(Math.min(...textSizes)) : null;
  const body = [...labels, ...marks].some(({ el }) => view === figure || view.contains(el));
  return { textBoxes: labels.length, minFontPx, belowFontFloor: minFontPx !== null && minFontPx < floor,
    overlaps, clips, invalidImages, empty: !body || viewport.width < 1 || viewport.height < 1 };
}

export async function capture(browser, dir, slotIds, { inspect = false } = {}) {
  const layout = Object.fromEntries(slotIds.map(id => [id, {}]));
  const diagnostics = [];
  if (!slotIds.length) return { layout, diagnostics };
  const screenshots = join(dir, 'screenshots');
  await mkdir(screenshots, { recursive: true });
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2,
      locale: 'en-US', timezoneId: 'UTC', reducedMotion: inspect ? 'no-preference' : 'reduce', serviceWorkers: 'block', offline: true });
    try {
      // Fail closed even if a future renderer tries to request a remote asset.
      await context.route(/^https?:/i, route => route.abort());
      const page = await context.newPage();
      page.on('pageerror', () => { if (!diagnostics.includes(`Mount error at ${width}px.`)) diagnostics.push(`Mount error at ${width}px.`); });
      await page.goto(pathToFileURL(join(dir, 'index.html')).href, { waitUntil: 'load' });
      try { await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 2500 }); }
      catch { diagnostics.push(`Interactive runtime not ready at ${width}px; captured the remaining visible render.`); }
      await page.evaluate(async () => { await document.fonts.ready; await Promise.allSettled([...document.images].map(i => i.decode())); });
      for (const id of slotIds) {
        const figure = page.locator(`[data-slot="${id}"] .va-frame`);
        await figure.scrollIntoViewIfNeeded();
        layout[id][width] = await figure.evaluate(measure, fontFloor);
        if (inspect) {
          const step = figure.locator('[data-va-step]:visible');
          if (await step.count()) await step.click();
          const mark = figure.locator('[data-va-datum]:visible').first();
          if (await mark.count()) {
            await mark.scrollIntoViewIfNeeded();
            const point = await mark.evaluate(el => {
              const route = el.matches('path,line,polyline') ? el : el.querySelector('path,line,polyline');
              if (!route) return null;
              const {x,y} = route.getPointAtLength(route.getTotalLength() * .5).matrixTransform(route.getScreenCTM());
              return {x,y};
            });
            if (point) await page.mouse.move(point.x,point.y);
            else await mark.hover({ force: true });
            if (!await figure.locator('[data-va-focused]:visible').count()) diagnostics.push(`No hover reading for slot ${id} at ${width}px.`);
          }
        }
        await figure.screenshot({ path: join(screenshots, `${id}-${width}.png`), animations: 'disabled' });
      }
    } finally { await context.close(); }
  }
  return { layout, diagnostics };
}
