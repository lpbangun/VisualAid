import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { catalog, compile, compileFallback, discover, registeredKinds, render } from '../../src/catalog/index.mjs';
import { relationKinds } from '../../src/catalog/lib/relation-fields.mjs';
import { relationExample } from '../../src/catalog/lib/relation-examples.mjs';
import { dataExample } from '../../src/catalog/reference/examples.mjs';

const capabilities=catalog.capabilities.map(c=>c.id);
const options=e=>({capabilities,evidence:e.evidence});
const result=(e,relations)=>compile(e.brief,{...e.proposal,fields:{...e.proposal.fields,relations}},options(e));
const module=id=>registeredKinds.find(m=>m.id===id);
const specimen=(id,level='introductory')=>relationExample(id,module(id).examples.find(x=>x.level===level));
const numFixture=dataExample('line','introductory',{caption:'Same amount per step',prompt:'Show how the value rises.',category:'Step',x:[1,2,3,4],xUnit:'1',measure:'Blocks',unit:'count',series:[['items','Blocks',[2,4,6,8]]],fields:{dataset:'items'}});
const data=structuredClone(numFixture);
const add=(e,id,text)=>e.brief.claims.push({...e.brief.claims[0],id,text});
add(data,'limit','6'); add(data,'band','[2, 6]'); add(data,'point-name','Third step');
const make=(type,props)=>({type,...props});
const tests=[
  [data,make('difference',{from:1,to:2,value:2}),'value',3],
  [data,make('comparison',{from:1,to:2,operator:'less'}),'operator','equal'],
  [data,make('ratio',{from:1,to:2,value:2}),'value',3],
  [data,make('increment',{from:1,to:4,value:2}),'value',3],
  [data,make('slope',{from:1,to:3,value:2}),'value',3],
  [data,make('landmark',{from:3,label:'point-name'}),'from',9],
  [data,make('reference',{claim:'band',value:2,high:6}),'high',8],
  [data,make('exclude',{from:1,to:2,operator:'lt',claim:'limit',value:6}),'to',3,'operator'],
];
const group=specimen('part-whole'),cause=specimen('flow'),derive=specimen('stat');
tests.push([group,group.proposal.fields.relations[0],'value',-2],
  [cause,cause.proposal.fields.relations[0],'to',3,'relation'],[derive,derive.proposal.fields.relations[0],'value',-2]);
const paired=structuredClone(data);
paired.proposal.kind='value-table'; paired.proposal.fields={datasets:['items','log-items']};
add(paired,'log-title','Log of the block count');
paired.brief.datasets.push({...data.brief.datasets[0],id:'log-items',claim:'log-title',y:{label:'Log₂ count',unit:'1'},
  rows:data.brief.datasets[0].rows.map(r=>({...r,y:+Math.log2(r.y).toFixed(6)}))});
tests.push([paired,make('paired-scale',{otherSeries:2,operator:'log2'}),'operator','ln','otherSeries']);
for (const [e, relation, change,value, pin=change] of tests) test(`${relation.type}: verified mark and precisely rejected incompatible claim`,()=>{
  const r=result(e,[relation]); assert.ok(r.ok,JSON.stringify(r.diagnostics));
  assert.ok(render(r).includes(`data-va-relation="${relation.type}"`));
  assert.equal(r.alt.at(-1).text,r.spec.relationMarks[0].text);
  const bad=result(e,[{...relation,[change]:value}]);
  assert.equal(bad.ok,false);
  assert.equal(bad.diagnostics.at(-1).path,`/fields/relations/0/${pin}`);
});

test('one range must satisfy exclusion in both directions, not only inside it',()=>{
  const instead=result(data,[{type:'exclude',from:2,to:2,operator:'lt',claim:'limit',value:6}]);
  assert.equal(instead.ok,false);
  assert.match(instead.diagnostics.at(-1).message,/Row 1/);
});

test('relation constants and names cannot bypass checked evidence, field rules or markup rejection',()=>{
  const ref={type:'reference',value:6,claim:'limit'};
  assert.equal(result(data,[{...ref,label:'absent'}]).diagnostics.at(-1).path,'/fields/relations/0/label');
  assert.equal(result(data,[{...ref,from:2}]).diagnostics.at(-1).code,'invalid-relation');
  assert.equal(result(data,[{...ref,label:'<svg>'}]).diagnostics.at(-1).code,'invalid-proposal');
  assert.equal(result(data,[{...ref,value:5}]).diagnostics.at(-1).path,'/fields/relations/0/value');
});

test('discovery names available relation types and both levels compile, render and retain the relation through fallback',()=>{
  const entries=discover({capabilities}).kinds;
  for (const kind of Object.keys(relationKinds)) {
    const entry=entries.find(k=>k.id===kind);
    assert.deepEqual(entry.relations,relationKinds[kind]);
    assert.match(entry.mustShow.at(-1),new RegExp(entry.relations[0]));
    for (const level of ['introductory','advanced']) {
      const e=specimen(kind,level), r=compile(e.brief,e.proposal,options(e));
      assert.equal(r.ok,true,`${kind}/${level}: ${JSON.stringify(r.diagnostics)}`);
      const markup=render(r);
      assert.ok(markup.includes('data-va-relation='),`${kind}/${level} lacks a visible mark`);
      const fallback=compileFallback(e.brief,e.proposal,options(e));
      assert.equal(fallback.ok,true,JSON.stringify(fallback.diagnostics));
      assert.equal(fallback.kind,entry.fallback);
      assert.deepEqual(fallback.alt,r.alt);
      if (fallback.kind!=='words') assert.match(render(fallback),/data-va-relation=/);
    }
  }
});

test('relation rails do not capture the bar hit; focal mark has an equivalent keyboard reading', {skip:!process.env.PLAYWRIGHT_MODULE}, async()=>{
  const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
  const browser=await chromium.launch();
  try {
    for (const width of [1200,390]) {
      const page=await browser.newPage({viewport:{width,height:850},deviceScaleFactor:2,offline:true});
      await page.goto(new URL('../../examples/catalog-atlas/relations.html',import.meta.url).href);
      await page.waitForSelector('#atlas[data-ready]');
      await page.addStyleTag({content:'.family-nav {position:static!important}'});
      const frame=page.locator('#kind-bar [data-level=introductory] .va-frame');
      const host=frame.locator('[data-va-inspection]');
      const bar=frame.locator('.q-bar:visible').first(), mark=frame.locator('.va-rel-label:visible rect').first();
      await bar.hover();
      assert.ok(await bar.getAttribute('data-va-focused')!==null);
      // The paper backing and its child text are both valid hit surfaces.
      const box=await mark.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      const active=frame.locator('[data-va-relation][data-va-focused]');
      assert.equal(await active.count(),1);
      assert.match(await host.locator('.va-inspect-status').innerText(),/Mina: 20 min.+Sol: 25 min.+5 min/);
      await host.focus(); await page.keyboard.press('End');
      assert.equal(await active.count(),1);
      await page.keyboard.press('Escape');
      assert.equal(await active.count(),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.close();
    }
  } finally { await browser.close(); }
});
