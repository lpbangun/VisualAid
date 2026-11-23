(() => {
  const config = document.querySelector('#data');
  if (!config) return;
  const { spec, revised, slotId } = JSON.parse(config.textContent);
  const slot = document.querySelector('.host-slot');
  const feedback = document.querySelector('#follow-up');
  const container = document.querySelector('#explainer');
  const key = `visualaid:local-notebook:${slotId}:${spec.key}`;
  let aid;
  let alternate = false;
  const storage = {
    load() { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    save(s) { try { localStorage.setItem(key, JSON.stringify(s)); } catch { /* this host may be read-only */ } },
  };
  function insert(input, state) {
    aid?.destroy();
    aid = globalThis.VisualAidExplainerV1.mount(container, input, {
      state, extensions: [globalThis.CostGapV1], onState: storage.save,
      onEvent(event) {
        // Explicit handoff to the host. No inference, transport, or logging of private text.
        if (event.type !== 'follow-up') return;
        const parameters = input.parameters.map(p => `${p.label}: ${p.kind === 'select' ? p.options.find(o => o.value === event.parameters[p.id]).label : `${event.parameters[p.id]} ${p.unit}`}`).join(' · ');
        feedback.hidden = false;
        feedback.textContent = `Follow-up context prepared locally${parameters ? ` — ${parameters}` : ''}. Nothing sent.`;
      },
    });
  }
  slot.addEventListener('toggle', () => { if (slot.open && !aid) insert(spec, storage.load()); });
  document.querySelector('#revise')?.addEventListener('click', () => {
    if (!aid) return;
    alternate = !alternate;
    insert(alternate ? revised : spec, aid.snapshot());
    feedback.hidden = false; feedback.textContent = 'Layout changed. Your prediction, explanation, and controls were kept.';
  });
})();
