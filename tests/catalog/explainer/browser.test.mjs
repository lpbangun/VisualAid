import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

const modulePath = process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const examples = new URL('../../../examples/catalog-explainers/', import.meta.url);
const slugs = ['how-a-language-model-reads', 'slopes-and-surfaces', 'reactions-and-rates'];
const url = slug => new URL(`${slug}/index.html`, examples).href;
const skip = existsSync(modulePath) ? false : 'Use the existing offline Playwright installation (PLAYWRIGHT_MODULE).';

test('offline A2UI explainer controls, correspondence, shared state and reflow', { skip }, async t => {
  const { chromium } = await import(pathToFileURL(modulePath));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  t.after(() => browser.close());
  async function pageFor(slug, opts = {}) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2, ...opts });
    const errors = [], network = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', req => { if (/^https?:/.test(req.url())) network.push(req.url()); });
    await page.context().setOffline(true);
    await page.goto(url(slug));
    await page.locator('#gx-app[data-ready]').waitFor();
    assert.equal(await page.locator('va-guided-explainer a2ui-surface va-catalog-flow').count(), 1);
    t.after(async () => { await page.close(); assert.deepEqual(errors, []); assert.deepEqual(network, []); });
    return page;
  }
  const stage = (page, id) => page.locator(`#gx-app [data-stage="${id}"]`);
  const control = (loc, id) => loc.locator(`[data-input="${id}"]`);
  const action = (loc, id) => loc.locator(`[data-action="${id}"]`);
  const press = (loc, id, key = 'Enter') => action(loc, id).press(key);
  const readout = loc => loc.locator('[data-text="status"]').textContent();
  const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const jump = (page, i) => page.locator('.gx-index a').nth(i - 1).press('Enter');
  async function drag(page, loc, dx, dy) {
    const node = loc.locator('[data-drag]'); await node.scrollIntoViewIfNeeded();
    const {x,y,width,height} = await node.boundingBox();
    await page.mouse.move(x+width/2,y+height/2); await page.mouse.down();
    await page.mouse.move(x+width/2+dx,y+height/2+dy,{steps:6}); await page.mouse.up(); await settle(page);
  }

  const a = await pageFor(slugs[0]);
  const nav = a.locator('.gx-index a').nth(1), tip = a.locator('.gx-nav-tip');
  await nav.hover(); assert.equal(await tip.textContent(),'Find the token boundaries');
  await a.mouse.move(0,0); await nav.focus(); assert.equal(await tip.isVisible(),true);
  await nav.press('Escape'); assert.equal(await tip.isVisible(),false);
  const column = a.locator('[data-step=pieces] .gx-figure-column');
  // Witness the animation starting, even if the short animation finishes
  // before Playwright receives the keyboard-command acknowledgement.
  await column.evaluate(el => {
    const animate = el.animate.bind(el);
    el.animate = (...args) => { el.dataset.testAnimated = ''; return animate(...args); };
  });
  await jump(a, 2); await settle(a);
  assert.equal(await column.getAttribute('data-test-animated'),'');
  assert.equal(await a.locator('[aria-current="step"]').textContent(), '02');
  assert.equal(await a.locator(':focus').textContent(), 'Find the token boundaries');
  assert.equal(await a.locator('[data-step=pieces] .gx-figure-column').evaluate(n => getComputedStyle(n).position), 'sticky');
  const tokens = stage(a, 'tokens'), map = stage(a, 'embedding'), attention = stage(a, 'attention');
  const probabilities = stage(a, 'probabilities'), sampling = stage(a, 'sampling');
  const term = a.locator('.gx-copy [data-link=pieces]');
  await term.focus();
  assert.ok(await tokens.locator('li.gx-linked').count() > 0);
  await term.press('Enter');
  await term.press('Escape');
  assert.equal(await term.getAttribute('aria-pressed'), 'false');
  await tokens.getByRole('button', { name: 'Token pieces' }).focus();
  assert.match(await term.getAttribute('class'), /gx-linked/);
  await tokens.locator('li[data-link]').first().hover();
  assert.match(await term.getAttribute('class'), /gx-linked/);
  for (const id of ['example:2', 'example:1', 'example:0']) await press(tokens, id);
  await control(tokens, 'sentence').fill('DOG  under <oak>!'); await settle(a);
  assert.match(await readout(tokens), /8 tokens/);
  assert.equal(await tokens.locator('oak').count(), 0);
  assert.ok(await map.locator('[data-action="pick:oak"]').count());
  await press(map, 'pick:oak'); await settle(a);
  assert.match(await readout(map), /^oak =/);
  assert.equal(await map.locator('.em-marker').count(),36);
  assert.equal(await map.locator('.em-ray').count(),3);
  await control(map,'word').fill('fern'); await map.getByRole('button',{name:'Find',exact:true}).click(); await settle(a);
  assert.match(await readout(map),/^fern =/);
  await control(map,'word').fill('quokka'); await control(map,'word').press('Enter');
  assert.match(await map.locator('[data-text=search]').textContent(),/No match/);
  await press(map,'probe'); await press(map,'probe','ArrowRight'); await settle(a);
  assert.match(await readout(map),/^Free probe/);
  const pointBefore = await readout(map);
  await drag(a,map,75,10); assert.notEqual(await readout(map),pointBefore);
  await press(attention, 'query:0'); await settle(a);
  assert.equal(await attention.locator('.gx-att-arc').count(),1);
  assert.ok(await attention.getByText('Masked', { exact: true }).count() > 0);
  const qCount = await attention.locator('[data-action^="query:"]').count();
  await press(attention, `query:${qCount - 1}`); await settle(a);
  assert.equal(await attention.locator('.gx-att-arc').count(),qCount);
  const arc = await attention.locator('.gx-att-arc').first().getAttribute('stroke-width');
  for (const i of ['1','2','3']) await attention.locator(`[data-action="head:${i}"]`).press('Enter');
  await settle(a);
  assert.notEqual(await attention.locator('.gx-att-arc').first().getAttribute('stroke-width'),arc);
  assert.match(await readout(attention), /layer 2, head 2/);
  await control(probabilities, 'temperature').press('End');
  await control(probabilities, 'topK').press('Home'); await settle(a);
  assert.match(await readout(probabilities), /1 of 6 candidates retained · T = 2/);
  assert.match(await readout(sampling), /1 of 6 candidates retained · T = 2/);
  await press(sampling, 'draw'); await settle(a);
  const draw = await readout(sampling);
  assert.match(draw, /Draw 1:.*chance 100\.0%/);
  await press(sampling, 'draw'); await settle(a);
  assert.match(await readout(sampling), /Draw 2/);
  assert.match(await sampling.locator('.gx-chart-cap').textContent(),/Odds used for draw 2/);
  const replay = stage(a,'replay');
  assert.match(await replay.locator('.gx-chart-cap').textContent(),/Draw 2 of 2/);
  await press(replay,'prev'); await settle(a); assert.match(await replay.locator('.gx-chart-cap').textContent(),/Draw 1 of 2/);
  await press(replay,'next'); await settle(a); assert.match(await replay.locator('.gx-chart-cap').textContent(),/Draw 2 of 2/);
  await press(sampling, 'reset'); await press(sampling, 'draw'); await settle(a);
  assert.equal(await readout(sampling), draw);
  await sampling.locator('summary').press('Enter');
  assert.equal(await sampling.locator('details').getAttribute('open'), '');
  await a.locator('[data-step=continue] sup a').first().press('Enter');
  assert.match(new URL(a.url()).hash, /source-lesson/);

  const b = await pageFor(slugs[1]);
  await jump(b, 2);
  const tangent = stage(b, 'tangent'), secant = stage(b, 'secant'), bowl = stage(b, 'surface'), contour = stage(b, 'contours'), descent = stage(b, 'descent');
  const handle = await tangent.locator('[data-drag]').boundingBox(), plot = await tangent.locator('svg').boundingBox();
  const cy = handle.y + handle.height / 2;
  await b.mouse.move(handle.x + handle.width / 2, cy); await b.mouse.down();
  await b.mouse.move(plot.x + plot.width * .42, cy, { steps: 7 }); await b.mouse.up(); await settle(b);
  assert.match(await readout(tangent), /slope = -/);
  assert.equal(await control(tangent, 'x').inputValue(), await control(secant, 'x').inputValue());
  await control(tangent, 'x').press('End'); await settle(b);
  await control(secant, 'x').press('ArrowLeft');
  await control(secant, 'offset').press('Home'); await settle(b);
  assert.match(await readout(secant), /Tangent slope = 1\.95/);
  await control(bowl, 'x').press('ArrowLeft'); await control(bowl, 'y').press('ArrowRight');
  await press(bowl, 'right'); await settle(b); assert.match(await bowl.locator('svg').textContent(), /View 49°/);
  await press(bowl, 'left'); await press(bowl, 'left'); await settle(b); assert.match(await bowl.locator('svg').textContent(), /View 19°/);
  await press(bowl, 'view'); await settle(b); assert.match(await bowl.locator('svg').textContent(), /View 34°/);
  await control(contour, 'x').press('ArrowRight'); await control(contour, 'y').press('ArrowLeft'); await settle(b);
  assert.equal(await control(contour, 'y').inputValue(), await control(bowl, 'y').inputValue());
  await control(descent, 'rate').press('End');
  for (let i = 0; i < 3; i++) await press(descent, 'step');
  await settle(b); assert.match(await readout(descent), /Step 3/);
  assert.equal(await descent.locator('.waypoint').count(), 3);
  const twin = stage(b,'twin-descent');
  assert.equal(await twin.locator('.waypoint').count(),3);
  assert.equal(await twin.locator('.gx-surface-waypoint').count(),3);
  await press(twin,'right'); await settle(b); assert.match(await twin.locator('svg').first().textContent(),/View 49°/);
  await press(twin,'view');
  await control(twin,'rate').press('ArrowLeft'); await settle(b);
  await press(twin,'step'); await settle(b); assert.match(await readout(descent),/Step 4/);
  await press(twin,'reset'); await settle(b); assert.match(await readout(descent),/Step 0/);
  await press(descent, 'reset');

  const c = await pageFor(slugs[2], { viewport: { width: 390, height: 920 } });
  const moving = stage(c, 'particles'), hits = stage(c, 'collisions'), barrier = stage(c, 'barrier');
  const curve = stage(c, 'rate-curve'), compare = stage(c, 'rate-compare'), trial = stage(c,'trial');
  const beforeSpeeds = await moving.locator('[data-bin]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('height')));
  for (const loc of [moving, hits, trial]) {
    await control(loc, 'temperature').press('End'); await control(loc, 'concentration').press('End');
    await press(loc, 'advance'); await settle(c);
    await press(loc, 'play'); assert.equal(await action(loc, 'play').getAttribute('aria-pressed'), 'true');
    await c.waitForTimeout(100);
    await press(loc, 'play'); assert.equal(await action(loc, 'play').getAttribute('aria-pressed'), 'false');
    await press(loc, 'reset'); await settle(c);
  }
  assert.notDeepEqual(await moving.locator('[data-bin]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('height'))),beforeSpeeds);
  assert.match(await readout(hits), /^0 new contacts/);
  await c.emulateMedia({ reducedMotion: 'reduce' });
  await action(hits, 'play').waitFor({ state: 'hidden' });
  await press(hits, 'advance'); assert.match(await readout(hits), /1\.0 s simulated/);
  const chance = trial.locator('[data-rx-value="3"]'), coldChance = await chance.textContent();
  await drag(c,barrier,0,66);
  assert.ok(Number(await control(barrier,'catalyst').inputValue()) > .5);
  assert.notEqual(await chance.textContent(),coldChance);
  await control(barrier,'catalyst').press('End'); await settle(c);
  assert.match(await readout(barrier), /2\.5 E · 60\.7% success/);
  assert.equal(await chance.textContent(),'60.7%');
  assert.equal(await control(curve,'catalyst').inputValue(),'1');
  await control(curve,'temperature').press('ArrowLeft'); await control(curve,'concentration').press('ArrowLeft');
  for (const loc of [curve,compare]) {
    const before = await loc.locator('.rx-time').textContent();
    await control(loc,'time').press('ArrowRight'); await settle(c);
    assert.notEqual(await loc.locator('.rx-time').textContent(),before);
    await control(loc,'catalyst').press('ArrowLeft'); await settle(c);
  }
  assert.equal(await control(curve,'time').inputValue(),await control(compare,'time').inputValue());
  await control(trial,'catalyst').press('End');
  await control(trial,'temperature').press('End'); await control(trial,'concentration').press('End'); await settle(c);
  await press(trial,'reset');
  for (let i=0;i<5;i++) await press(trial,'advance');
  assert.ok(Number(await trial.locator('[data-rx-value="2"]').textContent())>0);
  await jump(c,7); assert.equal(await c.locator('[data-step=trial] .gx-figure-column').evaluate(el=>el.getAnimations().length),0);
  // Exercise the figure and prose link toggles and every disclosure, not just the
  // model-specific controls. Scrolling is intentionally left to the browser.
  for (const page of [a,b,c]) {
    const links = await page.locator('#gx-app button[data-link]').all();
    for (const link of links) {
      await link.press('Enter'); assert.equal(await link.getAttribute('aria-pressed'),'true');
      await link.press('Escape'); assert.equal(await link.getAttribute('aria-pressed'),'false');
    }
    for (const summary of await page.locator('#gx-app .gx-step summary:visible').all()) {
      if (!await summary.evaluate(el=>el.parentElement.open)) await summary.press('Enter');
      assert.equal(await summary.evaluate(el=>el.parentElement.open),true);
      await summary.press('Enter');
    }
  }
  await c.emulateMedia({ forcedColors: 'active' });
  for (const p of [a, b, c]) {
    await p.setViewportSize({ width: 320, height: 900 }); await settle(p);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.equal(await p.locator('.gx-figure-column').first().evaluate(n => getComputedStyle(n).position), 'static');
  }
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto(url(slugs[1]));
  await staticPage.locator('.gx-alt summary').first().click();
  assert.match(await staticPage.locator('.gx-alt').first().textContent(), /Upward parabola/);
  await staticPage.close();
});
