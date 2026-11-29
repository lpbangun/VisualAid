// Offline visual proof using the installed Chromium; no server or downloads.
import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';

const path = process.env.PLAYWRIGHT_MODULE;
if (!path) throw new Error('Set PLAYWRIGHT_MODULE to the installed Playwright index.mjs');
const { chromium } = await import(pathToFileURL(path).href);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--no-sandbox'] });
const output = process.argv[2] ?? fileURLToPath(new URL('./screenshots/', import.meta.url));
await mkdir(output, { recursive: true });
const selected = process.argv.slice(3);
try {
  for (const width of [1200, 390].filter(width => !process.env.VA_CAPTURE_WIDTH || Number(process.env.VA_CAPTURE_WIDTH) === width)) {
    const page = await browser.newPage({ viewport: {width, height: 1500}, deviceScaleFactor: 2, offline: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.locator('#atlas[data-ready]').waitFor();
    const kinds = page.locator('#atlas .kind');
    for (const kind of await kinds.all()) {
      const name = (await kind.getAttribute('id')).slice(5);
      if (selected.length && !selected.includes(name)) continue;
      for (const level of ['introductory', 'advanced']) {
        const frame = kind.locator(`.specimen[data-level="${level}"] > .va-frame`).first();
        if (!await frame.count()) throw new Error(`Missing ${name} ${level}`);
        await frame.scrollIntoViewIfNeeded();
        await frame.screenshot({path: `${output}/${name}-${level}-${width}.png`, animations: 'disabled', style: '.family-nav { visibility: hidden; }'});
      }
    }
    if (errors.length) throw new Error(errors.join('\n'));
    await page.close();
  }
} finally { await browser.close(); }
