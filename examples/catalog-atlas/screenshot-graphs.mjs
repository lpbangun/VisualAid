// Offline visual proof using the installed Chromium; no server or downloads.
import { mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';

const path = process.env.PLAYWRIGHT_MODULE;
if (!path) throw new Error('Set PLAYWRIGHT_MODULE to the installed Playwright index.mjs');
const { chromium } = await import(pathToFileURL(path).href);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const output = process.argv[2] ?? fileURLToPath(new URL('./screenshots/', import.meta.url));
await mkdir(output, { recursive: true });
const selected = process.argv.slice(3);
try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: {width, height: 900}, deviceScaleFactor: 2, offline: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('./index.html', import.meta.url).href);
    const kinds = page.locator('#quantity .kind, #space .kind, #probe .kind');
    for (const kind of await kinds.all()) {
      const name = (await kind.getAttribute('id')).slice(5);
      if (selected.length && !selected.includes(name)) continue;
      const frames = await kind.locator('.specimen > .va-frame').all();
      if (frames.length !== 2) throw new Error(`Expected two rendered examples of ${name}; found ${frames.length}.`);
      for (const [i, frame] of frames.entries()) {
        await frame.scrollIntoViewIfNeeded();
        await frame.screenshot({path: `${output}/${name}-${i ? 'advanced' : 'introductory'}-${width}.png`, animations: 'disabled'});
      }
    }
    if (errors.length) throw new Error(errors.join('\n'));
    await page.close();
  }
} finally { await browser.close(); }
