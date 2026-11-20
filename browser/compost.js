(() => {
  const root = document.querySelector('[data-plan]');
  const selects = ['greens', 'browns'].map(id => document.getElementById(id));
  const defaults = selects.map(el => Number([...el.options].find(option => option.defaultSelected).value));
  const key = `visualaid:compost:v1:${root.dataset.plan}`;
  const status = document.getElementById('storage-status');
  const valid = n => Number.isInteger(n) && n >= 0 && n <= 6;
  const paint = ([greens, browns]) => {
    const values = [greens, browns];
    selects.forEach((el, i) => {
      el.value = String(values[i]);
      root.querySelectorAll(`.buckets.${el.id} span`).forEach((bucket, j) => bucket.classList.toggle('full', j < values[i]));
    });
    document.getElementById('mixture').value = `${greens + browns} L`;
    document.getElementById('breakdown').textContent = `${greens} L greens + ${browns} L browns`;
  };
  const update = values => {
    paint(values);
    try {
      localStorage.setItem(key, JSON.stringify({ version: 1, greens: values[0], browns: values[1] }));
      status.textContent = 'Measures saved in this browser.';
    } catch { status.textContent = 'Storage unavailable. Measures only apply to this page.'; }
  };
  let restored = defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version === 1 && valid(saved.greens) && valid(saved.browns)) {
      restored = [saved.greens, saved.browns];
      status.textContent = 'Restored saved measures.';
    }
  } catch { /* Corrupt or unavailable storage does not prevent the exercise. */ }
  paint(restored);
  selects.forEach(el => el.addEventListener('change', () => update(selects.map(select => Number(select.value)))));
  document.getElementById('reset-plan').addEventListener('click', () => update(defaults));
})();
