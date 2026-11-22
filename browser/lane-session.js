/* global passingLane */
'use strict';
(() => {
  const cases = [...document.querySelectorAll('[data-case]')];
  const links = [...document.querySelectorAll('nav a')];
  const sessions = new Map();
  const choices = ['open', 'blocked'];
  const actions = ['none', 'draft', 'predicted', 'skipped'];
  const validState = s => s?.version === 1 && actions.includes(s.learnerAction) &&
    (s.choice === '' || choices.includes(s.choice)) && typeof s.reason === 'string' && s.reason.length <= 500 &&
    (s.learnerAction !== 'predicted' || (choices.includes(s.choice) && s.reason.trim())) &&
    typeof s.supportUsed?.worked === 'boolean' && typeof s.supportUsed?.hint === 'boolean' && typeof s.layoutReversed === 'boolean';

  for (const lesson of cases.filter(c => c.dataset.attempt)) {
    const { attempt, evidence, route } = lesson.dataset;
    const form = lesson.querySelector('form');
    const reason = form.querySelector('textarea');
    const feedback = lesson.querySelector('.feedback');
    const storage = lesson.querySelector('.storage');
    const composition = lesson.querySelector('.composition');
    const originalOrder = [...composition.children];
    const swap = lesson.querySelector('[data-rearrange]');
    const blank = () => ({ version: 1, evidenceBasis: JSON.parse(evidence), route,
      learnerAction: 'none', supportUsed: { worked: false, hint: false }, choice: '', reason: '', layoutReversed: false });
    let state = blank();
    const revealed = () => ['predicted', 'skipped'].includes(state.learnerAction);
    const radios = [...form.querySelectorAll('input[type=radio]')];
    function save() {
      try {
        localStorage.setItem(attempt, JSON.stringify(state));
        storage.textContent = 'Saved on this device.';
      } catch { storage.textContent = 'Storage unavailable. Work stays on this open page only.'; }
    }
    function applyOrder() {
      const first = originalOrder[state.layoutReversed ? 1 : 0];
      if (composition.firstElementChild !== first) composition.prepend(first);
    }
    function measurement(scenario) {
      const [ax, ay] = scenario.passer, [bx, by] = scenario.receiver, [cx, cy] = scenario.defender;
      const { x, y, distance } = passingLane.closest(scenario);
      const { radius } = passingLane.rule;
      const padding = radius + 8;
      const left = Math.min(x, cx) - padding, top = Math.min(y, cy) - padding;
      const svg = (tag, attrs) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
        return node;
      };
      const graphic = svg('svg', { 'aria-hidden': 'true', focusable: 'false', class: 'lane-detail',
        viewBox: `${left} ${top} ${Math.abs(x - cx) + 2 * padding} ${Math.abs(y - cy) + 2 * padding}` });
      graphic.append(svg('line', { class: 'segment', x1: ax, y1: ay, x2: bx, y2: by }),
        svg('circle', { class: 'reach-ring', cx, cy, r: radius }),
        svg('line', { class: 'distance-guide', x1: x, y1: y, x2: cx, y2: cy }),
        svg('circle', { class: 'distance-point', cx, cy, r: .85 }),
        svg('circle', { class: 'distance-point', cx: x, cy: y, r: .85 }));
      const text = document.createElement('p');
      const label = Number.isInteger(distance) ? distance : `about ${Number(distance.toPrecision(3))}`;
      text.textContent = `Closest point on the pass: ${label} units from D’s centre. D’s reach: ${radius} units. The dotted guide marks that distance in the close-up.`;
      const detail = document.createElement('div');
      detail.className = 'lane-measurement';
      detail.append(graphic, text);
      return detail;
    }
    function showFeedback() {
      form.querySelector('.actions').hidden = revealed();
      for (const radio of radios) radio.disabled = revealed();
      reason.readOnly = revealed();
      feedback.replaceChildren();
      if (!revealed()) return;
      // Read the exact neutral marker positions. The assessed verdict is not
      // emitted by the author or HTML generator; evaluate only after reveal.
      const scenario = Object.fromEntries(['passer', 'receiver', 'defender'].map(role => {
        const { x, y } = lesson.querySelector(`.prediction .${role}`).dataset;
        return [role, [Number(x), Number(y)]];
      }));
      const result = passingLane.evaluate(scenario);
      const title = document.createElement('strong');
      title.textContent = `Lane ${result}.`;
      const explanation = document.createElement('p');
      explanation.textContent = passingLane.mechanism(result);
      const choiceFeedback = document.createElement('p');
      choiceFeedback.textContent = state.learnerAction === 'skipped' ? 'Explanation only. No prediction submitted.'
        : `Your choice (${state.choice}) ${state.choice === result ? 'matches' : 'does not match'} the toy rule. Your reason was captured as entered, not evaluated.`;
      feedback.append(title, explanation, measurement(scenario), choiceFeedback);
    }
    function restore() {
      try {
        const saved = JSON.parse(localStorage.getItem(attempt));
        if (validState(saved)) {
          state = saved;
          storage.textContent = state.learnerAction === 'draft' ? 'Restored your draft from this device.' : 'Restored saved activity from this device.';
        }
      } catch { storage.textContent = 'Could not read saved activity; you can still use this page.'; }
      for (const radio of radios) radio.checked = state.choice === radio.value;
      reason.value = state.reason;
      applyOrder();
      showFeedback();
    }
    function draft() {
      if (revealed()) return;
      state.choice = radios.find(r => r.checked)?.value ?? '';
      state.reason = reason.value;
      state.learnerAction = state.choice || state.reason ? 'draft' : 'none';
      reason.setCustomValidity('');
      save();
    }
    form.addEventListener('input', draft);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (revealed()) return;
      draft();
      if (!state.reason.trim()) {
        reason.setCustomValidity('Enter a reason or choose Skip to explanation.');
        reason.reportValidity();
        return;
      }
      if (!choices.includes(state.choice)) return;
      state.learnerAction = 'predicted';
      save();
      showFeedback();
      feedback.tabIndex = -1;
      feedback.focus();
    });
    form.querySelector('[data-skip]').addEventListener('click', () => {
      if (revealed()) return;
      state.learnerAction = 'skipped';
      save();
      showFeedback();
      feedback.tabIndex = -1;
      feedback.focus();
    });
    for (const detail of lesson.querySelectorAll('[data-support]')) detail.addEventListener('toggle', () => {
      if (detail.open) {
        state.supportUsed[detail.dataset.support] = true;
        save();
      }
    });
    swap.addEventListener('click', () => {
      state.layoutReversed = !state.layoutReversed;
      applyOrder();
      save();
    });
    swap.hidden = false;
    form.hidden = false;
    sessions.set(lesson, restore);
  }

  let current;
  function navigate(focus) {
    const hash = location.hash.slice(1);
    const lesson = cases.find(c => c.id === hash) ?? cases.find(c => `${c.id}-task` === hash) ?? cases[0];
    for (const c of cases) c.hidden = c !== lesson;
    for (const link of links) {
      if (link.hash === `#${lesson.id}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (lesson !== current) sessions.get(lesson)?.();
    current = lesson;
    if (focus) lesson.querySelector(hash === `${lesson.id}-task` ? '.prediction h3' : 'h2')?.focus();
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) link.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    navigate(true);
  });
  addEventListener('hashchange', () => navigate(true));
  navigate(false);
})();
