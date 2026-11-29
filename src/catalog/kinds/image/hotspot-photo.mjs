import { annotationSchema, compilePhoto, renderPhoto } from '../../lib/image/media.mjs';
import { imageStyles } from '../../lib/image/styles.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'hotspot-photo';
export const schema = annotationSchema(true);
export const compile = (fields, ctx) => compilePhoto(fields, ctx, true);
export const render = (spec, ctx) => renderPhoto(spec, ctx, true);
export const fallback = ({ annotations, ...fields }) => ({ ...fields, annotations: annotations.map(mark => ({ ...mark, type: 'callout' })) });
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export function mount(root) {
  const notes = [...root.querySelectorAll('details[data-hotspot-note]')];
  const targets = [...root.querySelectorAll('svg [data-hotspot]')];
  const original = notes.map(note => ({ open: note.open, name: note.getAttribute('name') }));
  const byOrdinal = new Map(notes.map(note => [note.dataset.hotspotNote, note]));
  const names = new Set([...root.getRootNode().querySelectorAll('details[name]')].map(note => note.getAttribute('name')));
  let index = 1;
  while (names.has(`va-photo-hotspots-${index}`)) index++;
  const group = `va-photo-hotspots-${index}`;
  function exclusive(event) {
    if (event.target.open) for (const note of notes) if (note !== event.target) note.open = false;
  }
  function select(event) {
    const note = byOrdinal.get(event.currentTarget.dataset.hotspot);
    if (note) { note.open = !note.open; exclusive({ target: note }); note.querySelector('summary').focus(); }
  }
  for (const note of notes) {
    note.setAttribute('name', group); // Native synchronous exclusivity where supported.
    note.addEventListener('toggle', exclusive);
  }
  for (const target of targets) {
    target.style.pointerEvents = 'all'; target.style.cursor = 'pointer';
    target.addEventListener('click', select);
  }
  return () => {
    for (const note of notes) { note.removeEventListener('toggle', exclusive); note.removeAttribute('name'); }
    notes.forEach((note, i) => {
      if (original[i].name !== null) note.setAttribute('name', original[i].name);
      note.open = original[i].open;
    });
    for (const target of targets) {
      target.removeEventListener('click', select);
      target.style.removeProperty('pointer-events'); target.style.removeProperty('cursor');
    }
  };
}
