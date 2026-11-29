/** Bridge SVG click regions to the visible, native keyboard disclosures.
 * Pass the SVG root and this image's key, as rendered by annotations.mjs.
 * Mount after insertion (and again after replacing the SVG during reflow). */
export function mountAnnotationHotspots(overlay, key) {
  const notes = new Map([...key.querySelectorAll('details[data-hotspot-note]')].map(note => [note.dataset.hotspotNote, note]));
  const cleanup = [];
  for (const note of notes.values()) {
    const exclusive = () => {
      if (note.open) for (const other of notes.values()) if (other !== note) other.open = false;
    };
    note.addEventListener('toggle', exclusive);
    cleanup.push(() => note.removeEventListener('toggle', exclusive));
  }
  for (const target of overlay.querySelectorAll('[data-hotspot]')) {
    const note = notes.get(target.dataset.hotspot), summary = note?.querySelector('summary');
    if (!summary) continue;
    const open = () => { note.open = !note.open; summary.focus(); };
    target.style.pointerEvents = 'all';
    target.style.cursor = 'pointer';
    target.addEventListener('click', open);
    cleanup.push(() => {
      target.removeEventListener('click', open);
      target.style.removeProperty('pointer-events');
      target.style.removeProperty('cursor');
    });
  }
  return () => cleanup.forEach(remove => remove());
}
