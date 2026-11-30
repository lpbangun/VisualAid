import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { catalog } from '../../src/catalog/index.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);

// Compare painted geometry to the inspector's scale anchors. For numeric XY
// marks also reconstruct the scale independently from the rendered ticks and
// evaluate the raw readings: two mutually displaced anchors must not pass.
// Bars use endpoints and traces use a position on a segment, not a centroid.
test('Quantity and Space use the same positions for data, marks and inspection', { skip: !playwright, timeout: 120_000 }, async () => {
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  try {
    for (const width of [1200, 390]) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 800 }, deviceScaleFactor: 2, offline: true });
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]', { state: 'attached' });
      const kinds = catalog.kinds.filter(k => ['quantity','space'].includes(k.family)).map(k => k.id);
      const result = await page.evaluate(kinds => {
        const failures = [], covered = new Set();
        let independent = 0;
        const xyKinds = ['line','area','multi-line','scatter'];
        const numeric = s => Number(s.replaceAll('−','-'));
        for (const kind of kinds) for (const figure of document.querySelectorAll(`#kind-${kind} .specimen > figure`)) {
          covered.add(kind);
          for (const svg of figure.querySelectorAll('svg[data-va-plot]')) {
            if (!svg.getClientRects().length) continue;
            const matrix = svg.getScreenCTM(), origin = matrix.inverse();
            const toScreen = (x,y,m=matrix) => new DOMPoint(x,y).matrixTransform(m);
            const scales = [...svg.querySelectorAll('.va-axis')].slice(0,2).map((axis,i) => {
              const ticks = [...axis.querySelectorAll('g > text')].map(text => {
                const {x,y} = toScreen(0,0,text.parentElement.getScreenCTM()).matrixTransform(origin);
                return [numeric(text.textContent), i===0 ? x : y];
              });
              if (ticks.length < 2) return null;
              const [[a,u],[b,v]] = ticks;
              return n => u+(v-u)*(n-a)/(b-a);
            });
            for (const el of svg.querySelectorAll('[data-va-datum]')) {
              if (!el.getClientRects().length || el.hasAttribute('hidden')) continue;
              const r = JSON.parse(el.dataset.vaDatum);
              const [ax,ay] = el.dataset.vaAnchor?.split(' ').map(Number) ?? [r.x,r.y];
              const anchor = toScreen(ax,ay);
              const {x,y,width,height} = el.getBBox();
              const screenBounds = el.getBoundingClientRect();
              const measure = (p, q=anchor) => Math.hypot(p.x-q.x,p.y-q.y);
              const fail = msg => failures.push(`${kind} ${figure.parentElement.dataset.level} ${r.name}: ${msg}`);
              const point = el.matches('.q-dot-mark, .im-terminal, circle.pa-mark, path.pa-mark:not([fill="none"]), circle') && r.geometry !== 'fill' && r.geometry !== 'stroke';
              if (point) {
                const center = toScreen(x+width/2,y+height/2,el.getScreenCTM());
                if (measure(center) > .5) fail('point is displaced from its inspection anchor');
                if (xyKinds.includes(kind) && scales[0] && scales[1]) {
                  const expected = toScreen(scales[0](r.rows[0][1]),scales[1](r.rows[1][1]));
                  if (!Number.isFinite(expected.x) || !Number.isFinite(expected.y) || measure(center,expected)>.5) fail('point is displaced from the scale position of its source readings');
                  independent++;
                }
              } else if (kind==='heatmap') {
                if (measure(toScreen(x+width/2,y+height/2,el.getScreenCTM()))>.5) fail('heatmap mark is not at its cell centre');
              } else if (el.hasAttribute('data-va-trace')) {
                const {segments}=JSON.parse(el.dataset.vaTrace);
                const distance=segments.flatMap(part=>part.slice(1).map((b,i)=>{
                  const a=part[i], dx=b[0]-a[0],dy=b[1]-a[1];
                  const t=Math.min(1,Math.max(0,((r.x-a[0])*dx+(r.y-a[1])*dy)/(dx*dx+dy*dy||1)));
                  return measure(toScreen(a[0]+t*dx,a[1]+t*dy));
                }));
                if (Math.min(...distance)>.5) fail('trace anchor is not on a sampled segment');
              } else if (anchor.x<screenBounds.left-.5 || anchor.x>screenBounds.right+.5 || anchor.y<screenBounds.top-.5 || anchor.y>screenBounds.bottom+.5) {
                fail('inspection anchor is outside its mark');
              }
            }
          }
        }
        return { failures, covered:[...covered], independent };
      }, kinds);
      assert.deepEqual(result.covered,kinds);
      assert.ok(result.independent>100, `Only ${result.independent} points reached independent scale checks at ${width}px`);
      assert.deepEqual(result.failures,[],`${width}px: ${result.failures.join('\n')}`);
      await page.close();
    }
  } finally { await browser.close(); }
});
