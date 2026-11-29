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

export function renderFrame({ family, caption, visual, alt, plain = false }) {
  const alternative = alt.map(renderBlock).join('');
  return `<figure class="va-frame" data-va-hue="${family.hue}">
  <figcaption><span class="va-family">${marker(hueById[family.hue])} ${escape(family.name)}</span><span class="va-caption"><bdi>${escape(caption)}</bdi></span></figcaption>
  <div class="va-visual">${plain ? alternative : visual}</div>
  <details class="va-alt"><summary>Text alternative</summary>${plain ? '<p>The text alternative is shown above.</p>' : alternative}</details>
</figure>`;
}
