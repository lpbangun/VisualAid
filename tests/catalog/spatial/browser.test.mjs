import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { browserMountSource, compile, registeredKinds, scriptJSON } from '../../../src/catalog/index.mjs';

import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const ids = ['model-3d','system-3d','surface-3d','scatter-3d'];
const selector = ids.map(id => `[data-va-kind="${id}"]`).join(',');
const config = { args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] };

// Prove both non-background pixels and that the pixels change, rather than
// relying on existence of a canvas node or a camera variable.
async function pixels(canvas) {
  return canvas.evaluate(async c => {
    // Give ResizeObserver and the queued projection draw a chance to commit
    // before reading the backing buffer after a viewport or control change.
    const win=c.ownerDocument.defaultView;
    await new Promise(resolve=>win.requestAnimationFrame(()=>win.requestAnimationFrame(resolve)));
    const gl = c.getContext('webgl');
    const w = c.width, h = c.height, bytes = new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    let hash = 0, different = 0;
    for (let i=0; i<bytes.length; i+=4) {
      const [r,g,b] = [bytes[i],bytes[i+1],bytes[i+2]];
      if (r !== bytes[0] || g !== bytes[1] || b !== bytes[2]) different++;
      hash = (Math.imul(hash,31) + r*65536 + g*256 + b) >>> 0;
    }
    return {hash,different,error:gl.getError()};
  });
}

async function setColumn(page,width) {
  await page.setViewportSize({width,height:900});
  // The atlas itself adds padding and a border around a specimen. Here it is
  // the notebook column (the frame), not the browser viewport, that is sized.
  await page.addStyleTag({content:`#atlas,.family,.specimen {max-width:none; padding-inline:0; border-inline:0; margin-inline:0;} .va-frame:has(> :is(${selector})) {width:${width}px; margin:0;}`});
}

async function inspect(page, label, takeShots) {
  for (const width of [680,320]) {
    await setColumn(page,width);
    const frames = page.locator(selector);
    assert.equal(await frames.count(),8);
    for (const id of ids) for (const [i,level] of ['introductory','advanced'].entries()) {
      const frame = page.locator(`figure:has(> [data-va-kind="${id}"])`).nth(i);
      assert.equal(await frame.evaluate(el => el.getBoundingClientRect().width),width);
      const stage = await frame.locator('.sp-stage').boundingBox();
      const numbered = id==='scatter-3d' && level==='advanced' && width===320 && label==='mounted';
      const ratio = ['model-3d','system-3d'].includes(id) ? (width === 320 ? 1/1.05 : 1.85) : numbered ? 1 : 1.4;
      assert.ok(Math.abs(stage.width/stage.height-ratio) < .02,`${id} lost the figure aspect ratio`);
      if (numbered) {
        const key = frame.locator('[data-sp-numbered] .sp-key-reading:visible');
        assert.equal(await key.count(),16,'A dense square phone plot has a reading for every numbered point');
      }
      assert.equal(await frame.locator('.sp-static').isVisible(),label === 'static');
      if (takeShots && process.env.SPATIAL_SCREENSHOTS) await frame.screenshot({path:join(process.env.SPATIAL_SCREENSHOTS,`${id}-${level}-${width}-${label}.png`)});
      await frame.locator('.va-alt').evaluate(el => el.open = true);
      assert.ok(await frame.evaluate(e => e.scrollWidth-e.clientWidth <= 1),`${label}/${id}/${level} overflows at ${width}`);
      await frame.locator('.va-alt').evaluate(el => el.open = false);
    }
  }
}

test('Chromium draws every spatial kind, supports navigation, and keeps a static figure offline', { skip: !playwright && 'Set PLAYWRIGHT_MODULE to local Playwright.', timeout: 120000 }, async t => {
  const atlas = await familyAtlas(t);
  if (process.env.SPATIAL_SCREENSHOTS) mkdirSync(process.env.SPATIAL_SCREENSHOTS,{recursive:true});
  const {chromium} = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch(config);
  try {
    const page = await browser.newPage({offline:true,hasTouch:true,reducedMotion:'reduce'});
    const errors = [], remote = [];
    page.on('pageerror',e => errors.push(e.message));
    page.on('request',r => { if (/^https?:/.test(r.url())) remote.push(r.url()); });
    await page.goto(atlas.href);
    assert.equal(await page.locator('.sp-canvas:visible').count(),8);
    await inspect(page,'mounted',true);
    for (const id of ids) {
      const figure = page.locator(`[data-va-kind="${id}"]`).first();
      const canvas = figure.locator('canvas');
      await canvas.scrollIntoViewIfNeeded();
      const start = await pixels(canvas);
      assert.equal(start.error,0);
      assert.ok(start.different > 75,`${id} has only ${start.different} painted pixels`);
      const inspector = figure.locator('[data-va-inspection]');
      await inspector.focus();
      assert.equal(await inspector.evaluate(e => getComputedStyle(e).outlineWidth),'3px');
      await page.keyboard.press('Home');
      assert.equal(await inspector.locator('[data-va-focused]').count(),1);
      if (id === 'model-3d' || id === 'system-3d') {
        const selected=inspector.locator('[data-va-focused]');
        const ring=inspector.locator('.va-inspect-ring');
        assert.match(await ring.getAttribute('d'),/^M.+Q.+Z$/);
        assert.equal(await ring.getAttribute('d'),await selected.getAttribute('data-va-silhouette'));
      }
      await page.keyboard.press('Escape');
      await page.keyboard.press('Shift+ArrowRight');
      assert.notEqual((await pixels(canvas)).hash,start.hash,`${id} did not orbit by keyboard`);
      await page.keyboard.press('Equal');
      const zoom = await pixels(canvas);
      assert.notEqual(zoom.hash,start.hash);
      const reset = figure.getByRole('button',{name:'Reset view'});
      await reset.press('Enter');
      assert.deepEqual(await pixels(canvas),start);
    }

    const model = page.locator('[data-va-kind="model-3d"]').first();
    const picker = model.locator('[data-va3-parts]');
    const summary = picker.locator('summary');
    const part = picker.getByRole('button',{name:/Shaft/});
    const modelCanvas = model.locator('canvas');
    const whole = await pixels(modelCanvas);
    const height=locator=>locator.evaluate(el=>el.getBoundingClientRect().height);
    const modelHeight=await height(model.locator('xpath=..'));
    await summary.press('Enter');
    const opened=await picker.locator('[role=group]').boundingBox();
    const view=await modelCanvas.boundingBox();
    assert.ok(opened.y>=view.y+view.height,'The picker must not overlay the model');
    assert.ok(await height(model.locator('xpath=..'))>=modelHeight+opened.height,'The picker uses its own space');
    await part.press('Space');
    assert.match(await model.locator('[data-sp-detail]').textContent(),/round shaft/);
    assert.notEqual((await pixels(modelCanvas)).hash,whole.hash);
    await summary.press('Enter');
    await picker.getByRole('button',{name:'All parts',exact:true}).press('Space');
    assert.equal(await height(model.locator('xpath=..')),modelHeight,'The closed picker must not reserve space');
    assert.deepEqual(await pixels(modelCanvas),whole);

    const system = page.locator('[data-va-kind="system-3d"]').first();
    const systemCanvas = system.locator('canvas');
    const start = await pixels(systemCanvas);
    const tripped = system.getByRole('button',{name:'Lighting tripped'});
    await tripped.press('Enter');
    assert.equal(await tripped.getAttribute('aria-pressed'),'true');
    assert.match(await system.locator('[data-sp-state-note]').textContent(),/sockets still have a live path/);
    assert.notEqual((await pixels(systemCanvas)).hash,start.hash);

    await modelCanvas.scrollIntoViewIfNeeded();
    const r = await modelCanvas.boundingBox(), x = r.x+r.width/2, y = r.y+r.height/2;
    await page.mouse.move(x,y); await page.mouse.down(); await page.mouse.move(x+35,y+20,{steps:3}); await page.mouse.up();
    const dragged = await pixels(modelCanvas);
    assert.notEqual(dragged.hash,whole.hash);
    await page.mouse.wheel(0,-120);
    await modelCanvas.evaluate(c => new Promise(resolve => c.ownerDocument.defaultView.requestAnimationFrame(() => c.ownerDocument.defaultView.requestAnimationFrame(resolve))));
    assert.notEqual((await pixels(modelCanvas)).hash,dragged.hash);
    const beforePinch = await pixels(modelCanvas);
    const session = await page.context().newCDPSession(page);
    const touch = (dx) => [{x:x-dx,y,id:1},{x:x+dx,y,id:2}];
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touch(14)});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touch(34)});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.notEqual((await pixels(modelCanvas)).hash,beforePinch.hash);

    await page.emulateMedia({forcedColors:'active'});
    // matchMedia fires asynchronously; wait for each mounted scene to switch.
    for (const svg of await page.locator('.sp-static').all()) await svg.waitFor({ state: 'visible' });
    assert.equal(await page.locator('.sp-static:visible').count(),8);
    assert.equal(await page.locator('.sp-canvas:visible').count(),0);
    assert.ok(await page.locator('.sp-glyph').first().evaluate(e => getComputedStyle(e).fill === getComputedStyle(e).color));
    assert.deepEqual(errors,[]);
    assert.deepEqual(remote,[]);

    // Check cleanup through a real serialized mount on an already-rendered root.
    const module = registeredKinds.find(k => k.id === 'model-3d');
    const {brief,proposal} = module.examples[0];
    const {spec} = compile(brief,proposal,{capabilities:['render.webgl','render.interact']});
    await page.emulateMedia({forcedColors:'none'});
    await model.locator('.sp-canvas').waitFor({ state: 'visible' });
    await model.locator('.sp-canvas').evaluate(el => el.getContext('webgl').getExtension('WEBGL_lose_context').loseContext());
    await model.locator('.sp-static').waitFor({state:'visible'});
    const surface=page.locator('figure:has(> [data-va-kind="surface-3d"])').first();
    const surfaceHeight=await height(surface);
    await surface.locator('.sp-canvas').evaluate(el => el.getContext('webgl').getExtension('WEBGL_lose_context').loseContext());
    await surface.locator('.sp-static').waitFor({state:'visible'});
    assert.equal(await height(surface),surfaceHeight,'losing the WebGL context changed surface frame height');
    const teardownPage = await browser.newPage({offline:true,javaScriptEnabled:true});
    const staticPage = await browser.newPage({offline:true,javaScriptEnabled:false});
    await staticPage.goto(atlas.href);
    const staticModel = staticPage.locator('figure:has(> [data-va-kind="model-3d"])').first();
    assert.equal(await staticModel.locator('.sp-static').isVisible(),true);
    await teardownPage.setContent(await staticModel.evaluate(el => el.outerHTML));
    const source = browserMountSource(module.id);
    await teardownPage.evaluate(({source,spec}) => {
      const root = document.querySelector('.va-visual');
      const unmount = (0,eval)(source)(root,spec);
      if (!root.querySelector('canvas')) throw new Error('Mount did not attach');
      unmount();
    },{source,spec:JSON.parse(scriptJSON(spec))});
    assert.equal(await teardownPage.locator('canvas').count(),0);
    assert.equal(await teardownPage.locator('.sp-static').isVisible(),true);
  } finally { await browser.close(); }

  const disabled = await chromium.launch({args:['--disable-webgl']});
  try {
    const page = await disabled.newPage({offline:true});
    await page.goto(atlas.href);
    assert.equal(await page.locator('.sp-static:visible').count(),8);
    assert.equal(await page.locator('.sp-canvas').count(),0);
    await inspect(page,'static',true);
  } finally { await disabled.close(); }
});
