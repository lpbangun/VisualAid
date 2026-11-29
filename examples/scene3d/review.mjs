import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assets, browserMountSource, compile, registeredKinds, render, scriptJSON } from '../../src/catalog/index.mjs';

const ids=['system-3d','model-3d','exploded-view'].filter(id=>!process.env.SCENE3D_KIND || id===process.env.SCENE3D_KIND);
const shots=resolve(process.env.SCENE3D_SHOTS ?? fileURLToPath(new URL('../catalog-atlas/screenshots/scene-states/',import.meta.url)));
const playwright=process.env.PLAYWRIGHT_MODULE ?? join(process.env.HOME,'projects/Absolute Learning/node_modules/playwright/index.mjs');
const {chromium}=await import(pathToFileURL(playwright).href);
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const temp=mkdtempSync(join(tmpdir(),'va3-review-'));
const css=[...Object.values(assets).map(url=>readFileSync(new URL(url),'utf8')),
  ...ids.map(id=>registeredKinds.find(m=>m.id===id).styles),
  'html{background:var(--va-paper-2)}body{margin:0;padding:12px;box-sizing:border-box}main{max-width:1100px;margin:auto}.va-frame{margin:0}.va-alt{margin-top:10px}'];
const configs={capabilities:['render.interact','render.webgl','render.motion']};
mkdirSync(shots,{recursive:true});
try {
  for(const width of [1200,390]) {
    const context=await browser.newContext({viewport:{width,height:960},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
    const page=await context.newPage();
    let errs=[];
    page.on('pageerror',e=>{ errs.push(e); console.error(e); });
    page.on('console',e=>{ if (e.type()==='warning') console.warn(e.text()); });
    page.on('request',r=>assert.ok(!/^https?:/.test(r.url()),`Unexpected request: ${r.url()}`));
    for(const id of ids) for(const e of registeredKinds.find(m=>m.id===id).examples) {
      errs=[];
      const result=compile(e.brief,e.proposal,configs);
      assert.equal(result.kind,id,JSON.stringify(result.diagnostics));
      const file=join(temp,`${id}-${e.level}.html`);
      const visual=render(result);
      const source=browserMountSource(id);
      writeFileSync(file,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Scene review</title><style>${css.join('\n')}</style><main>${visual}</main><script>${source}(document.querySelector('.va-visual'),${scriptJSON(result.spec)});</script></html>`);
      await page.goto(pathToFileURL(file).href);
      const figure=page.locator('.va-frame'), canvas=page.locator('canvas');
      await canvas.waitFor({timeout:8000});
      assert.equal(await canvas.evaluate(c=>c.width===2*c.clientWidth && c.height===2*c.clientHeight),true);
      assert.deepEqual(errs,[]);
      const states=result.spec.states;
      const poses=process.env.SCENE3D_QUICK ? ['front'] : ['front','orbit'];
      for(const angle of poses) {
        if(angle==='orbit') {
          await canvas.press(id==='model-3d' && e.level==='advanced' ? 'ArrowDown' : 'ArrowUp');
          for(let k=0;k<4;k++) await canvas.press('ArrowLeft');
          if(id==='exploded-view') {
            const slider=page.locator('[data-va3-slider]');
            await slider.press('Home');
            await slider.evaluate(el=>{ el.value='42'; el.dispatchEvent(new Event('input',{bubbles:true})); });
          }
        }
        for(let i=0;i<Math.max(1,states.length);i++) {
          if(states.length && (i>0 || angle==='orbit')) await page.locator('[data-va3-state]').nth(i).press('Enter');
          const state=states.length ? `-${states[i].label.toLowerCase().replaceAll(' ','-')}` : '';
          // Clear focus from the last scripted key without changing the picture.
          await page.evaluate(()=>document.activeElement.blur());
          await figure.screenshot({path:join(shots,`${id}-${e.level}-${width}-${angle}${state}.png`)});
        }
      }
      console.log(`${id} ${e.level} ${width}`);
    }
    await context.close();
  }
} finally { await browser.close(); rmSync(temp,{recursive:true,force:true}); }
