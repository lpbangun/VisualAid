/* The two fixture hosts own display. Only Field notes uses local practice storage. */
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
  const reader = document.querySelector('[data-al-reader]');
  if (!reader) return;
  const consent = reader.querySelector('[data-al-consent]');
  const view = reader.querySelector('[data-al-view]');
  const status = reader.querySelector('[data-al-state]');
  const withhold = reader.querySelector('[data-al-withhold]');
  const reach = reader.querySelector('[data-al-reach]');
  function refresh() {
    const route = consent.checked ? 'granted' : 'denied';
    view.replaceChildren(reader.querySelector(`template[data-al-route="${route}"]`).content.cloneNode(true));
    reach.disabled = !view.querySelector('.al-offer');
    status.textContent = reach.disabled ? 'No aid available for this case. Continue with the released text.' : 'The host hasn’t offered an aid.';
  }
  consent.checked = false;
  consent.disabled = false;
  reader.querySelector('.al-actions').hidden = false;
  refresh();
  consent.addEventListener('change', refresh);
  reach.addEventListener('click', () => {
    view.querySelector('.al-offer').hidden = false;
    status.textContent = 'The host offered optional support at this block. Open it if you want.';
  });
  withhold.addEventListener('click', () => {
    const offer = view.querySelector('.al-offer');
    if (offer) { offer.open = false; offer.hidden = true; }
    status.textContent = 'Continuing with the released text. No aid shown.';
  });
})();
