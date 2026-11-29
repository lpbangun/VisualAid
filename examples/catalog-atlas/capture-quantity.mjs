import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.PLAYWRIGHT_MODULE || `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const { chromium } = await import(pathToFileURL(modulePath));
const out = new URL('./screenshots/fix-pass-1/', import.meta.url);
mkdirSync(out, { recursive: true });
// Crop the built gallery before loading it, not after mounting its dozens of
// WebGL/media specimens. The Quantity DOM, runtime and CSS stay unchanged.
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const otherFamilies = html.indexOf('<section class="family" id="process"');
const gallery = html.slice(0, otherFamilies) + html.slice(html.indexOf('</main>', otherFamilies));
const browser = await chromium.launch({ args: ['--disable-gpu'] });
try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1400 }, deviceScaleFactor: 2, offline: true });
    await page.setContent(gallery);
    await page.locator('#atlas[data-ready]').waitFor();
    await page.evaluate(async () => {
      for (const font of ['14px "Inter Tight"','600 19px "Source Serif 4"']) {
        const faces = await document.fonts.load(font);
        if (!faces.some(face => face.status === 'loaded')) throw new Error(`Missing embedded face: ${font}`);
      }
    });
    await page.addStyleTag({ content: '.family-nav {visibility:hidden} .family:not(#quantity){display:none}' });
    for (const frame of await page.locator('#quantity .specimen > .va-frame').all()) {
      const [kind, level] = await frame.evaluate(el => [el.querySelector('.va-visual').dataset.vaKind, el.closest('.specimen').dataset.level]);
      if (process.argv.length > 2 && !process.argv.slice(2).includes(kind)) continue;
      const file = name => new URL(`${kind}-${level}-${width}${name}.png`, out).pathname;
      await page.mouse.move(0, 0);
      await frame.scrollIntoViewIfNeeded();
      await frame.screenshot({ path: file('') });
      {
        const targets = frame.locator('svg[data-va-plot]:visible [data-va-datum], .q-sheet [data-va-part-datum]');
        const count = await targets.count();
        if (!count) continue;
        const target = targets.nth(Math.floor(count * .55));
        await target.scrollIntoViewIfNeeded();
        const b = await target.boundingBox();
        await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
        if (!(await frame.locator('[data-va-focused]').count())) throw new Error(`Missed ${kind}/${level}/${width}`);
        await frame.screenshot({ path: file('-inspect') });
        if (kind==='heatmap' && level==='advanced') {
          await page.mouse.move(0,0);
          await frame.locator('.q-heat-inspect summary').click();
          await frame.screenshot({ path:file('-table') });
        }
      }
      console.log(kind, level, width);
    }
    await page.close();
  }
} finally { await browser.close(); }
