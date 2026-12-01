import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { catalog } from '../../src/catalog/index.mjs';

const playwright = process.env.PLAYWRIGHT_MODULE;
const atlas = new URL('../../examples/catalog-atlas/index.html', import.meta.url);
const overlapExceptions = {};

export async function checkFamily(family) {
  const { chromium } = await import(pathToFileURL(playwright).href);
  const browser = await chromium.launch();
  const issues = [];
  // The bar acts as a common style reference across independently timed files.
  const kinds = catalog.kinds.filter(k => k.family === family || k.id === 'bar');
  let signature;
  try {
    for (const width of [1200, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 2000 }, deviceScaleFactor: 2, offline: true });
      page.on('pageerror', error => issues.push(`${width}: ${error.message}`));
      await page.goto(atlas.href);
      await page.waitForSelector('#atlas[data-ready]', {state:'attached', timeout:60_000});
      await page.addStyleTag({ content: '.family-nav { position: static !important; }' });
      await page.evaluate(() => document.fonts.ready);
      for (const { id } of kinds) {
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
              const b=rect(row), host=row.closest('[data-va-inspection]'), visual=host.closest('.va-control-panel') ?? row.closest('.va-probe-inner, .va-visual') ?? host;
              const {paddingLeft,paddingRight}=getComputedStyle(visual);
              if (Math.abs(b.height - 35)>.2) issues.push(`${specimen}: incorrect readout reserve`);
              if (getComputedStyle(row).position !== 'relative' || row.firstElementChild.hasAttribute('data-va-edge')) issues.push(`${specimen}: idle readout is not in flow`);
              if (Math.abs(rect(visual).left + visual.clientLeft+parseFloat(paddingLeft)-b.left)>1 || Math.abs(visual.clientWidth-parseFloat(paddingLeft)-parseFloat(paddingRight)-b.width)>1) issues.push(`${specimen}: inconsistent readout width`);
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
              const scroller = el.closest('.va-live-strip, .p-strip-scroll');
              const scrolledOut = scroller && (x < rect(scroller).left || x > rect(scroller).right || y < rect(scroller).top || y > rect(scroller).bottom);
              if (scrolledOut || y < 4 || y > innerHeight-160 || x < 4 || x > innerWidth-4) { el.scrollIntoView({block:'center',inline:'center'}); [x,y] = center(); }
              const { name } = data;
              const original = rect(el);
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
                const soft = ring.hasAttribute('data-va-soft-ring');
                const region = ring.dataset.vaRegionHighlight;
                if (soft ? style.strokeDasharray!=='none' || Number(style.opacity)>=.5 || ink<2 :
                  Math.abs(ink-(edge?1.25:region?3.5:2))>.08 || style.stroke!==(region==='set' ? 'rgb(43, 48, 58)' : 'rgb(29, 78, 216)')) issues.push(`${specimen}: inconsistent SVG ring`);
              }
              if (status.scrollWidth > status.clientWidth+1 || status.scrollHeight > status.clientHeight+1) issues.push(`${specimen}: ${name}: truncated reading`);
              const after=rect(el);
              if (['x','y','width','height'].some(k=>Math.abs(after[k]-original[k])>.25)) issues.push(`${specimen}: inspection moved the mark by ${after.x-original.x}, ${after.y-original.y} px`);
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
}
