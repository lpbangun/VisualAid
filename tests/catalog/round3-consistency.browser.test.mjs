import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { catalog } from '../../src/catalog/index.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);
const overlapExceptions = {};

test('the built atlas shares inspection and legible labels across families', { skip: !playwright, timeout: 180_000 }, async () => {
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  const issues = [];
  let signature;
  try {
    for (const width of [1200, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 2000 }, deviceScaleFactor: 2, offline: true });
      page.on('pageerror', error => issues.push(`${width}: ${error.message}`));
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]', {state:'attached', timeout:60_000});
      await page.addStyleTag({ content: '.family-nav { position: static !important; }' });
      await page.evaluate(() => document.fonts.ready);
      for (const { id } of catalog.kinds) {
        const result = await page.evaluate(({ id, width, overlapExceptions }) => {
          const issues = [], styles = new Set();
          const visible = el => el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true });
          const rect = el => el.getBoundingClientRect();
          const intersects = (r, s, n = 0) => Math.min(r.right,s.right)-Math.max(r.left,s.left)>n && Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>n;
          const figures = [...document.querySelectorAll(`#kind-${id} .specimen > figure`)];
          for (const level of ['introductory', 'advanced']) {
            if (!figures.some(f => f.parentElement.dataset.level === level)) issues.push(`${id}/${level}/${width}: missing figure`);
          }
          for (const f of figures) {
            const specimen = `${id}/${f.parentElement.dataset.level}/${width}`;
            f.scrollIntoView({ block: 'start' });
            const small = new Set();
            const text = document.createTreeWalker(f, NodeFilter.SHOW_TEXT);
            for (let node; (node = text.nextNode());) {
              const el = node.parentElement;
              if (!node.textContent.trim() || !visible(el) || el.closest('title,desc,style,script,option,.va-probe-sr')) continue;
              const range = document.createRange();
              range.selectNode(node);
              const r = range.getBoundingClientRect();
              if (r.width <= 1 || r.height <= 1) continue;
              const m = el.getScreenCTM?.() ?? el.closest('svg')?.getScreenCTM();
              const px = parseFloat(getComputedStyle(el).fontSize) * (m ? Math.hypot(m.c, m.d) : 1);
              if (px < 12.49) small.add(`${node.textContent.trim().slice(0, 50)} (${px.toFixed(2)}px)`);
            }
            if (small.size) issues.push(`${specimen}: small text ${[...small].join(', ')}`);
            for (const svg of f.querySelectorAll('svg')) {
              if (!visible(svg)) continue;
              const texts = [...svg.querySelectorAll('text')].filter(el => el.ownerSVGElement === svg && visible(el)).map(el => [el.textContent.trim(), rect(el)]);
              texts.forEach(([a, r], i) => texts.slice(i+1).forEach(([b, s]) => {
                const pair = `${a} × ${b}`;
                if (intersects(r, s, 1) && !overlapExceptions[specimen]?.includes(pair)) issues.push(`${specimen}: overlap ${pair}`);
              }));
            }
            for (const row of f.querySelectorAll('.va-inspect-readout')) {
              if (!visible(row)) continue;
              const b=rect(row), host=row.closest('[data-va-inspection]'), visual=row.closest('.va-probe-inner, .va-visual');
              if (b.height > (width===390 ? 62 : 26)+.2) issues.push(`${specimen}: oversized readout row at rest`);
              const expected = host.hasAttribute('data-va-local-readout') ? rect(host).left : rect(visual).left + visual.clientLeft + parseFloat(getComputedStyle(visual).paddingLeft);
              if (Math.abs(expected-b.left)>1) issues.push(`${specimen}: inconsistent readout inset`);
              const previous = row.parentElement.matches('[data-va-tip-lane]') ? row.parentElement.previousElementSibling : row.previousElementSibling;
              if (previous && visible(previous) && b.top-rect(previous).bottom>48) issues.push(`${specimen}: empty space before the readout`);
              if (rect(host).height < b.height) issues.push(`${specimen}: readout outside host flow`);
            }
            const parts = [...f.querySelectorAll('[data-va-datum], [data-va-part-datum]')].filter(el => {
              const r = rect(el);
              return (r.width || r.height) && visible(el) && el.closest('[data-va-inspection]')?.querySelector(':scope > .va-inspect-tip');
            });
            // Quantity SVG centers are exhaustively checked in quantity/inspect.test.mjs.
            // Check the non-SVG tables here too, independently of the fixture harness.
            const count = f.closest('#quantity') && id !== 'value-table' ? Math.min(12,parts.length) : parts.length;
            for (let i = 0; i < count; i++) {
              const el = parts[Math.floor(i * parts.length / count)];
              const host = el.closest('[data-va-inspection]');
              host.dispatchEvent(new PointerEvent('pointerleave'));
              const data = JSON.parse(el.dataset.vaDatum ?? el.dataset.vaPartDatum);
              const center = () => {
                if (el.ownerSVGElement && (data.route || data.geometry === 'stroke' || el.hasAttribute('data-va-trace'))) {
                  // A bent stroke's box centre is often empty. Use the middle
                  // along its length, or the authored representative point for a group.
                  const m = el.getScreenCTM();
                  if (el.getTotalLength) {
                    const p = el.getPointAtLength(el.getTotalLength()/2).matrixTransform(m);
                    return [p.x, p.y];
                  }
                  const p = new DOMPoint(data.x,data.y).matrixTransform(el.ownerSVGElement.getScreenCTM());
                  return [p.x, p.y];
                }
                const r = rect(el);
                return [r.x+r.width/2,r.y+r.height/2];
              }; 
              let [x,y] = center();
              if (y < 4 || y > innerHeight-4 || x < 4 || x > innerWidth-4) { el.scrollIntoView({block:'center',inline:'center'}); [x,y] = center(); }
              const { name } = data;
              const original = JSON.stringify(rect(f));
              // Browser hit-test the actual painted centre, including non-scaling
              // strokes, clipped elements, and the projected canvas surface.
              document.elementFromPoint(x,y)?.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y,pointerType:'mouse'}));
              const active = host.querySelector('[data-va-focused]');
              const tip = host.querySelector(':scope > .va-inspect-tip');
              const css = getComputedStyle(tip);
              styles.add(JSON.stringify([css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.border,css.borderRadius,css.backgroundColor,css.boxShadow]));
              const readout = host.querySelector('.va-inspect-readout');
              const status = readout.querySelector('.va-inspect-status');
              if (!active || !status.textContent || (tip.hidden && !readout.hasAttribute('data-va-docked'))) issues.push(`${specimen}: ${name}: ${!active ? 'no hit' : 'no reading'}`);
              else if (!tip.hidden) {
                const b = rect(tip), a = rect(active), frame = rect(f);
                const ink = [...host.querySelectorAll('svg text, [data-va-datum], [data-va-part-datum], .va-legend, [data-va-inspect-key]')];
                if (ink.some(node => visible(node) && intersects(b,rect(node)))) issues.push(`${specimen}: ${name}: tooltip covers ink`);
                if (b.left < frame.left-.1 || b.right > frame.right+.1 || b.top < frame.top-.1 || b.bottom > frame.bottom+.1) issues.push(`${specimen}: ${name}: tooltip outside frame`);
                if (!tip.hasAttribute('data-va-docked') && Math.hypot(Math.max(b.left-a.right,a.left-b.right,0),Math.max(b.top-a.bottom,a.top-b.bottom,0))>120) issues.push(`${specimen}: ${name}: tooltip not local`);
              }
              for (const ring of host.querySelectorAll('.va-inspect-ring')) {
                const style=getComputedStyle(ring);
                const edge=ring.parentElement.matches('.va-inspect-edge-ink');
                // A route halo is drawn around the entire source stroke,
                // with paper separating its 1.25px exposed rim on each side.
                const matrix=ring.getScreenCTM();
                const scale=style.vectorEffect==='non-scaling-stroke'?1:Math.hypot(matrix.a,matrix.b);
                const ink=edge ? (parseFloat(style.strokeWidth)-parseFloat(getComputedStyle(ring.nextElementSibling).strokeWidth))*scale/2 : parseFloat(style.strokeWidth);
                if (Math.abs(ink-(edge?1.25:2))>.08 || style.stroke!=='rgb(29, 78, 216)') issues.push(`${specimen}: inconsistent SVG ring`);
              }
              if (rect(readout).height > (width===390 ? 62 : 26)+.2) issues.push(`${specimen}: oversized readout row`);
              if (JSON.stringify(rect(f)) !== original) issues.push(`${specimen}: inspection changed figure bounds`);
            }
          }
          return { issues, styles: [...styles] };
        }, { id, width, overlapExceptions });
        issues.push(...result.issues);
        for (const style of result.styles) {
          signature ??= style;
          if (signature !== style) issues.push(`${id}/${width}: tooltip style differs: ${style}`);
        }
      }
      await page.close();
    }
  } finally { await browser.close(); }
  assert.equal(issues.length, 0, `${issues.length} consistency findings:\n${issues.join('\n')}`);
});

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
        const stable=async name=>{const after=await height(); if(after!==before) shifts.push(`${width} ${kind}/${level} ${name}: ${before} → ${after}`);};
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
            await press('[data-va-reveal]'); await press('[data-va-reveal]');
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
      assert.ok(await equation.locator('math [data-va-focused]').evaluate(el=>parseFloat(getComputedStyle(el).outlineOffset)>=3));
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
      assert.equal(await count(),height);
      await picker.locator('summary').press('Escape');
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
