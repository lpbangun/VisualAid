import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { trend } from '../framework-consumer/scenarios.mjs';
import { bytes,marker,syntheticRaster,review } from '../tests/boundary-fixture.mjs';
import { readFileSync } from 'node:fs';

const {v1,v2}=process.env.VISUALAID_TEST_PACKAGED ? await import(pathToFileURL(resolve('.visualaid-build/host/boundary-public.mjs')).href) :
  {v1:await import('../src/explainer/index.mjs'),v2:await import('../src/explainer/v2/index.mjs')};
const {createExplainerHost,assets}=v2;
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE??`${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const proof=resolve(process.argv[2]??'.visualaid-build/proof/explainer-boundaries');
await mkdir(proof,{recursive:true});
const browser=await chromium.launch({headless:true}), data={requests:[],pageErrors:[],v1:{},photos:{}};
try {
  const page=await browser.newPage({viewport:{width:700,height:880},offline:true});
  page.on('pageerror',e=>data.pageErrors.push(String(e)));
  page.on('request',r=>{if(!/^(data|file|about):/.test(r.url())) data.requests.push(r.url());});
  await page.setContent('<!doctype html><html lang="en"><title>Local boundary proof</title><main></main></html>');
  for (const url of [v1.assets.kernel,v1.assets.runtime,assets.store,assets.runtime]) await page.addScriptTag({path:fileURLToPath(url)});
  for (const url of [v1.assets.style,assets.style]) await page.addStyleTag({path:fileURLToPath(url)});
  const shot=name=>page.screenshot({path:join(proof,`${name}.png`),fullPage:true});
  const {pack,proposal}=JSON.parse(readFileSync(new URL('../explainer-consumer/packs/mirror.json',import.meta.url)));
  pack.parameters.find(p=>p.id==='object').initial=20;
  const type='x-mirror-check';
  for (const computed of [false,true]) {
    const {exercise:_,...withoutExercise}=pack; // show the extension directly; the independent prediction gate is tested elsewhere
    const host=v1.createExplainerHost(withoutExercise,{extensions:[{type,revision:'probe',bind(_,a){
      a.fact('mirror-curve','curve');return {imageDistance:computed?(a.curveAtInitial?.('mirror-curve','image')??20):999};
    }}]});
    const r=host.compose({...proposal,rows:[...proposal.rows,[{type,props:{}}]]});
    await page.evaluate(({spec,reason,type})=>{
      const el=document.querySelector('main');el.replaceChildren();
      if(!spec){el.textContent=reason;return;}
      window.handle=VisualAidExplainerV1.mount(el,spec,{extensions:[{type,revision:'probe',mount(n,v){
        const out=document.createElement('p');out.id='extension-value';out.textContent=`Image distance: ${v.imageDistance.value??v.imageDistance} cm`;n.append(out);
      }}]});
    },{type,reason:r.receipt.reason,spec:r.artifact?v1.runtimeSpec(r):null});
    data.v1[computed?'derived':'invented']={outcome:r.outcome,display:await page.locator('#extension-value').allTextContents()};
    await shot(computed?'02-v1-derived':'01-v1-invented');
  }
  async function mount(projection){
    await page.evaluate(p=>{window.handle?.destroy();document.querySelector('main').replaceChildren();window.events=[];window.handle=VisualAidExplainerV2.mount(document.querySelector('main'),p,{onEvent:e=>window.events.push(e)});},projection);
    if(projection.media[0]?.base64) await page.locator('[data-decoding=loaded]').waitFor();
    return page.evaluate(()=>({inspect:window.handle.inspect(),svgImage:!!document.querySelector('svg image[href^="data:"]'),placeholder:!!document.querySelector('[data-decoding=withheld]'),
      viewport:document.querySelector('.vax2-photo')?.getAttribute('viewBox'),pins:document.querySelectorAll('.vax2-pin').length,
      text:document.querySelector('main').textContent,markup:document.querySelector('main').innerHTML}));
  }
  const pass=[];
  for(const ingestion of ['deny','unknown','allow']){
    const {brief,draft,assets}=syntheticRaster(ingestion);
    for(const c of brief.claims){c.text=marker(c.id);c.modelInput=ingestion==='deny'?'deny':'unknown';}
    const host=createExplainerHost(brief,{assets}), r=host.compile(draft), release=host.approve(r,review(r));
    const human=host.render(release), writer=host.authorPreview?.(release)??human; // reproduce previous documented writer preview only
    const humanDOM=await mount(human); if(ingestion==='deny') await shot('03-host-photo');
    const writerDOM=await mount(writer);await shot(`04-writer-photo-${ingestion}`);
    const stateSave=await page.evaluate(()=>window.handle.save({read:()=>null,compareAndSwap:()=>{throw new Error('writer must not write');}},'never',null));
    const summarize = ({markup,text,...rest})=>({...rest,claimMarker:markup.includes('PRIVATE-TEXT-'),sourceMarker:/PRIVATE-(SOURCE|MANIFEST)-/.test(markup),disclosure:/Image withheld from writer preview/.test(text)});
    data.photos[ingestion]={human:summarize(humanDOM),writer:summarize(writerDOM),stateSave:stateSave.code,writerProjectionHasBytes:JSON.stringify(writer).includes(bytes.toString('base64'))};
    pass.push(()=>{
      assert(humanDOM.svgImage); assert.match(humanDOM.text,/PRIVATE-TEXT-/);
      assert.equal(writerDOM.svgImage,ingestion==='allow'); assert.equal(writerDOM.placeholder,ingestion!=='allow');
      assert.equal(writerDOM.viewport,humanDOM.viewport);assert.equal(writerDOM.pins,humanDOM.pins);
      assert.doesNotMatch(writerDOM.markup,/PRIVATE-(TEXT|SOURCE|MANIFEST)-/);
      assert.equal(stateSave.code,'not-live');
      if(ingestion!=='allow') assert.match(writerDOM.text,/Image withheld from writer preview/);
    });
  }
  const chart=trend();chart.brief.claims[0].modelInput='deny';chart.brief.datasets[0].rows[1].y=987.654321;
  const host=createExplainerHost(chart.brief), r=host.compile(chart.draft);
  const writerDOM=await mount(host.authorPreview?.(r)??host.render(r)); await shot('05-writer-chart');
  data.chart={quantityPresent:writerDOM.markup.includes('987.654321'),disclosure:/Chart data withheld/.test(writerDOM.text)};
  assert.deepEqual(data.v1.invented,{outcome:'invalid',display:[]});
  assert.deepEqual(data.v1.derived,{outcome:'visual',display:['Image distance: 20 cm']});
  pass.forEach(f=>f());
  assert.deepEqual(data.chart,{quantityPresent:false,disclosure:true});
  assert.deepEqual(data.requests,[]);assert.deepEqual(data.pageErrors,[]);
  console.log('Boundary browser PASS: invented v1 value refused, core-derived 20 mounted, human raster retained, writer deny/unknown placeholders, allow bytes and chart disclosure.');
} finally {
  await writeFile(join(proof,'browser-readback.json'),JSON.stringify(data,null,2));
  await browser.close();
}
