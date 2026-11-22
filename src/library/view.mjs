import { barSvg, esc } from '../view.mjs';

const tx = esc;
const unit = (label, suffix) => `${tx(label)}${suffix ? ` (${tx(suffix)})` : ''}`;
const format = n => new Intl.NumberFormat('en', { useGrouping: false }).format(n);
const datumLabel = (f, r) => f.domain.kind === 'category' ? tx(r.label) : `${format(r.x)} ${tx(f.domain.unit)}`;
const axis = max => {
  const ratio = Math.max(1, max / 4);
  const power = 10 ** Math.floor(Math.log10(ratio));
  const step = [1, 2, 2.5, 5, 10].map(n => Math.max(1, Math.ceil(n * power))).find(n => n >= ratio);
  const limit = step * 4;
  return { limit, ticks: [0, step, 2 * step, 3 * step, limit] };
};
function table(f) {
  return `<table class="va-table"><caption>Exact values · ${tx(f.title)}</caption><thead><tr><th scope="col">${unit(f.domain.label, f.domain.unit)}</th><th scope="col">${unit(f.measure.label, f.measure.unit)}</th></tr></thead><tbody>${f.rows.map(r => `<tr data-va-row="${r.id}"><th scope="row">${f.domain.kind === 'category' ? tx(r.label) : format(r.x)}</th><td>${format(r.value)}</td></tr>`).join('')}</tbody></table>`;
}
function bars(f) {
  const { limit, ticks } = axis(Math.max(...f.rows.map(r => r.value)));
  return `<div class="va-bars" aria-hidden="true"><p class="va-axis-name">${unit(f.measure.label, f.measure.unit)}</p>
${f.rows.map(r => `<div class="va-bar-row"><span>${tx(r.label)}</span>${barSvg(r.value, limit, ticks)}<strong>${format(r.value)}</strong></div>`).join('')}
<div class="va-bar-row va-ticks"><span></span><div>${ticks.map(t => `<span>${format(t)}</span>`).join('')}</div><span></span></div></div>`;
}
function line(f) {
  const { limit, ticks } = axis(Math.max(...f.rows.map(r => r.value)));
  const min = f.rows[0].x, max = f.rows.at(-1).x;
  const [left, right, top, bottom] = [82, 466, 14, 204];
  const horizontal = x => left + ((x - min) / (max - min)) * (right - left);
  const vertical = y => bottom - (y / limit) * (bottom - top);
  // Label interior observations when their text can fit. The table always includes every x.
  const labelWidth = value => format(value).length * 11;
  let labelEnd = left + labelWidth(min);
  const interior = f.rows.slice(1, -1).filter(r => {
    const pos = horizontal(r.x), half = labelWidth(r.x) / 2;
    if (pos - half < labelEnd + 12 || pos + half + 12 > right - labelWidth(max)) return false;
    labelEnd = pos + half;
    return true;
  });
  return `<div class="va-line" aria-hidden="true"><p class="va-axis-name">${unit(f.measure.label, f.measure.unit)}</p><svg class="va-plot" viewBox="0 0 502 243" focusable="false">
${ticks.map(t => `<g><line class="va-grid" x1="${left}" x2="${right}" y1="${vertical(t)}" y2="${vertical(t)}"/><text text-anchor="end" x="${left - 8}" y="${vertical(t) + 5}">${format(t)}</text></g>`).join('')}
<path class="va-baseline" d="M${left} ${top}V${bottom}H${right}"/>
<polyline class="va-series" points="${f.rows.map(r => `${horizontal(r.x)},${vertical(r.value)}`).join(' ')}"/>
${f.rows.map(r => `<g><line class="va-baseline" x1="${horizontal(r.x)}" x2="${horizontal(r.x)}" y1="${bottom}" y2="${bottom + 6}"/><circle cx="${horizontal(r.x)}" cy="${vertical(r.value)}" r="5"/></g>`).join('')}
<text x="${left}" y="${bottom + 25}">${format(min)}</text>${interior.map(r => `<text text-anchor="middle" x="${horizontal(r.x)}" y="${bottom + 25}">${format(r.x)}</text>`).join('')}<text text-anchor="end" x="${right}" y="${bottom + 25}">${format(max)}</text></svg>
<p class="va-axis-name va-x-name">${unit(f.domain.label, f.domain.unit)}</p></div><p class="va-scope">Dots are supplied observations. The line shows direction between them; intermediate values were not supplied.</p>`;
}
function dataset(f, type, refs) {
  const illustrative = refs.some(r => f.refs.includes(r.id) && r.status === 'illustrative');
  const scope = illustrative ? '<p class="va-chart-source">Includes illustrative data, not measured evidence.</p>' : '';
  if (type === 'table') return `<div class="va-chart"><h3>${tx(f.title)}</h3>${scope}${table(f)}</div>`;
  return `<figure class="va-chart"><figcaption>${tx(f.title)}${scope}</figcaption>${type === 'bars' ? bars(f) : line(f)}<details><summary>Read exact values as a table</summary>${table(f)}</details></figure>`;
}
function image(asset, directory, alt) {
  return `<img src="${directory}/${asset.name}" width="${asset.width}" height="${asset.height}" alt="${tx(alt)}">`;
}
function photo(f, asset, provenance, directory) {
  const anchors = f.overlay?.anchors ?? [];
  return `<figure class="va-photo"><p class="va-photo-status">Sourced photo · display-rights basis recorded</p><div class="va-photo-frame">${image(asset, directory, f.alt)}
${anchors.length ? `<svg viewBox="0 0 ${asset.width} ${asset.height}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${anchors.map((a, i) => {
    const scale = Math.min(asset.width, asset.height);
    const x = a.x * asset.width, y = a.y * asset.height, r = scale * .036;
    const bx = Math.max(r * 1.45, Math.min(asset.width - r * 1.45, x + (a.x > .83 ? -2.6 : 2.6) * r));
    const by = Math.max(r * 1.45, Math.min(asset.height - r * 1.45, y + (a.y > .2 ? -2.6 : 2.6) * r));
    return `<g><path d="M${x} ${y}L${bx} ${by}" stroke-width="${r * .13}"/><circle class="va-dot-halo" cx="${x}" cy="${y}" r="${r * .24}" stroke-width="${r * .18}"/><circle class="va-dot" cx="${x}" cy="${y}" r="${r * .24}" stroke-width="${r * .09}"/><circle cx="${bx}" cy="${by}" r="${r}" stroke-width="${r * .09}"/><text x="${bx}" y="${by}" dy=".35em" text-anchor="middle" font-size="${r * 1.17}">${i + 1}</text></g>`;
  }).join('')}</svg>` : ''}</div>
<figcaption><strong>${tx(provenance.attribution)}</strong><span><a href="${tx(provenance.sourceUrl)}" rel="noreferrer">Original source record</a></span><span>Display-rights basis: <a href="${tx(provenance.displayRights.evidenceUrl)}" rel="noreferrer">${tx(provenance.displayRights.label)}</a></span><span>${anchors.length ? 'Markers are a separate overlay; ' : 'The '}original local bytes are unchanged. Model-use rights: ${provenance.aiUse === 'not-assessed' ? 'not assessed' : tx(provenance.aiUse)}.</span>
${anchors.length ? `<ol class="va-anchors" aria-label="Annotation key">${anchors.map(a => `<li><strong>${tx(a.label)}.</strong> ${tx(a.description)}</li>`).join('')}</ol>` : ''}</figcaption></figure>`;
}
function illustration(asset, media, directory, alt) {
  return `<figure class="va-illustration"><figcaption>${media.provenance.simulation ? 'Simulated image adapter · pre-made artwork · no provider contacted' : 'Host-authorized generated illustration'}<br>Fictional, not documentary evidence.</figcaption>${image(asset, directory, alt)}</figure>`;
}
function prediction(f, { from, to }, instance) {
  const a = f.rows.find(r => r.id === from), b = f.rows.find(r => r.id === to);
  return `<section class="va-prediction" data-va-predict data-from="${from}" data-to="${to}" data-unit="${tx(f.measure.unit)}"><h3>Make a prediction</h3><p>Compared with <strong>${datumLabel(f, a)}</strong>, will <strong>${datumLabel(f, b)}</strong> have a higher, lower, or equal value?</p>
<form hidden><fieldset><legend>Choose one:</legend><div class="va-options">${[['higher', 'Higher'], ['lower', 'Lower'], ['equal', 'Equal']].map(([value, label]) => `<label><input type="radio" name="${instance}-choice" value="${value}" required> ${label}</label>`).join('')}</div></fieldset>
<label for="${instance}-reason">What in the data supports your prediction?</label><textarea id="${instance}-reason" rows="2" maxlength="500" required></textarea><p class="va-small">The host may store this practice response. Your explanation is not graded.</p>
<div class="va-actions"><button type="submit">Compare with the data</button><button type="button" data-va-skip>Skip to explanation</button></div></form><p class="va-feedback" role="status" tabindex="-1" hidden></p><p class="va-small" data-va-status role="status"></p><noscript><p>Interaction is off. You can still inspect the data.</p></noscript></section>`;
}
export function renderFragment({ i, artifact, receipt, alt }, instance, directory) {
  const { facts, rows, asset, attemptKey } = artifact;
  function view({ type, fact }) {
    const f = facts.find(f => f.id === fact);
    switch (type) {
      case 'bars': case 'line': case 'table': return dataset(f, type, receipt.refs);
      case 'photo': return photo(f, asset, receipt.media.provenance, directory);
      case 'illustration': return illustration(asset, receipt.media, directory, alt);
      case 'statement': return `<p class="va-statement">${tx(f.text ?? f.alternative)}</p>`;
      case 'note': return `<aside class="va-note"><h3>Context note</h3><p>${tx(f.text)}</p></aside>`;
      case 'hint': return `<details class="va-hint" data-va-hint><summary>Optional hint</summary><p>${tx(f.text)}</p></details>`;
      case 'prediction': return prediction(f, i.task.challenge, instance);
    }
  }
  const refs = receipt.refs;
  const tags = { illustrative: 'illustrative, not measured', 'host-verified': 'host-verified', unverified: 'unverified' };
  return `<section class="va-root" aria-label="Lesson aid"${attemptKey ? ` data-va-attempt="${attemptKey}"` : ''}><p class="va-task">${tx(i.task.prompt)}</p>
${rows.map(row => `<div class="va-row${row.length === 2 ? ' va-pair' : ''}">${row.map(view).join('')}</div>`).join('\n')}
<details class="va-references"><summary>Lesson sources</summary><ul>${refs.map(s => `<li>${tx(s.citation)} · ${tags[s.status]}</li>`).join('')}</ul></details></section>`;
}
