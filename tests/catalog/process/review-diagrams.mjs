// Offline visual review: node tests/catalog/process/review-diagrams.mjs [kind ...]
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { assets, browserMountSource, catalog, createCatalogHost, kindStyles, registeredKinds, render, scriptJSON } from '../../../src/catalog/index.mjs';
import { escape } from '../../../src/catalog/drawing.mjs';

const args = process.argv.slice(2);
const families = ['process', 'structure', 'language', 'scene'];
const scopes = catalog.kinds.filter(k => families.includes(k.family) && (!args.length || args.includes(k.id)));
const examples = new Map(registeredKinds.map(module => [module.id, module.examples]));
const capabilities = catalog.capabilities.map(c => c.id);
const css = [readFileSync(new URL(assets.tokens), 'utf8'), readFileSync(new URL(assets.frame), 'utf8'), kindStyles()].join('\n');
const browserModule = process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const { chromium } = await import(pathToFileURL(browserModule).href);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const directory = new URL('../../../examples/diagram-craft/screenshots/', import.meta.url);
mkdirSync(directory, { recursive: true });
try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 960 }, deviceScaleFactor: 2 });
    await page.route(/https?:\/\//, route => route.abort());
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    for (const k of scopes) for (const example of examples.get(k.id)) {
      const host = createCatalogHost(example.brief, { capabilities, assets: example.assets, evidence: example.evidence });
      const result = host.compile(example.proposal);
      if (!result.ok || result.kind !== k.id) throw new Error(`${k.id}: ${JSON.stringify(result.diagnostics)}`);
      const mount = browserMountSource(k.id);
      const bootstrap = mount ? `<script>(${mount})(document.querySelector('.va-visual'), ${scriptJSON(result.spec)}, {reducedMotion: false});</script>` : '';
      await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}
        body { margin: 0; background: var(--va-paper-2); color: var(--va-ink); }
        main { max-inline-size: 1010px; margin-inline: auto; padding: 10px; }
        .proof-label { margin: .25rem 0 .6rem; font: 500 12px/1.5 'JetBrains Mono', monospace; color: var(--va-ink-3); }
      </style><main><p class="proof-label">${escape(k.name)} · ${escape(example.level)}</p>${render(result)}</main>${bootstrap}</html>`, { waitUntil: 'load' });
      const height = Math.ceil(await page.locator('main').evaluate(el => el.getBoundingClientRect().height));
      await page.setViewportSize({ width, height });
      if (k.id === 'model-3d' || k.id === 'system-3d') {
        await page.waitForFunction(() => {
          const canvas = document.querySelector('canvas.sp-canvas:not([hidden])');
          if (!canvas) return false;
          const stage = canvas.parentElement;
          return canvas.width === stage.clientWidth * 2 && canvas.height === stage.clientHeight * 2;
        });
      }
      await page.screenshot({ path: new URL(`${k.id}-${example.level}-${width}.png`, directory).pathname, fullPage: true, animations: 'disabled' });
      if (errors.length) throw errors[0];
      console.log(`${k.id} ${example.level} @ ${width}`);
    }
    await page.close();
  }
} finally { await browser.close(); }
