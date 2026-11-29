// Offline visual review for the two built pages. No provider calls.
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { catalog } from '../../src/catalog/index.mjs';

const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? join(homedir(), 'projects/Absolute Learning/node_modules/playwright/index.mjs')));
const output = process.env.VISUALAID_SCREENSHOTS ?? fileURLToPath(new URL('../catalog-atlas/screenshots/image-studies/', import.meta.url));
const ids = catalog.kinds.filter(k=>k.family==='image').map(k=>k.id);
const browser = await chromium.launch();
try {
  for (const width of [1200, 390]) for (const [name, path, selector, count] of [
    ['atlas','../catalog-atlas/index.html', id => `#kind-${id} .va-frame`,2],
    ['notebook','../catalog-a2ui/output/index.html', id => `[data-slot="${id}"] .va-frame`,1],
  ]) {
    const context = await browser.newContext({viewport:{width,height:1100}, deviceScaleFactor:2, reducedMotion:'reduce'});
    await context.route(/https?:\/\//, route => route.abort());
    const page = await context.newPage();
    await page.goto(new URL(path, import.meta.url).href);
    await mkdir(join(output, name), {recursive:true});
    for (const id of ids) for (let i = 0; i < Math.max(count,await page.locator(selector(id)).count()); i++) {
      if (name === 'atlas' && i === 1) await page.locator(selector(id)).nth(i).waitFor();
      const figure = page.locator(selector(id)).nth(i);
      await figure.waitFor({timeout:15_000});
      if (id === 'hotspot-photo') {
        const summary = figure.locator('summary').first();
        await summary.focus(); await page.keyboard.press('Enter');
        await figure.locator('details[data-hotspot-note][open]').first().waitFor();
        await figure.locator('[data-va-detail]').waitFor({timeout:5_000});
      }
      if (id === 'before-after') {
        const slider = figure.getByRole('slider');
        await slider.focus(); await slider.press('ArrowRight');
        if (Number(await slider.inputValue()) <= 50) throw new Error('Image divider did not move by keyboard');
      }
      // Give tall mobile strips one paint viewport. Chromium can otherwise
      // mechanically decode the off-screen final JPEG but omit it in a capture.
      const {height} = await figure.boundingBox();
      await page.setViewportSize({width,height:Math.max(1100,Math.ceil(height)+80)});
      await figure.scrollIntoViewIfNeeded();
      const dimensions = await figure.locator('img:visible').evaluateAll(async imgs => {
        await Promise.all(imgs.map(img=>img.decode()));
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        return imgs.map(img=>[img.offsetWidth,img.naturalWidth]);
      });
      if (!dimensions.length || dimensions.some(([w,n])=>w*2 > n+1)) throw new Error(`${name} ${id} is not 2x sharp: ${dimensions}`);
      const file = join(output,name,`${id}-${i+1}-${width}.png`);
      await figure.screenshot({path:file,animations:'disabled'});
      console.log(file);
    }
    await context.close();
  }
} finally { await browser.close(); }
