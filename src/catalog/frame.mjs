import { escape, marker } from './drawing.mjs';
import { hueById } from './tokens.mjs';

export function renderBlock(block) {
  const t = value => `<bdi>${escape(value)}</bdi>`;
  if (block.type === 'paragraph') return `<p>${t(block.text)}</p>`;
  if (block.type === 'list') {
    const tag = block.ordered ? 'ol' : 'ul';
    return `<${tag}>${block.items.map(value => `<li>${t(value)}</li>`).join('')}</${tag}>`;
  }
  return `<table class="va-table"><thead><tr>${block.headers.map(h => `<th scope="col">${t(h)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(row =>
    `<tr>${row.map((cell, i) => i === 0 ? `<th scope="row">${t(cell)}</th>` : `<td>${t(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

export function renderFrame({ family, kind, caption, visual, alt, plain = false }) {
  const alternative = alt.map(block => block.type === 'table' && block.headers.length > 4 ?
    `<div class="va-table-scroll" tabindex="0" role="region" aria-label="Text alternative table; scroll across columns">${renderBlock(block)}</div>` : renderBlock(block)).join('');
  return `<figure class="va-frame" data-va-hue="${family.hue}">
  <figcaption><strong class="va-caption"><bdi>${escape(caption)}</bdi></strong></figcaption>
  <div class="va-family">${marker(hueById[family.hue], { size: 12 })} ${escape(family.name)}</div>
  ${plain ? '' : `<div class="va-visual" data-va-hue="blue" data-va-kind="${escape(kind)}">${visual}</div>`}
  <details class="va-alt"${plain ? ' open' : ''}><summary>Text alternative</summary>${alternative}</details>
</figure>`;
}
