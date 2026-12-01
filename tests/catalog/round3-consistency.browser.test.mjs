import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);

test('probe controls preserve the mounted frame and all live segments remain reachable', {skip:!playwright,timeout:120_000}, async () => {
  const {chromium}=await import(pathToFileURL(playwright).href);
  const browser=await chromium.launch();
  const shifts=[];
  try {
    for(const width of [1200,390]) {
      const page=await browser.newPage({viewport:{width,height:1300},deviceScaleFactor:2,offline:true});
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.evaluate(()=>document.fonts.ready);
      await page.addStyleTag({content:'.family-nav {position:static !important}'});
      const fixture=(kind,level)=>page.locator(`#kind-${kind} .specimen[data-level="${level}"] > figure`).first();
      for(const kind of ['parameter-probe','playback','sampler','predict-reveal','view-toggle']) for(const level of ['introductory','advanced']) {
        const f=fixture(kind,level);
        const height=()=>f.evaluate(el=>el.getBoundingClientRect().height);
        const before=await height();
        const stable=async name=>{
          // The sampler history and change notes now occupy only the space
          // they need. Retain exact reflow checks for hidden reveal and toggle.
          if(!['predict-reveal','view-toggle'].includes(kind)) {
            const overflow=await f.evaluate(el=>el.scrollWidth-el.clientWidth);
            if(overflow>1) shifts.push(`${width} ${kind}/${level} ${name}: ${overflow}px overflow`);
            return;
          }
          const after=await height(); if(after!==before) shifts.push(`${width} ${kind}/${level} ${name}: ${before} → ${after}`);
        };
        const press=async selector=>{await f.locator(selector).press('Enter'); await stable(selector);};
        for(const input of await f.locator('input[type=range]').all()) for(const key of ['Home','End','ArrowLeft','ArrowRight']) {
          await input.press(key); await stable(key);
        }
        if(kind==='playback') {
          for(const key of ['[data-va-play]','[data-va-pause]','[data-va-step]']) await press(key);
          for(const stop of await f.locator('[data-va-stop]').all()) {await stop.press('Enter'); await stable('jump');}
          if(level==='advanced') {
            const colors=await f.locator('svg.q-chart:visible [data-va-datum]').evaluateAll(nodes=>Object.fromEntries(nodes.map(el=>{const {name,hue}=JSON.parse(el.dataset.vaDatum);return [name.split(' · ').at(-1),hue];})));
            assert.notEqual(colors.Lamp,colors.Blue);
          }
        } else if(kind==='sampler') {
          for(let i=0;i<12;i++) await press('[data-va-draw]');
          await press('[data-va-replay]');
        } else if(kind==='predict-reveal') {
          for(const option of await f.locator('[data-va-choice]').all()) {
            await option.press('Enter'); await stable('select');
            await f.locator('[data-va-reveal]').press('Enter');
            assert.ok(await f.locator('[data-va-answer]').isVisible());
            assert.ok(await height()>before, 'The answer has no blank reserve while hidden');
            await press('[data-va-reveal]');
          }
        } else if(kind==='view-toggle') {
          for(const button of await f.locator('[data-va-toggle-controls] button').all()) {await button.press('Enter'); await stable('toggle');}
          if(level==='advanced') assert.ok((await f.locator('svg.q-chart:visible').boundingBox()).height>=200);
        }
      }
      for(const level of ['introductory','advanced']) {
        const f=fixture('live-input',level), area=f.locator('textarea');
        await area.fill('Read every token in this short sequence. '.repeat(8));
        const inspector=f.locator('[data-va-inspection]');
        await inspector.focus(); await page.keyboard.press('End');
        const result=await f.locator('.va-live-strip').evaluate(strip=>{
          const a=strip.getBoundingClientRect(), b=strip.lastElementChild.getBoundingClientRect();
          return {visible: b.top>=a.top && b.bottom<=a.bottom+.5, selected:strip.lastElementChild.hasAttribute('data-va-focused')};
        });
        assert.deepEqual(result,{visible:true,selected:true});
        await f.locator('[data-va-live-reset]').press('Enter');
      }
      const equation=fixture('equation-breakdown','advanced');
      await equation.locator('[data-va-inspection]').focus(); await page.keyboard.press('Home');
      assert.ok(await equation.locator('math [data-va-focused]').evaluate(el=>parseFloat(getComputedStyle(el).paddingLeft)>=4 && parseFloat(getComputedStyle(el).outlineWidth)>=2));
      const tokens=fixture('token-strip','advanced');
      assert.match(await tokens.textContent(),/0x10/);
      assert.equal(await tokens.locator('.token-piece').first().evaluate(el=>getComputedStyle(el).fontFeatureSettings),'"calt" 0');
      await page.close();
    }
  } finally {await browser.close();}
  assert.deepEqual(shifts,[]);
});

test('scene highlights follow painted geometry and photo badges clear their targets', {skip:!playwright,timeout:120_000}, async () => {
  const {chromium}=await import(pathToFileURL(playwright).href);
  const browser=await chromium.launch();
  try {
    for(const width of [1200,390]) {
      const page=await browser.newPage({viewport:{width,height:1300},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.evaluate(()=>document.fonts.ready);
      await page.addStyleTag({content:'.family-nav {position:static !important}'});
      const figure=(kind,level='advanced')=>page.locator(`#kind-${kind} .specimen[data-level="${level}"] > figure`).first();
      async function checkStroke(f,name) {
        const mark=f.locator(`svg:visible [data-va-datum*='"name":"${name}"']`).first();
        await mark.scrollIntoViewIfNeeded();
        const points=await mark.evaluate(el=>[...(el.matches('g')?el.querySelectorAll('path,line,rect,circle'): [el])].flatMap(path=>{
          const length=path.getTotalLength(); const m=path.getScreenCTM();
          return [.3,.55,.74].map(t=>{const p=path.getPointAtLength(t*length).matrixTransform(m);return [p.x,p.y];});
        }));
        let hit=false;
        for(const [x,y] of points) {
          await page.mouse.move(x,y);
          if(await mark.getAttribute('data-va-focused')===null) continue;
          hit=await mark.evaluate(el=>{const ring=el.previousElementSibling?.querySelector('.va-inspect-ring');return !!ring&&getComputedStyle(ring).stroke==='rgb(29, 78, 216)';});
          if(hit) break;
        }
        assert.ok(hit,`${name} at ${width} has no on-part accent highlight`);
      }
      for(const [kind,names] of [['network-schematic',['Connection 1','Fuse','Cell','Lamp branch']],['plan-map',['Tidal creek','Coast road']]])
        for(const name of names) await checkStroke(figure(kind),name);
      const system=figure('system-3d','introductory'), picker=system.locator('[data-va3-parts]'), count=()=>system.evaluate(el=>el.getBoundingClientRect().height);
      const height=await count();
      await picker.locator('summary').press('Enter');
      const panel=await picker.locator('[role=group]').boundingBox(), frame=await system.locator('.va-visual').boundingBox();
      assert.ok(panel.x>=frame.x && panel.x+panel.width<=frame.x+frame.width && panel.y>=frame.y && panel.y+panel.height<=frame.y+frame.height);
      const trigger=await picker.locator('summary').boundingBox(), key=await system.locator('.va3-live-key').boundingBox();
      assert.ok(Math.abs(panel.x-trigger.x)<1 && panel.y>=trigger.y+trigger.height && panel.y<=trigger.y+trigger.height+8);
      assert.ok(panel.y>=key.y+key.height, 'The expanded picker cannot cover a part name or the model');
      for (const button of await picker.locator('button').all()) {
        const b=await button.boundingBox();
        assert.ok(b && b.y+b.height<=panel.y+panel.height, 'Every option has a complete row');
      }
      await picker.locator('summary').press('Escape');
      assert.equal(await count(),height);
      await system.getByRole('button',{name:'Lighting tripped'}).press('Enter');
      assert.equal(await count(),height);
      const exploded=figure('exploded-view');
      const slider=exploded.locator('[data-va3-slider]');
      await slider.press('Home');
      assert.equal(await exploded.locator('.va3-badge:visible').count(),await exploded.locator('.va3-live-key li').count());
      const photo=figure('annotated-photo');
      const offset=await photo.locator('.im-annotated:visible svg').evaluate(svg=>{
        const pins=[...svg.querySelectorAll('.im-pin')], targets=[...svg.querySelectorAll('.im-terminal')];
        return pins.length===targets.length && pins.every(pin=>targets.every(target=>
          Math.hypot(pin.cx.baseVal.value-target.cx.baseVal.value,pin.cy.baseVal.value-target.cy.baseVal.value)>pin.r.baseVal.value+3));
      });
      assert.ok(offset,'Each pin should clear all target dots');
      for(const kind of ['image-pair','image-sequence']) {
        assert.equal(await figure(kind).locator('.va-inspect-edge').count(),0);
        assert.equal(await figure(kind).locator('.im-strip li > strong .im-badge').first().textContent(),'1');
      }
      await page.close();
    }
  } finally {await browser.close();}
});
