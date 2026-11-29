import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const { chromium } = await import(pathToFileURL(modulePath).href);
const out = new URL('./screenshots/round3-integration/', import.meta.url);
const atlas = new URL('./index.html', import.meta.url);
const browser = await chromium.launch();
const parts = '[data-va-datum]:visible, [data-va-part-datum]:visible';
const lessons = ['how-a-language-model-reads', 'slopes-and-surfaces', 'reactions-and-rates'];
await mkdir(out, { recursive: true });
try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1800 }, deviceScaleFactor: 2, reducedMotion: 'reduce', offline: true });
    const open = async url => {
      await page.goto(url.href);
      await page.evaluate(async () => {
        await Promise.all([document.fonts.load('14px "Inter Tight"'), document.fonts.load('600 19px "Source Serif 4"')]);
        await document.fonts.ready;
      });
    };
    const shot = (name, figure) => figure.screenshot({ path: new URL(`${name}-${width}.png`, out).pathname, animations: 'disabled' });
    const look = async (name, figure) => {
      await figure.scrollIntoViewIfNeeded();
      const marks = figure.locator(parts), mark = marks.nth(Math.floor(await marks.count() / 3));
      if (await mark.count()) {
        await mark.scrollIntoViewIfNeeded();
        const { x, y, width, height } = await mark.boundingBox();
        await page.mouse.move(x + width / 2, y + height / 2);
      }
      await shot(name, figure);
      await page.mouse.move(1, 1);
    };
    await open(atlas);
    await page.waitForSelector('#atlas[data-ready]');
    await page.addStyleTag({ content: '.family-nav { position: static !important; }' });
    for (const kind of ['dot-strip','box','flow','tree','annotated-photo','token-strip','model-3d','function-plot','sampler']) {
      const level = kind === 'box' ? 'advanced' : 'introductory';
      await look(kind, page.locator(`#kind-${kind} .specimen[data-level="${level}"] > figure`).first());
    }
    for (const slug of lessons) {
      await open(new URL(`../catalog-explainers/${slug}/index.html`, atlas));
      await look(slug, page.locator('.gx-figure[data-stage]').first());
    }
    await open(new URL('../catalog-a2ui/output/index.html', atlas));
    const drawing = page.locator('[data-slot="drawing-time"]');
    await drawing.getByRole('tab').last().click();
    await look('a2ui', drawing.locator('figure.va-frame'));
    await page.close();
  }
} finally { await browser.close(); }
