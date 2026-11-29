// Node + a preinstalled Playwright/Chromium. No installs, server, snapshots or AX export.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile, mkdir, chmod } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isAbsolute } from 'node:path';

const require = createRequire(import.meta.url);
const hostToolDir = '/home/logani/projects/Absolute Learning/node_modules/';
function load(name, override) {
    if (override) return require(override);
  let path;
  try { path = require.resolve(name); } catch { path = hostToolDir + name; }
  return require(path);
}
const { chromium } = load('playwright', process.env.ATLAS_PLAYWRIGHT);
const { source: axe } = load('axe-core', process.env.ATLAS_AXE);
const artifact = new URL('./notebook-atlas.html', import.meta.url);
const packet = new URL('./.card/human-only/', import.meta.url);
const writePacket = process.argv.includes('--human-packet');
const hash = createHash('sha256').update(await readFile(artifact)).digest('hex');
const launchArgs = ['--disable-background-networking', '--no-pings', '--host-resolver-rules=MAP * ~NOTFOUND'];
const executablePath = process.env.ATLAS_CHROMIUM;
if (executablePath && !isAbsolute(executablePath)) throw new Error('ATLAS_CHROMIUM must be absolute.');
const browser = await chromium.launch({ executablePath, args: launchArgs });
const specs = ['minutes','ramp','readings','fraction','roller','courtyard','spool','badge','turn','phrase','rhythm','archive'];
let checks = 0;
let checkpoint = 'setup';
let errors = 0, foreignRequests = 0, axePages = 0, layouts = 0;
const axeRules = new Set();
function ok(value, label) {
  checkpoint = label;
  if (!value) throw new Error('assertion');
  checks++;
}
function requestGuard(context) {
  return context.route('**/*', route => {
    if (route.request().url() === artifact.href) return route.continue();
    return route.abort();
  });
}
async function session(width, height, hasTouch = false, extra = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch,
    isMobile: hasTouch && width < 500, offline: true, serviceWorkers: 'block', ...extra });
  await requestGuard(context);
  context.on('request', request => { if (request.url().split('#')[0] !== artifact.href) foreignRequests++; });
  const page = await context.newPage();
  page.on('pageerror', () => { errors++; });
  page.on('console', message => { if (message.type() === 'error') errors++; });
  page.setDefaultTimeout(4000);
  return [context, page];
}
async function open(page, route = '') {
  checkpoint = `open ${route || 'default'}`;
  await page.goto(artifact.href + (route ? `#${route}` : ''), { waitUntil: 'load' });
}
async function packetShot(page, name) {
  if (!writePacket) return;
  const file = fileURLToPath(new URL(`${name}.png`, packet));
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' }); // saved for humans only
  await chmod(file, 0o600);
}
const active = id => `#${id}:not([hidden])`;
async function current(page, id) { await page.locator(active(id)).waitFor({ state: 'visible' }); }
async function checkLayout(page, width, id) {
  checkpoint = `reflow ${width}px ${id}`;
  const result = await page.evaluate(() => {
    const root = document.documentElement;
    const panel = document.querySelector('.sheet > :is(article,#index):not([hidden])');
    const inside = el => {
      const r = el.getBoundingClientRect();
      return r.left >= -0.75 && r.right <= root.clientWidth + 0.75 && r.width > 0;
    };
    const marks = [...panel.querySelectorAll('svg.plate:not([hidden])')];
    const labels = marks.flatMap(svg => {
      const { x, y, width, height } = svg.viewBox.baseVal;
      const boxes = [...svg.querySelectorAll('text')].map(el => el.getBBox());
      const outside = boxes.some(b => b.x < x - 1 || b.y < y - 1 || b.x+b.width > x+width+1 || b.y+b.height > y+height+1);
      const overlap = boxes.some((a,i) => boxes.slice(i+1).some(b =>
        Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x) > 2 &&
        Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y) > 2));
      return [!outside && !overlap];
    });
    return { overflow: root.scrollWidth > root.clientWidth + 1,
      fits: [...panel.querySelectorAll('.canvas,.tile,button:not([hidden]),.index-list a')].every(inside),
      labels: labels.every(Boolean) };
  });
  ok(!result.overflow && result.fits, `${width}px ${id} viewport bounds`);
  ok(result.labels, `${width}px ${id} SVG labels fit without overlap`);
  layouts++;
}
async function scan(page, width, id) {
  checkpoint = `${width}px ${id} accessibility scan`;
  const ids = await page.evaluate(async ax => {
    if (!window.axe) (0, eval)(ax);
    const result = await window.axe.run({ runOnly: { type: 'tag',
      values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } });
    return result.violations.map(({id}) => id); // no element IDs, node evidence, or AX snapshot
  }, axe);
  ids.forEach(id => axeRules.add(id));
  axePages++;
  ok(ids.length === 0, `${width}px ${id} axe rules`);
}
async function checkPlacement(page, width, placement) {
  checkpoint = `${width}px route ${placement}`;
  await page.waitForFunction(p => document.querySelector('#minutes').dataset.placement === p, placement);
  const placed = await page.evaluate(p => {
    const article = document.getElementById('minutes');
    const passage = article.querySelector('.passage p');
    const chart = article.querySelector('.fig');
    const worked = article.querySelector('.worked');
    const [a,b,c] = [passage,chart,worked].map(el => el.getBoundingClientRect());
    const side = matchMedia('(min-width:1024px)').matches && p === 'margin';
    const staged = article.querySelector('.stage-steps').getClientRects().length > 0;
    return (side ? b.left > a.right && Math.abs(b.top - a.top) < 2 : b.top > a.bottom)
      && c.top > b.bottom && staged === (p === 'worked')
      && article.querySelectorAll('.placement [aria-current]').length === 1
      && passage.textContent === 'Mira has 20 minutes to draw before lunch. Sol has 25 minutes. How much longer can Sol draw?'
      && Array.from(chart.querySelectorAll('.bar')).map(bar => bar.textContent).join('/') === '20 min/25 min';
  }, placement);
  ok(placed, `${width}px ${placement} same passage/marks, actual layout and worked example below`);
  await checkLayout(page, width, placement);
}
async function readBar(page, value) {
  checkpoint = `bar reads ${value || 'idle'}`;
  await page.waitForFunction(expected => document.getElementById('bar-reading').textContent === expected,
    value || 'Inspect either bar to read its time.');
  ok(await page.locator('.bar[data-reading]').count() === (value ? 1 : 0), 'one inspected bar or idle');
}
async function scene(page, step) {
  checkpoint = `scene step ${step}`;
  await page.locator(`#spool [data-frame="${step}"]:not([hidden])`).waitFor();
  ok(await page.evaluate(s => {
    const words = ['under the bench', 'beside the planter', 'on the step'];
    const coordinates = [['80','132'],['264','129'],['351','84']];
    const panel = document.getElementById('spool');
    const panels = [...panel.querySelectorAll('[data-frame]')];
    const choices = [...panel.querySelectorAll('button[data-step]')];
    const terms = [...panel.querySelectorAll('[data-phrase]')];
    return panels.every((f,i) => {
      const spool = f.querySelector('use[href="#blue-spool"]');
      return !!f.querySelector('use[href="#garden"]') && !!spool
        && spool.getAttribute('x') === coordinates[i][0] && spool.getAttribute('y') === coordinates[i][1]
        && f.hasAttribute('hidden') === (i + 1 !== s);
    }) && choices.every((c,i) => (c.getAttribute('aria-pressed') === 'true') === (i+1===s)
      && c.querySelector('.selected').hidden === (i+1!==s))
      && terms.every((t,i) => t.textContent === words[i] && t.hasAttribute('data-active') === (i+1===s));
  }, step), `scene ${step}: fixed object, chosen frame, actual matching words, and selected label`);
}

try {
  if (writePacket) {
    await mkdir(packet, { recursive: true, mode: 0o700 });
    await chmod(packet, 0o700);
  }
  for (const [width,height] of [[1440,1080], [390,844], [320,780]]) {
    const [context,page] = await session(width,height);
    try {
      await open(page);
      await current(page,'minutes');
      ok(await page.locator('article:not([hidden])').count() === 1, `${width}px opens on one notebook passage`);
      await checkPlacement(page,width,'inline');
      ok(await page.evaluate(() => {
        const plot = document.querySelector('.plot');
        const [a,b] = [...plot.querySelectorAll('button')].map(node => node.getBoundingClientRect());
        const table = document.querySelector('#minutes table');
        return Math.abs(a.bottom-b.bottom) < 0.1 && Math.abs(b.height/a.height - 1.25) < 0.001
          && Math.abs(a.height/plot.clientHeight - 2/3) < 0.001
          && !!document.querySelector('.ticks [style="--tick:100%"]')
          && [...table.querySelectorAll('tbody td')].map(cell => cell.textContent).join('/') === '20/25';
      }), `${width}px zero, proportional bars and matching table`);
      const mira = page.locator('button.bar[data-min="20"]');
      const sol = page.locator('button.bar[data-min="25"]');
      await mira.hover(); await readBar(page,'Mira · 20 minutes');
      await sol.hover(); await readBar(page,'Sol · 25 minutes');
      await page.mouse.move(0,0); await readBar(page);
      await page.locator('a[href="#minutes-worked"]').focus();
      await page.keyboard.press('Tab');
      ok(await mira.evaluate(el => el === document.activeElement && el.matches(':focus-visible')), 'Mira actual keyboard focus');
      await readBar(page,'Mira · 20 minutes');
      await page.keyboard.press('Tab');
      ok(await sol.evaluate(el => el === document.activeElement && el.matches(':focus-visible')), 'Sol actual keyboard focus');
      await readBar(page,'Sol · 25 minutes');
      await page.keyboard.press('Space');
      await page.keyboard.press('Tab');
      await readBar(page,'Sol · 25 minutes');
      ok(await sol.getAttribute('aria-pressed') === 'true', 'keyboard pins the exact bar reading');
      if (width === 1440 || width === 390) await packetShot(page,`01-inline-${width}`);
      if (width !== 320) await scan(page,width,'minutes');

      await page.locator('a[href="#minutes-margin"]').click();
      await checkPlacement(page,width,'margin');
      ok(new URL(page.url()).hash === '#minutes-margin', 'margin fragment');
      if (width === 1440) await packetShot(page,'02-margin-1440');
      await page.locator('a[href="#minutes-worked"]').click();
      await checkPlacement(page,width,'worked');
      await page.reload(); await checkPlacement(page,width,'worked');
      if (width === 390) await packetShot(page,'03-worked-390');
      await page.goBack(); await checkPlacement(page,width,'margin');

      await page.locator('.index-link').click(); await current(page,'index');
      await checkLayout(page,width,'index');
      ok(await page.locator('#index .tile').count() === specs.length, '12 visual entries');
      if (width !== 320) {
        await packetShot(page,`00-index-${width}`);
        await scan(page,width,'index');
      }
      for (const id of specs) {
        await page.locator(`#index a[href="#${id}"]`).click();
        await current(page,id);
        ok(new URL(page.url()).hash === `#${id}` && await page.locator(`#${id}-title`).evaluate(el => el === document.activeElement), `index link and heading focus: ${id}`);
        await checkLayout(page,width,id);
        const summary = page.locator(`#${id} summary`);
        await summary.click();
        ok(await summary.evaluate(el => el.parentElement.open), `text alternative expands: ${id}`);
        if (width === 1440 && id !== 'minutes') await scan(page,width,id);
        await summary.click();
        if (width === 1440 && id !== 'minutes' && id !== 'spool') await packetShot(page,`plate-${id}-1440`);
        if (id === 'spool') {
          await scene(page,1);
          await page.locator('button[data-step="2"]').click(); await scene(page,2);
          ok(await page.locator('#scene-status').evaluate(el => el.textContent === 'Step 2: beside the planter.'), 'scene announcement matches passage');
          await page.locator('button[data-step="1"]').focus();
          await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await scene(page,2);
          await page.keyboard.press('Tab'); await page.keyboard.press('Space'); await scene(page,3);
          ok(new URL(page.url()).hash === '#spool-3', 'scene exposes fragment');
          await page.reload(); await scene(page,3);
          if (width !== 320) await packetShot(page,`07-scene-step3-${width}`);
          await page.goBack(); await current(page,'index');
          ok(new URL(page.url()).hash === '#index', 'step change does not add a Back entry');
        } else {
          await page.locator('.index-link').click(); await current(page,'index');
        }
      }
      await open(page,'roller'); await current(page,'roller');
      await page.locator('#leaf-links a[href="#courtyard"]').click(); await current(page,'courtyard');
      await page.locator('#leaf-links a[href="#roller"]').click(); await current(page,'roller');
      ok(new URL(page.url()).hash === '#roller', 'direct deep link and next/previous links');
      ok(await page.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0), 'no saved learner/browser storage');
      console.log(`PASS ${width}px: all 12 index routes + descriptions, all 3 placements, focus/hover/keyboard, Back/reload and reflow`);
    } finally { await context.close(); }
  }
  for (const [width,height] of [[390,844],[1440,1080]]) {
    const [context,page] = await session(width,height,true);
    try {
      await open(page);
      await page.locator('.bar[data-min="20"]').tap(); await readBar(page,'Mira · 20 minutes');
      ok(await page.locator('.bar[data-min="20"]').getAttribute('aria-pressed') === 'true', 'tap pins 20 minutes');
      await page.locator('.bar[data-min="25"]').tap(); await readBar(page,'Sol · 25 minutes');
      ok(await page.locator('.bar[data-min="25"]').getAttribute('aria-pressed') === 'true', 'tap pins 25 minutes');
      await open(page,'spool-2'); await scene(page,2);
      await page.locator('button[data-step="3"]').tap(); await scene(page,3);
      await page.locator('button[data-step="1"]').tap(); await scene(page,1);
      if (width === 390) await packetShot(page,'07-scene-step1-390');
      console.log(`PASS ${width}px touch: both exact bar values and 2 → 3 → 1 scene selection`);
    } finally { await context.close(); }
  }
  ok(errors === 0, 'zero page/console errors');
  ok(foreignRequests === 0, 'zero non-artifact page requests');
  console.log(`PASS: ${checks} checks; ${layouts} layouts; ${axePages} axe scans, 0 violations; ${errors} page/console errors; ${foreignRequests} non-artifact requests`);
  console.log('Read-back: Mira · 20 minutes; Sol · 25 minutes; worked and scene fragments survive reload; browser storage 0.');
  console.log(`Chromium ${browser.version()} · SHA-256 notebook-atlas.html ${hash}`);
  if (writePacket) console.log('Screenshots saved only to .card/human-only/ (not inspected or embedded).');
} catch {
  console.error(`FAIL at ${checkpoint}; checks ${checks}; page/console errors ${errors}; non-artifact requests ${foreignRequests}${axeRules.size ? `; axe: ${[...axeRules].join(', ')}` : ''}`);
  process.exitCode = 1;
} finally { await browser.close(); }
