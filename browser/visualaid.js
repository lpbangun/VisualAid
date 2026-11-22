/* Trusted VisualAid v1 browser runtime. No eval, network, storage ownership or grading. */
(() => {
  'use strict';
  const choices = new Set(['higher', 'lower', 'equal']);
  const mounted = new WeakMap();
  const empty = () => ({ version: 1, action: 'draft', choice: '', reason: '' });
  function checked(v) {
    return v && v.version === 1 && ['draft', 'predicted', 'skipped'].includes(v.action) &&
      (v.choice === '' || choices.has(v.choice)) && typeof v.reason === 'string' && v.reason.length <= 500 &&
      (v.action !== 'predicted' || choices.has(v.choice) && !!v.reason.trim())
      ? { version: 1, action: v.action, choice: v.choice, reason: v.reason } : empty();
  }
  function mount(root, store) {
    if (mounted.has(root)) return mounted.get(root);
    const ui = root.querySelector('[data-va-predict]');
    const key = root.dataset.vaAttempt;
    if (!ui || !/^visualaid-v1-[a-f0-9]{64}$/.test(key ?? '')) return () => {};
    const form = ui.querySelector('form');
    const feedback = ui.querySelector('.va-feedback');
    const status = ui.querySelector('[data-va-status]');
    const reason = form.querySelector('textarea');
    const current = () => form.querySelector('input:checked')?.value ?? '';
    const rows = new Map([...root.querySelectorAll('[data-va-row]')].map(row => [row.dataset.vaRow, row]));
    const a = rows.get(ui.dataset.from), b = rows.get(ui.dataset.to);
    if (!a || !b) return () => {};
    const x = Number(a.cells[1].textContent), y = Number(b.cells[1].textContent);
    const verifiedChoice = y > x ? 'higher' : y < x ? 'lower' : 'equal';
    const hasStore = typeof store?.load === 'function' && typeof store?.save === 'function';
    let state = empty();
    if (hasStore) {
      try { state = checked(store.load(key)); }
      catch { status.textContent = 'The host could not read saved work.'; }
    } else status.textContent = 'The host has not enabled saving.';
    function render(focus = false) {
      feedback.hidden = state.action === 'draft';
      if (feedback.hidden) { feedback.textContent = ''; return; }
      const u = ui.dataset.unit;
      const quantity = n => u === 'count' ? String(n) : `${n}${u === '%' ? '%' : ` ${u}`}`;
      const difference = u === '%' ? `${Math.abs(y - x)} percentage points` : quantity(Math.abs(y - x));
      const compare = y === x ? 'The two values are equal.' : `The second value is ${difference} ${verifiedChoice}.`;
      const choice = state.action === 'skipped' ? 'Explanation only; no prediction submitted.' :
        `${state.choice === verifiedChoice ? 'Your choice matches the data.' : 'Your choice differs from the data.'} Your reason was not evaluated.`;
      feedback.textContent = `${quantity(x)} → ${quantity(y)}. ${compare} ${choice}`;
      if (focus) feedback.focus();
    }
    function update(action) {
      state = { version: 1, action, choice: current(), reason: reason.value.slice(0, 500) };
      if (hasStore) {
        try { store.save(key, { ...state }); status.textContent = 'Saved by this host.'; }
        catch { status.textContent = 'Could not save. Your current response is still here.'; }
      }
      render(action !== 'draft');
    }
    form.querySelectorAll('input').forEach(input => { input.checked = input.value === state.choice; });
    reason.value = state.reason;
    render();
    form.hidden = false;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    reason.addEventListener('input', () => { reason.setCustomValidity(''); update('draft'); }, options);
    form.addEventListener('change', event => { if (event.target.type === 'radio') update('draft'); }, options);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!choices.has(current())) return;
      if (!reason.value.trim()) { reason.setCustomValidity('Write a reason or skip to the explanation.'); reason.reportValidity(); return; }
      update('predicted');
    }, options);
    ui.querySelector('[data-va-skip]').addEventListener('click', () => update('skipped'), options);
    const unmount = () => {
      controller.abort();
      form.hidden = true;
      feedback.hidden = true;
      feedback.textContent = '';
      mounted.delete(root);
    };
    mounted.set(root, unmount);
    return unmount;
  }
  globalThis.VisualAidV1 = Object.freeze({ mount });
})();
