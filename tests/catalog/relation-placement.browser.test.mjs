import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { relationKinds } from '../../src/catalog/lib/relation-fields.mjs';

const modulePath = process.env.PLAYWRIGHT_MODULE;
for (const width of [1200, 390]) test(`relation specimens share the figure inspector at ${width}px`, {skip:!modulePath}, async () => {
  const {chromium} = await import(pathToFileURL(modulePath).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width,height:1500},deviceScaleFactor:2,offline:true,reducedMotion:'reduce'});
    await page.goto(new URL('../../examples/catalog-atlas/relations.html', import.meta.url).href);
    await page.waitForSelector('#atlas[data-ready]');
    await page.addStyleTag({content:'.family-nav {position:static!important}'});
    await page.evaluate(()=>document.fonts.ready);
    const failures=[];
    for (const kind of Object.keys(relationKinds)) for (const level of ['introductory','advanced']) try {
      const name = `${kind}/${level}`;
      const figure = page.locator(`#kind-${kind} [data-relation-specimen][data-level="${level}"] figure`);
      assert.equal(await figure.locator('.va-inspect-readout').count(),1,name);
      const chips=figure.locator('.va-rel-label:visible');
      assert.ok(await chips.count(),`${name}: missing on-figure label`);
      const paint=await figure.locator('.va-rel-stroke:visible').evaluateAll(els=>els.map(el=>{
        const style=getComputedStyle(el);
        return [style.stroke,style.strokeDasharray,style.strokeLinecap,style.strokeWidth,el.classList.contains('va-rel-strong'),el.hasAttribute('data-va-rel-leader')];
      }));
      for(const [stroke,dash,cap,weight,strong,leader] of paint) assert.deepEqual([stroke,dash,cap,weight],[leader?'rgb(122, 131, 148)':'rgb(43, 48, 58)','none','round',leader?'1px':strong?'2.5px':'1.5px'],name);
      const overlaps=await figure.locator('svg .va-rel-label:visible rect').evaluateAll(labels=>labels.flatMap(label=>{
        const a=label.getBoundingClientRect(), svg=label.ownerSVGElement;
        return [...svg.querySelectorAll('text:not(.va-rel-label text),.q-label-box')].filter(el=>{
          const b=el.getBoundingClientRect();
          return Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
        }).map(el=>el.textContent);
      }));
      assert.deepEqual(overlaps,[],`${name}: labels intersect other text`);
      const detached=await figure.locator('svg .va-rel-label:visible rect').evaluateAll(rects=>rects.flatMap(rect=>{
        const label=rect.parentElement, key=label.dataset.vaLink, svg=label.ownerSVGElement, box=rect.getBoundingClientRect();
        const paths=[...svg.querySelectorAll('[data-va-datum]')].filter(n=>JSON.parse(n.dataset.vaDatum).key===key && n instanceof SVGGeometryElement && !n.closest('.va-rel-detail'));
        const distance=({x,y})=>Math.hypot(Math.max(box.left-x,0,x-box.right),Math.max(box.top-y,0,y-box.bottom));
        const nearest=Math.min(...paths.flatMap(path=>Array.from({length:51},(_,i)=>distance(path.getPointAtLength(path.getTotalLength()*i/50).matrixTransform(path.getScreenCTM())))));
        return nearest>24.75&&!label.querySelector('[data-va-rel-leader]') ? [Math.round(nearest)] : [];
      }));
      assert.deepEqual(detached,[],`${name}: detached SVG label (distance in px)`);
      const label=chips.first(), target=label.locator('rect').first();
      const hit=await target.count()?target:label;
      await page.mouse.move(1,1);
      await hit.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const box=await hit.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      assert.ok(await figure.locator('[data-va-relation][data-va-focused]').count(),`${name}: label does not activate its relation`);
      const measured=await figure.evaluate((el,kind)=>{
        const {spec}=JSON.parse(document.querySelector('#va-atlas-specs').textContent)[el.closest('[data-specimen]').dataset.specimen];
        const r=spec.relationMarks[0], visible=node=>node.getBoundingClientRect().width>0 && node.getBoundingClientRect().height>0;
        const selector='[data-va-datum],[data-va-part-datum]';
        const data=[...el.querySelectorAll(selector)].filter(visible).map(node=>({node,...JSON.parse(node.dataset.vaDatum??node.dataset.vaPartDatum)})).filter(m=>!m.relationMark);
        const near=(a,b)=>Math.abs(Number(a)-b)<1e-6;
        const xy=['line','area','multi-line','scatter'];
        const points=[r.a,r.b].filter(Boolean);
        const related=node=>(node.closest('[data-va-rel-operand]')?.dataset.vaRelOperand??'').split(' ').includes(r.key);
        const target=(p)=>{
          if(xy.includes(kind)) return data.find(d=>d.key===`sample-${p.series}-${p.row-1}`);
          if(kind==='slope') return data.find(d=>d.series===p.row-1&&d.rows[0][1]===p.seriesName);
          if(kind==='dot-strip') return data.find(d=>d.series===p.series&&near(d.rows[1][1],p.value)&&(p.x===undefined||near(d.rows[0][1],p.x)));
          if(kind==='part-whole') {
            const cells=data.filter(d=>d.series===p.row-1);
            return p===r.b ? cells.at(-1) : cells[0];
          }
          if(kind==='cell-grid') return data.find(d=>d.key===`cell-${p.row-1}-0`);
          if(kind==='lookup') return data.find(d=>d.key===`${p.row-1}-2`);
          if(kind==='value-table') return data.find(d=>related(d.node)&&d.cell?.[1]===p.row-1&&near(d.rows[0][1],p.value));
          if(kind==='threshold-bars') return data.find(d=>d.name===p.name);
          if(['bar','grouped-bar','stacked-bar'].includes(kind)) return data.find(d=>d.series===p.series&&d.rows.some(row=>row[1]===p.name));
          if(kind==='function-plot') return data.find(d=>d.node.matches('circle')&&d.rows.some(row=>row[0]==='Position'&&row[1]===`(${p.x}, ${p.value})`.replaceAll('-','−')));
          return data.find(d=>d.name===p.name);
        };
        const screen=(node,x,y)=>new DOMPoint(x,y).matrixTransform(node.getScreenCTM());
        const paths=[...el.querySelectorAll('.va-rel-stroke[data-va-relation]')].filter(n=>visible(n)||n.getClientRects().length).filter(n=>n instanceof SVGGeometryElement && !n.closest('.va-rel-detail'));
        const ends=paths.flatMap(n=>[0,n.getTotalLength()].map(a=>n.getPointAtLength(a).matrixTransform(n.getScreenCTM())));
        const chart=paths[0]?.ownerSVGElement;
        const chipDistance=kind==='staged-scene' && r.type==='cause' ? [...el.querySelectorAll('.va-rel-stage-strip [data-va-rel-operand]')].map(n=>{
          const a=n.getBoundingClientRect(), b=el.querySelector('.va-rel-transition .va-rel-label').getBoundingClientRect();
          return Math.hypot(Math.max(a.left-b.right,b.left-a.right,0),Math.max(a.top-b.bottom,b.top-a.bottom,0));
        }) : null;
        const referenceLine=r.type==='reference' && paths[0]?.getBBox();
        const yCaption=chart?.querySelector('.q-axis-title[text-anchor="middle"], .pa-axis-title[text-anchor="middle"]')?.getBoundingClientRect();
        const chip=chart?.querySelector('.va-rel-label rect')?.getBoundingClientRect();
        const collisions=[];
        const lengths=[];
        const members = r.points?.filter(p=>r.type!=='exclude'||p.excluded) ?? points;
        const operands = new Set(members.map(target));
        for (const stroke of el.querySelectorAll('.va-rel-stroke, [data-va-rel-leader], [data-va-rel-end]')) {
          if (!(stroke instanceof SVGGeometryElement) || !stroke.getClientRects().length) continue;
          const svg=stroke.ownerSVGElement, matrix=stroke.getScreenCTM(), len=stroke.getTotalLength();
          if (!matrix || !len) continue;
          const isLeader=stroke.hasAttribute('data-va-rel-leader');
          const count=Math.max(1,Math.ceil(len*Math.max(Math.hypot(matrix.a,matrix.b),Math.hypot(matrix.c,matrix.d))*2));
          const samples=Array.from({length:count+1},(_,i)=>stroke.getPointAtLength(len*i/count).matrixTransform(matrix));
          if (isLeader) lengths.push(samples.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-samples[i].x,p.y-samples[i].y),0));
          for (const text of [...svg.querySelectorAll('text, foreignObject bdi, foreignObject .ring-label')]) {
            if (!visible(text)) continue;
            const box=text.getBoundingClientRect();
            if (samples.some(({x,y})=>x>box.left+.4&&x<box.right-.4&&y>box.top+.4&&y<box.bottom-.4)) collisions.push(`text: ${text.textContent}`);
          }
          const markGeometry=new Set(data.filter(d=>d.node.ownerSVGElement===svg && !operands.has(d) && !related(d.node) &&
            !(kind==='cell-grid'&&members.some(p=>d.cell?.[1]===p.row-1)) &&
            !(kind==='part-whole'&&members.some(p=>p.row-1===d.series))).map(d=>d.node));
          // Axes are not data, but a label leader must not read as an axis tick.
          if (isLeader && ['line','multi-line','function-plot','coordinate-plane','slope'].includes(kind)) {
            for (const node of svg.querySelectorAll('.q-axis,.va-axis path,.q-trace,.pa-mark')) markGeometry.add(node);
          }
          for (const node of markGeometry) {
            if (!(node instanceof SVGGeometryElement) || node.contains(stroke)) continue;
            // The secant may meet its own source curve at the operands.
            if (!isLeader && node.hasAttribute('data-va-trace')) continue;
            const bounds=node.getBoundingClientRect(), inverse=node.getScreenCTM().inverse(), style=getComputedStyle(node);
            const context=node.hasAttribute('data-va-region-highlight');
            const anchors=points.map(target).filter(d=>d?.node.ownerSVGElement===svg&&Number.isFinite(d.x)).map(d=>screen(svg,d.x,d.y));
            const hit=samples.slice(1,-1).some(p=>{
              if (p.x<bounds.left-2||p.x>bounds.right+2||p.y<bounds.top-2||p.y>bounds.bottom+2) return false;
              const q=p.matrixTransform(inverse);
              if (!isLeader && kind==='coordinate-plane' && node.matches('.pa-mark') && anchors.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<3)) return false;
              return (!context && style.fill!=='none' && node.isPointInFill(q)) || (style.stroke!=='none' && node.isPointInStroke(q));
            });
            if (hit) {
              const d=data.find(d=>d.node===node);
              collisions.push(`${isLeader?'leader':'stroke'} × ${node.getAttribute('class')??node.tagName} ${d?.name??''} ${d?.rows?.slice(0,2).map(r=>r[1]).join('/')??''}`);
            }
          }
        }
        const results=points.map(p=>{
          const d=target(p);
          if(!d) return {missing:p.name};
          const box=d.node.getBoundingClientRect();
          const point=d.node.ownerSVGElement&&Number.isFinite(d.x) ? screen(d.node.ownerSVGElement,d.x,d.y) : null;
          const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
          const radius=d.node.matches('circle,.q-dot-mark') ? Math.max(box.width,box.height)/2 : 0;
          const nearest=ends.length && point ? Math.min(...ends.map(q=>radius ? Math.max(0,dist(q,point)-radius) :
            Math.hypot(Math.max(box.left-q.x,0,q.x-box.right),Math.max(box.top-q.y,0,q.y-box.bottom)))) : null;
          return {name:d.name,key:d.key,distance:nearest,related:related(d.node),x:point&&radius?point.x:box.left+box.width/2,y:point&&radius?point.y:box.top+box.height/2};
        });
        return {results,chipDistance,referenceWidth:referenceLine?.width,collisions:[...new Set(collisions)],lengths,captionClear:!yCaption||!chip||chip.bottom<=yCaption.top+1,hasOutline:!!el.querySelector('[data-va-rel-operand]'),type:r.type};
      },kind);
      assert.ok(measured.lengths.every(n=>n<=120.01),`${name}: leader length ${Math.max(...measured.lengths).toFixed(1)} CSS px`);
      assert.deepEqual(measured.collisions,[],`${name}: relation crosses text or unrelated paint (${measured.collisions.join(', ')})`);
      if (measured.chipDistance) assert.ok(measured.chipDistance.every(d=>d<=24),`${name}: cause label is too far from its stages`);
      if (measured.type==='reference') assert.ok(measured.referenceWidth>100,`${name}: missing reference rule across the scale`);
      assert.ok(measured.captionClear,`${name}: chip is under or on the axis title`);
      for (const point of measured.results) {
        assert.ok(!point.missing,`${name}: missing operand ${point.missing}`);
        if (point.distance!==null) {
          // Ring strokes sit just outside point paint; terminal ticks on the
          // other forms touch the painted point, block, or segment edge.
          const limit=['line','area','scatter','multi-line'].includes(kind)?4:2;
          assert.ok(point.distance<=limit,`${name}: ${point.name} is ${point.distance.toFixed(1)}px from the relation`);
        } else if(measured.hasOutline) assert.ok(point.related,`${name}: ${point.name} is not marked`);
        await page.mouse.move(point.x,point.y);
        const active=await figure.locator('[data-va-focused]').evaluateAll(nodes=>nodes.map(node=>JSON.parse(node.dataset.vaDatum??node.dataset.vaPartDatum)));
        assert.ok(active.some(r=>!r.relationMark&&r.name===point.name&&(point.key==null||r.key===point.key)),`${name}: ${point.name} did not win at its centre`);
      }
    } catch(error) { failures.push(error.message); }
    assert.deepEqual(failures,[]);
    for (const level of ['introductory','advanced']) {
      const figure=page.locator(`#kind-coordinate-plane [data-level="${level}"] figure`);
      const distances=await figure.locator('polyline[data-va-relation="slope"]:visible').first().evaluate(line=>{
        const m=line.getScreenCTM(), path=JSON.parse(line.dataset.vaDatum).route.map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
        const endpoints=[...line.ownerSVGElement.querySelectorAll('circle[data-va-datum]')].slice(0,2).map(c=>new DOMPoint(+c.getAttribute('cx'),+c.getAttribute('cy')).matrixTransform(c.getScreenCTM()));
        const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
        const radius=line.ownerSVGElement.querySelector('circle[data-va-datum]').r.baseVal.value*Math.hypot(m.a,m.b);
        return [distance(path[0],endpoints[0])-radius,distance(path.at(-1),endpoints[1])-radius,Math.abs(endpoints[0].y-path[1].y)];
      });
      assert.ok(distances.slice(0,2).every(d=>d<=2),`${level}: secant does not touch both operands`);
      assert.ok(distances[2]>=6&&distances[2]<=10,`${level}: zero secant is not offset (${distances[2]} px)`);
    }
  } finally { await browser.close(); }
});
