/* This fixture owns its insertion point and local practice namespace. Not an AL adapter. */
(() => {
  const scope = 'field-notes:anonymous-practice:';
  const store = {
    load: key => JSON.parse(localStorage.getItem(scope + key)),
    save: (key, value) => localStorage.setItem(scope + key, JSON.stringify(value)),
  };
  for (const slot of document.querySelectorAll('.host-slot')) {
    const root = slot.querySelector('.va-root');
    // Not tied to coverage/lesson progress. Opting in merely mounts the aid.
    const show = () => { if (slot.open) globalThis.VisualAidV1.mount(root, store); };
    slot.addEventListener('toggle', show);
    show();
  }
})();
