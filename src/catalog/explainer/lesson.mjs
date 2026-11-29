import { renderBlock } from '../frame.mjs';
import { escape as e } from '../drawing.mjs';
import { stages } from './stages/index.mjs';
import { link } from './stages/ui.mjs';

const number = n => String(n).padStart(2, '0');
function prose(spec, step, row, rowIndex) {
  let from = 0, html = '';
  for (const { target, term, start } of step.links.filter(l => l.row === rowIndex)) {
    html += e(row.text.slice(from, start)) + (spec.interactive ? link(target, e(term)) : `<strong>${e(term)}</strong>`);
    from = start + term.length;
  }
  const citations = row.sources.map(id => `<sup><a href="#${e(spec.id)}-source-${e(id)}" aria-label="Source ${spec.refs.findIndex(r => r.id === id) + 1}">${spec.refs.findIndex(r => r.id === id) + 1}</a></sup>`).join('');
  const tail = row.text.slice(from);
  const trailing = tail.match(/\S+$/)?.[0];
  return trailing && citations ? `<p>${html}${e(tail.slice(0, -trailing.length))}<span class="gx-cited">${e(trailing)}${citations}</span></p>` :
    `<p>${html}${e(tail)}${citations}</p>`;
}
function stageFigure(spec, step) {
  const stage = stages[step.stage];
  const html = stage.render(spec.models, spec.defaults).html;
  const altAt = html.indexOf('<details class="gx-alt">');
  return `<figure class="va-frame gx-figure${spec.visual ? '' : ' gx-words'}${spec.interactive ? '' : ' gx-inert'}" data-va-hue="${stage.hue}" data-stage="${step.stage}" aria-labelledby="${spec.id}-${step.id}-title">
    <figcaption><strong class="va-caption">${e(step.title)}</strong></figcaption>
    <div class="va-family"><span aria-hidden="true">${stage.glyph}</span> ${stage.family}</div>
    <div class="va-visual gx-stage" data-va-hue="blue">${html.slice(0,altAt)}</div>
    ${html.slice(altAt).replace('<details class="gx-alt">', `<details class="gx-alt"${spec.visual ? '' : ' open'}>`)}
  </figure>`;
}
export function renderLesson(spec, { staticView = false, child } = {}) {
  const prefix = `${spec.id}-step-`;
  const count = spec.steps.length;
  const nav = spec.steps.map((s, i) => `<a href="#${e(prefix + s.id)}" aria-label="Step ${i + 1}: ${e(s.title)}" data-nav-title="${e(s.title)}"${!i ? ' aria-current="step"' : ''}>${number(i + 1)}</a>`).join('');
  return `<article class="gx-lesson va-controls${staticView ? ' gx-static' : ''}" data-guided-lesson="${e(spec.id)}">
    <header class="gx-hero"><p class="gx-kicker"><span></span> VisualAid / Interactive notebook</p><h1>${e(spec.title)}</h1><p>${e(spec.objective)}</p></header>
    <nav class="gx-progress" aria-label="Lesson steps"><div><span class="gx-position">Step <b>01</b> / ${number(count)}</span><span class="gx-progress-title">${e(spec.steps[0].title)}</span></div><div class="gx-index">${nav}<span class="gx-nav-tip" aria-hidden="true" hidden></span></div></nav>
    ${spec.steps.map((step, i) => {
      const stage = stages[step.stage];
      const figures = step.stage ? stageFigure(spec, step) : `<div class="gx-native" data-figure-link="figure" data-catalog-slot="${e(step.id)}">
        ${child ? child(step.id) : `<figure class="gx-figure gx-native-fallback"><figcaption>${e(step.caption)}</figcaption>${step.alt.map(renderBlock).join('')}</figure>`}</div>`;
      return `<section class="gx-step" id="${e(prefix + step.id)}" data-step="${e(step.id)}" aria-labelledby="${spec.id}-${step.id}-title" data-va-hue="${stage?.hue ?? 'green'}">
        <div class="gx-copy"><p class="gx-kicker"><span></span> Step ${number(i + 1)}</p><h2 id="${spec.id}-${step.id}-title" tabindex="-1">${e(step.title)}</h2>
        ${step.prose.map((row, j) => prose(staticView ? { ...spec, interactive: false } : spec, step, row, j)).join('')}<aside class="gx-try"><span>Try it</span><p>${e(step.prompt)}</p></aside></div>
        <div class="gx-figure-column">${figures}</div></section>`;
    }).join('')}
    <footer class="gx-sources"><p class="gx-kicker"><span></span> Source notes</p><h2>What the figures are based on</h2><ol>${spec.refs.map(r => `<li id="${e(spec.id)}-source-${e(r.id)}" tabindex="-1"><strong>${e(r.label)}</strong> · ${e(r.locator)} · ${e(r.revision)}</li>`).join('')}</ol><a href="#${e(prefix + spec.steps[0].id)}">Back to step 01 ↑</a></footer>
  </article>`;
}

function connect(section, signal) {
  const copy = section.querySelector('.gx-copy');
  const find = el => el?.closest?.('[data-link], [data-figure-link]');
  const links = () => Array.from(section.querySelectorAll('[data-link], [data-figure-link]'));
  let hover = null, focus = null, pinned = null;
  const key = el => el?.dataset.link ?? el?.dataset.figureLink;
  const refresh = () => {
    if (hover && !section.contains(hover)) hover = null;
    if (focus && !section.contains(focus)) focus = null;
    const src = hover ?? focus;
    const active = key(src) ?? pinned;
    for (const el of links()) {
      const match = !!active && key(el) === active;
      el.classList.toggle('gx-linked', match);
      if (el.matches('button[data-link]')) el.setAttribute('aria-pressed', String(pinned === key(el)));
    }
  };
  section.addEventListener('pointerover', ev => { if (ev.pointerType !== 'touch') { hover = find(ev.target); refresh(); } }, { signal });
  section.addEventListener('pointerout', ev => { if (ev.pointerType !== 'touch') { hover = section.contains(ev.relatedTarget) ? find(ev.relatedTarget) : null; refresh(); } }, { signal });
  section.addEventListener('focusin', ev => { focus = find(ev.target); refresh(); }, { signal });
  section.addEventListener('focusout', ev => { focus = section.contains(ev.relatedTarget) ? find(ev.relatedTarget) : null; refresh(); }, { signal });
  section.addEventListener('click', ev => {
    const el = ev.target.closest('button[data-link]');
    if (el) { pinned = pinned === key(el) ? null : key(el); refresh(); }
  }, { signal });
  section.addEventListener('keydown', ev => { if (ev.key === 'Escape') { hover = focus = pinned = null; refresh(); } }, { signal });
  // Make the catalog fallback focusable for whole-figure correspondence, not every mark.
  const found = section.querySelector('[data-figure-link]');
  if (found && copy.querySelector('[data-link="figure"]')) found.tabIndex = 0;
  return refresh;
}

export function mountLesson(root, spec, { mountChild, childError = console.error } = {}) {
  const abort = new AbortController(), { signal } = abort;
  const cleanup = [], children = [];
  const subscribers = new Set();
  let state = structuredClone(spec.defaults), scheduled = 0;
  const sections = [...root.querySelectorAll('[data-step]')];
  const subscribe = () => {
    if (scheduled) return;
    scheduled = requestAnimationFrame(() => { scheduled = 0; subscribers.forEach(fn => fn()); });
  };
  const set = patch => {
    if (Object.keys(patch).every(k => patch[k] === state[k])) return;
    if (('x' in patch && patch.x !== state.x) || ('y' in patch && patch.y !== state.y)) patch = { ...patch, walk: [] };
    state = { ...state, ...patch }; subscribe();
  };
  const load = spec.steps.map(async (s, i) => {
    const section = sections[i];
    const highlight = spec.interactive ? connect(section, signal) : () => {};
    if (s.stage) {
      if (!spec.visual) section.querySelector('details').open = true;
      if (spec.interactive) cleanup.push(stages[s.stage].mount(section.querySelector('.gx-figure'), spec.models, {
        get state() { return state; }, set, highlight, reducedMotion: !spec.motion,
        subscribe(fn) {
          const keys = stages[s.stage].params;
          let previous = state;
          const notify = () => {
            if (keys.some(k => state[k] !== previous[k])) { previous = state; fn(); }
          };
          subscribers.add(notify);
          return () => subscribers.delete(notify);
        },
      }));
    } else if (s.kind !== 'words' && mountChild) {
      const parent = section.querySelector('[data-catalog-slot]');
      // Keep the bound fallback until the official child has rendered successfully.
      const target = root.ownerDocument.createElement('div');
      parent.append(target);
      try {
        const handle = await mountChild(target, s.id);
        if (signal.aborted) { handle.destroy(); return; }
        children.push(handle);
        parent.querySelector('.gx-native-fallback')?.remove();
        if (spec.interactive && s.kind === 'flow') {
          const marks = target.querySelectorAll('.va-flow > li > .va-step');
          marks.forEach((mark, i) => {
            if (s.links.some(l => l.target === s.parts[i])) { mark.dataset.link = s.parts[i]; mark.tabIndex = 0; }
          });
        }
      } catch (error) { target.remove(); childError(error); }
    }
  });
  let active = -1;
  const nav = root.querySelector('.gx-progress'), navLinks = [...nav.querySelectorAll('a')], tip = nav.querySelector('.gx-nav-tip');
  let hovered = null, focused = null;
  function tooltip() {
    const anchor = hovered ?? focused;
    tip.hidden = !anchor;
    if (anchor) tip.textContent = anchor.dataset.navTitle;
  }
  navLinks.forEach(anchor => {
    anchor.addEventListener('pointerenter', () => { hovered = anchor; tooltip(); }, { signal });
    anchor.addEventListener('pointerleave', () => { hovered = null; tooltip(); }, { signal });
    anchor.addEventListener('focus', () => { focused = anchor; tooltip(); }, { signal });
    anchor.addEventListener('blur', () => { focused = null; tooltip(); }, { signal });
  });
  nav.addEventListener('keydown', ev => { if (ev.key === 'Escape') { hovered = focused = null; tooltip(); } }, { signal });
  let landed = null;
  function progress() {
    const boundary = nav.getBoundingClientRect().bottom + 96;
    let current = 0;
    if (landed && Math.abs(window.scrollY - landed.offset) > 1) landed = null;
    sections.forEach((el, i) => { if (el.getBoundingClientRect().top <= boundary) current = i; });
    if (landed) current = landed.index;
    if (current !== active) {
      navLinks[active]?.removeAttribute('aria-current'); navLinks[current].setAttribute('aria-current', 'step');
      const column = sections[current].querySelector('.gx-figure-column');
      if (active >= 0 && spec.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        column.getAnimations().forEach(anim => anim.cancel());
        column.animate([{ opacity: .35, transform: `translateY(${current > active ? 14 : -14}px)` }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 285, easing: 'cubic-bezier(.2,.65,.3,1)' });
      }
      active = current;
      nav.querySelector('b').textContent = number(current + 1);
      nav.querySelector('.gx-progress-title').textContent = spec.steps[current].title;
    }
  }
  let scrollFrame = 0;
  function scheduleProgress() { if (!scrollFrame) scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; progress(); }); }
  window.addEventListener('scroll', scheduleProgress, { signal, passive: true });
  window.addEventListener('resize', scheduleProgress, { signal });
  navLinks.forEach((el, i) => el.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const section = sections[i];
    hovered = focused = null; tooltip();
    if (location.hash !== el.hash) history.pushState(null, '', el.hash);
    section.scrollIntoView({ block: 'start' });
    landed = { index: i, offset: window.scrollY };
    section.querySelector('h2').focus({ preventScroll: true });
    progress();
  }, { signal }));
  progress();
  return { ready: Promise.all(load), destroy() {
    abort.abort(); cancelAnimationFrame(scrollFrame); cancelAnimationFrame(scheduled);
    root.querySelectorAll('.gx-figure-column').forEach(el => el.getAnimations().forEach(anim => anim.cancel()));
    cleanup.forEach(fn => fn()); children.forEach(h => h.destroy());
  } };
}
