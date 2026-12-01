import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { mount } from '../../src/catalog/lib/inspect.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);

for (const [width,height] of [[1200,800],[390,844]]) {
  test(`every atlas specimen keeps its readout off the active mark at ${width} × ${height}`, {skip:!playwright,timeout:180_000}, async () => {
    const {chromium} = await import(pathToFileURL(playwright).href);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:2,offline:true});
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]', {timeout:60_000});
      await page.evaluate(()=>document.fonts.ready);
      const result = await page.evaluate(() => {
        // The final atlas card needs scroll room to put each of its panels at
        // the top of a viewport; this does not change any figure geometry.
        document.body.style.paddingBottom = `${innerHeight}px`;
        const issues = [];
        let inspected = 0, specimens = 0, staticViews = 0, floated = 0, inFlow = 0;
        const rect = el => el.getBoundingClientRect();
        const visible = el => el.checkVisibility() && !el.closest('details:not([open])');
        const overlap = (a,b,pad) => a.right>b.left-pad && a.left<b.right+pad && a.bottom>b.top-pad && a.top<b.bottom+pad;
        const move = (hit,x,y) => hit.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,pointerType:'mouse',bubbles:true}));
        const viewportTop = Math.max(0,rect(document.querySelector('.family-nav')).height);
        for (const spec of document.querySelectorAll('.specimen[data-level] > figure')) {
          specimens++;
          const visual = spec.querySelector('.va-visual');
          const hosts = [...visual.querySelectorAll('[data-va-inspection]:has(> .va-inspect-readout:not([hidden]))')].filter(visible);
          if (!hosts.length) { staticViews++; continue; }
          for (const host of hosts) {
            const name = `${visual.dataset.vaKind}/${spec.parentElement.dataset.level}`;
            const row = host.querySelector(':scope > .va-inspect-readout');
            const panel = row.firstElementChild;
            const status = panel.querySelector('[role=status]');
            const candidates = [...host.querySelectorAll('[data-va-datum],[data-va-part-datum]')].filter(el=>visible(el) && el.closest('[data-va-inspection]')===host);
            for (const at of [Math.max(56,viewportTop+1), innerHeight/2, innerHeight-58]) {
              let found = false;
              for (const mark of candidates) {
                host.dispatchEvent(new PointerEvent('pointerleave'));
                const previous = rect(spec).height, reserved=rect(row).height;
                const record = JSON.parse(mark.dataset.vaDatum ?? mark.dataset.vaPartDatum);
                const svg = mark.ownerSVGElement;
                const centre = () => {
                  if (svg?.hasAttribute('data-va-projected') || (svg && (record.route || record.geometry==='stroke'))) {
                    const [x,y] = (mark.dataset.vaAnchor?.split(' ').map(Number)) ?? [record.x,record.y];
                    return new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
                  }
                  const r=rect(mark); return {x:r.left+r.width/2,y:r.top+r.height/2};
                };
                if (!found && centre().x < 1) continue;
                mark.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
                scrollBy({top:centre().y-at,behavior:'instant'});
                const {x,y}=centre();
                if (Math.abs(y-at)>1 || x<1 || x>=innerWidth) continue;
                const target=document.elementFromPoint(x,y);
                if (target?.closest('.va-inspect-panel') || panel.hasAttribute('data-va-edge')) {
                  issues.push(`${name}@${at}: dock intercepts an idle mark`); break;
                }
                if (!target || !host.contains(target)) continue;
                const hitRecord=target.closest('[data-va-datum],[data-va-part-datum],[data-va-link]');
                const key=String(record.key??'');
                const exact=mark.contains(target) || (key && hitRecord?.dataset.vaLink===key) || target.closest('canvas') ||
                  (svg && !svg.closest('[data-va-inspect-lane]') && !host.hasAttribute('data-va-direct') && target.closest('svg')===svg);
                if (!exact && !record.route) continue;
                const yBefore=scrollY;
                move(target,x,y);
                const active=host.querySelector('[data-va-focused]');
                if (!active || (active!==mark && !record.route)) continue;
                const box=rect(panel);
                const rings=[...host.querySelectorAll('.va-inspect-ring')];
                if (!(status.textContent && box.top>=viewportTop-.5 && box.bottom<=innerHeight+.5 && box.left>=-.5 && box.right<=innerWidth+.5 &&
                    status.scrollWidth<=status.clientWidth+1 && status.scrollHeight<=status.clientHeight+1 && getComputedStyle(panel).pointerEvents==='none')) continue;
                if (rings.length ? rings.some(r=>overlap(box,rect(r),1)) : overlap(box,rect(active),4)) continue;
                const growth=rect(spec).height-previous;
                const bandGrowth=rect(row).height-reserved;
                if (document.elementFromPoint(x,y)!==target || scrollY!==yBefore || Math.abs(growth-bandGrowth)>.5 ||
                    (panel.hasAttribute('data-va-edge') && Math.abs(growth)>.5)) {
                  issues.push(`${name}@${at}: hover moved a hit target or changed layout outside the readout band`); break;
                }
                panel.hasAttribute('data-va-edge') ? floated++ : inFlow++;
                found = true;
                inspected++;
                break;
              }
              if (!found) issues.push(`${name}@${at}: no painted target with a complete, separated readout`);
            }
            host.dispatchEvent(new PointerEvent('pointerleave'));
          }
        }
        return {issues, inspected, specimens, staticViews, floated, inFlow};
      });
      assert.ok(result.specimens>=160 && result.inspected>400 && result.floated>0 && result.inFlow>0, JSON.stringify(result));
      assert.deepEqual(result.issues, []);
    } finally { await browser.close(); }
  });
}

test('a long touch reading stays complete and moves between the frame edges on scroll', {skip:!playwright,timeout:30_000}, async () => {
  const {chromium} = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,offline:true});
    const css = await readFile(new URL('../../src/catalog/frame.css', import.meta.url),'utf8');
    const note = 'A long explanation stays complete, even when the reading takes more than three lines. '.repeat(6).trim();
    await page.setContent(`<!doctype html><style>${css} body{margin:0}.va-visual{background:var(--va-paper-2)} [data-va-plot]{height:1600px;padding-top:760px;box-sizing:border-box} .test-mark{height:30px;background:blue}</style><figure class="va-frame"><div class="va-visual"><div data-va-inspection><div data-va-plot="dom"><div class="test-mark" data-va-datum='${JSON.stringify({name:'Test sample',rows:[['',note]],readoutOnly:true})}'></div></div></div></div></figure>`);
    await page.addScriptTag({content:`(${mount.toString()})(document.querySelector('.va-visual'));`});
    const read = () => page.locator('.va-inspect-panel').evaluate(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom, edge:el.dataset.vaEdge,
      reading:el.querySelector('[role=status]').textContent,height:el.closest('figure').offsetHeight, mark:document.querySelector('.test-mark').getBoundingClientRect().toJSON(), y:scrollY}));
    const before=await read();
    assert.equal(before.edge,undefined);
    await page.touchscreen.tap(before.mark.x+before.mark.width/2,before.mark.y+before.mark.height/2);
    const after=await read();
    assert.equal(after.reading,`Test sample · ${note}`);
    assert.equal(after.height,before.height);
    assert.equal(after.y,before.y);
    assert.equal(after.edge,'top',JSON.stringify(after));
    assert.ok(after.top>=0 && after.bottom < after.mark.top);
    await page.evaluate(()=>scrollBy(0,700));
    await page.waitForSelector('.va-inspect-panel[data-va-edge="bottom"]');
    const scrolled=await read();
    assert.equal(scrolled.reading,after.reading);
    assert.ok(scrolled.top>scrolled.mark.bottom && scrolled.bottom<=844);
    const host=page.locator('[data-va-inspection]');
    await host.evaluate(el=>el.focus({preventScroll:true}));
    await page.keyboard.press('Escape');
    assert.equal((await read()).edge,undefined);
    await page.keyboard.press('Home');
    assert.equal((await read()).reading,after.reading);
  } finally { await browser.close(); }
});
