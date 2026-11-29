import { imageFramesSchema, compileFrames } from '../../lib/image/media.mjs';
import { imageStyles, renderFrames } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'before-after';
export const schema = imageFramesSchema(2, 2);
export const compile = (fields, ctx) => compileFrames(fields, ctx, true);
export const render = (spec, ctx) => renderFrames(spec, ctx, 'compare');
export const fallback = fields => fields;
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export function mount(root, spec) {
  const strip = root.querySelector('[data-img-static]');
  const view = root.querySelector('[data-img-compare]');
  const slider = view?.querySelector('input');
  const drag = view?.querySelector('[data-img-drag]');
  const output = view?.querySelector('output');
  if (!strip || !view || !slider || !output) throw new TypeError('Missing before/after controls.');
  const [first, second] = spec.frames;
  function reveal() {
    const n = slider.valueAsNumber;
    view.style.setProperty('--va-img-position', `${n}%`);
    output.textContent = `${n}%`;
    slider.setAttribute('aria-valuetext', `${n}% ${first.label}, ${100 - n}% ${second.label}`);
  }
  reveal();
  view.hidden = false; strip.hidden = true;
  let pointer;
  function move(e) {
    if (pointer !== e.pointerId) return;
    const {left,width} = drag.getBoundingClientRect();
    slider.value = String(Math.round(100 * Math.max(0, Math.min(1, (e.clientX-left)/width))));
    reveal();
  }
  function down(e) {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    drag.setPointerCapture(pointer);
    if (e.pointerType === 'mouse') move(e);
  }
  function up(e) {
    if (e.type === 'pointerup' && e.pointerType !== 'mouse') move(e);
    if (pointer === e.pointerId) pointer = undefined;
  }
  slider.addEventListener('input', reveal);
  drag.addEventListener('pointerdown', down);
  drag.addEventListener('pointermove', move);
  drag.addEventListener('pointerup', up);
  drag.addEventListener('lostpointercapture', up);
  return () => {
    slider.removeEventListener('input', reveal);
    drag.removeEventListener('pointerdown', down);
    drag.removeEventListener('pointermove', move);
    drag.removeEventListener('pointerup', up);
    drag.removeEventListener('lostpointercapture', up);
    view.hidden = true; strip.hidden = false;
    slider.value = '50'; output.textContent = '50%';
    slider.removeAttribute('aria-valuetext'); view.style.removeProperty('--va-img-position');
  };
}
