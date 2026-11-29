import { imageFramesSchema, compileFrames, renderFrames } from '../../lib/image/media.mjs';
import { imageStyles } from '../../lib/image/styles.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'before-after';
export const schema = imageFramesSchema(2, 2);
export const compile = (fields, ctx) => compileFrames(fields, ctx, true);
export const render = (spec, ctx) => renderFrames(spec, ctx, 'compare');
export const fallback = fields => fields;
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export function mount(root, spec) {
  const strip = root.querySelector('[data-img-strip]');
  const view = root.querySelector('[data-img-compare]');
  const slider = view?.querySelector('input');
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
  slider.addEventListener('input', reveal);
  return () => {
    slider.removeEventListener('input', reveal);
    view.hidden = true; strip.hidden = false;
    slider.value = '50'; output.textContent = '50%';
    slider.removeAttribute('aria-valuetext'); view.style.removeProperty('--va-img-position');
  };
}
