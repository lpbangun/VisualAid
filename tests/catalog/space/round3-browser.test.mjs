import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { familyAtlas } from '../image/atlas-fixture.mjs';

const playwright=process.env.PLAYWRIGHT_MODULE;
test('Space and Scene parts inspect at both reader widths without covering the mark or moving the figure', {skip:!playwright&&'Set PLAYWRIGHT_MODULE to installed Playwright',timeout:180_000}, async t=>{
  const atlas=await familyAtlas(t);
  const {chromium}=await import(pathToFileURL(playwright));
  const browser=await chromium.launch({args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:1100}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(atlas.href);
  const failures=[];
  for(const width of [1200,390]){
    await page.setViewportSize({width,height:1100});
    const figures=await page.locator(':is(#space,#scene) figure.va-frame').all();
    assert.equal(figures.length,36);
    for(const [index,figure] of figures.entries()){
      const result=await figure.evaluate(frame=>{
        const visual=frame.querySelector('.va-visual'), id=visual.dataset.vaKind;
        const visible=e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height&&!e.closest('[hidden]');
        const host=[...visual.querySelectorAll('[data-va-part-inspection]')].find(visible);
        const plot=host&&[...host.querySelectorAll('svg[data-va-plot]')].find(visible);
        if(!plot) return {id,issues:['No visible inspection plot']};
        const surface=plot.hasAttribute('data-va-projected')?plot.parentElement.querySelector('canvas'):plot;
        const parts=[...plot.querySelectorAll('[data-va-datum]:not([hidden])')];
        const touches=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.75&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.75;
        const text=[...plot.querySelectorAll('text')].filter(visible).map(e=>({rect:e.getBoundingClientRect(),text:e.textContent}));
        const issues=[];
        if(!parts.length) issues.push('No inspectable parts');
        text.forEach((a,i)=>text.slice(i+1).forEach(b=>{if(touches(a.rect,b.rect))issues.push(`Text overlap: ${a.text} / ${b.text}`);}));
        const bounds=frame.getBoundingClientRect();
        for(const el of parts){
          const {x,y,name}=JSON.parse(el.dataset.vaDatum);
          const anchor=new DOMPoint(...(el.dataset.vaAnchor?.split(' ').map(Number)??[x,y]));
          const first=anchor.matrixTransform(plot.getScreenCTM());
          scrollBy(0,first.y-innerHeight/2);
          const pt=anchor.matrixTransform(plot.getScreenCTM());
          const before=frame.getBoundingClientRect();
          surface.dispatchEvent(new PointerEvent('pointermove',{clientX:pt.x,clientY:pt.y,pointerType:'mouse',bubbles:true}));
          const focused=plot.querySelector('[data-va-focused]');
          if(focused!==el) { issues.push(`${name} selected ${focused?JSON.parse(focused.dataset.vaDatum).name:'nothing'}`); continue; }
          const tip=host.querySelector('.va-inspect-tip'), ring=plot.querySelector('.va-inspect-ring');
          const status=host.querySelector('.va-inspect-status');
          if(!status?.textContent||!ring) issues.push(`${name}: missing readout or ring`);
          else if(touches((tip.hidden?status:tip).getBoundingClientRect(),el.getBoundingClientRect())) issues.push(`${name}: covered by reading`);
          const reading=status?.getBoundingClientRect();
          if(reading && (reading.top<0 || reading.bottom>innerHeight || status.scrollHeight>status.clientHeight || status.scrollWidth>status.clientWidth)) issues.push(`${name}: reading outside viewport or clipped`);
          const after=frame.getBoundingClientRect();
          if(after.height<bounds.height||after.width!==bounds.width||after.y!==before.y||after.x!==before.x) issues.push(`${name}: plot moved or frame contracted`);
        }
        surface.dispatchEvent(new PointerEvent('pointerleave'));
        return {id,issues};
      });
      if(result.issues.length) failures.push(`${width} ${result.id} ${index%2}: ${result.issues.join('; ')}`);
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
});
