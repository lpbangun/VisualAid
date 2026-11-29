import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { assets, browserMountSource, compile, compileFallback, registeredKinds, render, scriptJSON } from '../../../src/catalog/index.mjs';
import { mount } from '../../../src/catalog/lib/scene/object-mount.mjs';

const config={capabilities:['render.interact','render.webgl','render.motion']};
const mod=id=>registeredKinds.find(m=>m.id===id);
const example=(id,i=0)=>structuredClone(mod(id).examples[i]);
const prepare=({brief,proposal})=>compile(brief,proposal,config);
const fail=(ex,path)=>assert.equal(prepare(ex).diagnostics[0].path,path);

test('all closed 3D vocabulary choices produce projected geometry',()=>{
  const {items:{properties:{shape:{enum:shapes}}}}=mod('model-3d').schema.properties.parts;
  const ex=example('model-3d');
  ex.brief.task.keep.entities=[ex.proposal.fields.parts[0].entity];
  ex.brief.task.keep.relationships=[];
  for(const shape of shapes) {
    const dependent={cylinder:{radius:.52,height:1.7},extrusion:{outline:[[-.5,-.5],[.5,-.5],[.1,.5]],height:.5},
      'pipe-run':{path:[[-.8,0,0],[0,0,0],[0,1,.2]],radius:.07},wire:{path:[[-.8,0,0],[0,0,0],[0,1,.2]],radius:.04},
      lathe:{size:[1,1,1],profile:'ring'},extrude:{size:[1,1,1],profile:'bracket'}};
    const geometry=dependent[shape] ?? {size:[1,1,1]};
    ex.proposal.fields={parts:[{entity:'plinth',at:[0,0,0],shape,...geometry}]};
    const res=prepare(ex);
    assert.equal(res.kind,'model-3d',`${shape}: ${JSON.stringify(res.diagnostics)}`);
    const model=mount(null,res.spec);
    const cam=model.camera(540,380,-1,.6);
    assert.ok(model.polygons(cam,0).length>2,shape);
    assert.match(JSON.stringify(res.alt),new RegExp(shape));
  }
});

test('routes need bounded local ports, proper elbow bends and checked evidence',()=>{
  const ex=example('system-3d',1), result=prepare(ex);
  assert.equal(result.kind,'system-3d');
  assert.ok(result.spec.links.every(l=>l.conduit==='pipe'&&l.radius>0));
  assert.notDeepEqual(result.spec.links[0].route[0],result.spec.solids[0].at);
  const via=ex.proposal.fields.connections[0].via;
  via.unshift(result.spec.links[0].route[0]);
  fail(ex,'/fields/connections/0/via');
  via.shift();
  ex.proposal.fields.connections[0].start=[3,0,0];
  fail(ex,'/fields/connections/0/start/0');
  ex.proposal.fields.connections[0].start=[.37,.18,-.15];
  ex.proposal.fields.parts[0].material='url(x)';
  fail(ex,'/fields/parts/0/material');
  ex.proposal.fields.parts[0].material='teal';
  ex.proposal.fields.parts[0].shape='lathe';
  ex.proposal.fields.parts[0].profile='hex';
  fail(ex,'/fields/parts/0/profile');
});

test('retained alternatives identify all states, part descriptions and named fallback evidence',()=>{
  for(const id of ['system-3d','model-3d','exploded-view']) for(const e of mod(id).examples) {
    const result=prepare(e), fallback=compileFallback(e.brief,e.proposal,config);
    assert.equal(result.kind,id);
    assert.deepEqual(fallback.alt,result.alt);
    assert.deepEqual(fallback.bindings,result.bindings);
    const plain=JSON.stringify(result.alt);
    for(const p of result.spec.solids) assert.ok(plain.includes(p.description));
    for(const s of result.spec.states) assert.ok(plain.includes(s.summary));
    if(id==='system-3d') assert.match(plain,/Inactive:/);
  }
});

const pw=process.env.PLAYWRIGHT_MODULE;
test('state motion, reduced-motion directions, and exploded slider change real pixels offline', {skip:!pw && 'Set PLAYWRIGHT_MODULE to local Playwright.', timeout:120000},async()=>{
  const {chromium}=await import(pathToFileURL(pw).href);
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:390,height:850},offline:true,deviceScaleFactor:2});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{ if(/^https?:/.test(r.url())) requests.push(r.url()); });
  async function open(id,i) {
    const result=prepare(example(id,i));
    const css=Object.values(assets).map(url=>readFileSync(new URL(url),'utf8')).join('')+mod(id).styles;
    await page.setContent(`<style>${css}</style>${render(result)}<script>window.clean=${browserMountSource(id)}(document.querySelector('.va-visual'),${scriptJSON(result.spec)},{mountKind:(_kind,root)=>${browserMountSource('coordinate-plane')}(root)})</script>`);
    const c=page.locator('canvas'); await c.waitFor();return c;
  }
  const hash=c=>c.evaluate(el=>el.toDataURL());
  try {
    const canvas=await open('system-3d',1);
    assert.ok(await canvas.evaluate(c=>c.width===2*c.clientWidth && c.height===2*c.clientHeight));
    const first=await hash(canvas);
    await page.waitForFunction(previous=>document.querySelector('canvas').toDataURL()!==previous,first);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.va3-leaders .va3-direction')?.getAttribute('d').startsWith('M'));
    const still=await hash(canvas);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await hash(canvas),still);
    await page.getByRole('button',{name:'Relief',exact:true}).press('Enter');
    assert.notEqual(await hash(canvas),still);
    assert.equal(await page.locator('.va3-live-key li').filter({hasText:'Cylinder & rod'}).getAttribute('data-running'),'inactive');
    await page.getByRole('button',{name:'Stopped',exact:true}).press('Enter');
    assert.equal(await page.locator('.va3-leaders .va3-direction').getAttribute('d'),'');
    await page.locator('.va3').press('Shift+ArrowRight');
    const panned=await hash(canvas);
    await page.getByRole('button',{name:'Reset view'}).press('Enter');
    assert.notEqual(await hash(canvas),panned);
    await page.evaluate(()=>window.clean());
    assert.equal(await page.locator('canvas').count(),0);
    assert.equal(await page.locator('.sp-static').isVisible(),true);

    const exploded=await open('exploded-view',1), initial=await hash(exploded);
    const slider=page.getByRole('slider',{name:'Separate parts'});
    await slider.press('Home');
    assert.notEqual(await hash(exploded),initial);
    assert.equal(await slider.getAttribute('aria-valuetext'),'0% separated');
    await page.locator('[data-va3-parts] > summary').press('Enter');
    await page.getByRole('group',{name:'Choose a part'}).getByRole('button',{name:'Rear lens'}).press('Enter');
    assert.match(await page.locator('[data-sp-detail]').textContent(),/lower support/);
    await page.emulateMedia({forcedColors:'active'});
    await page.locator('.ev-sheet').waitFor();
    assert.equal(await exploded.isVisible(),false);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
  } finally { await browser.close(); }
});
