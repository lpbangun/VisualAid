import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.PLAYWRIGHT_MODULE || `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const { chromium } = await import(pathToFileURL(modulePath));
const out = new URL('./screenshots/round3-quantity/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1400 }, deviceScaleFactor: 2, offline: true });
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.locator('#atlas[data-ready]').waitFor();
    await page.addStyleTag({ content: '.family-nav {visibility:hidden} .family:not(#quantity){display:none}' });
    for (const frame of await page.locator('#quantity .specimen > .va-frame').all()) {
      const [kind, level] = await frame.evaluate(el => [el.querySelector('.va-visual').dataset.vaKind, el.closest('.specimen').dataset.level]);
      if (process.argv.length > 2 && !process.argv.slice(2).includes(kind)) continue;
      const file = name => new URL(`${kind}-${level}-${width}${name}.png`, out).pathname;
      await page.mouse.move(0, 0);
      await frame.scrollIntoViewIfNeeded();
      await frame.screenshot({ path: file('') });
      if (width === 390) {
        const chart = frame.locator('svg[data-va-plot]:visible');
        if (!(await chart.count())) continue;
        const points = await chart.evaluate(svg => [...svg.querySelectorAll('[data-va-datum]')].map(el => {
          const r = el.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }));
        for (const [i, p] of points.entries()) {
          await page.mouse.move(...p);
          if (i === 0 || i === Math.floor(points.length * .68)) await frame.screenshot({ path: file(i === 0 ? '-inspect-a' : '-inspect-b') });
        }
      }
      console.log(kind, level, width);
    }
    await page.close();
  }
} finally { await browser.close(); }
