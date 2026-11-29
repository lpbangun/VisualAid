import { escape } from '../../drawing.mjs';

export function sequenceLedger({ steps, edges }, { layer = false, flow = true } = {}) {
  return `<ol class="seq-ledger${layer ? ' seq-layer' : ''}" role="list">${steps.map(({ label, description }, i) => {
    const note = edges[i];
    return `<li><div class="seq-unit"><span class="seq-ordinal" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><div class="seq-content"><h3><bdi>${escape(label)}</bdi></h3><p><bdi>${escape(description)}</bdi></p></div></div>${note ? `<div class="seq-transition"${flow ? ' data-seq-arrow' : ''}><bdi>${escape(note)}</bdi></div>` : ''}</li>`;
  }).join('')}</ol>`;
}
export function ledgerStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .seq-ledger { list-style: none; max-inline-size: 960px; margin: 0 auto; padding: 0; }
${s} .seq-unit { display: grid; grid-template-columns: 3rem minmax(0, 1fr); align-items: stretch; border: 1px solid var(--va-rule); border-radius: 6px; background: var(--va-paper-2); }
${s} .seq-ordinal { display: grid; place-content: center; border-inline-end: 1px solid var(--va-hue-mark); background: var(--va-hue-tint); color: var(--va-hue-ink); font: 500 12px/1.3 'JetBrains Mono', monospace; }
${s} .seq-content { padding: 10px 13px; }
${s} .seq-content h3 { font: 500 19px/1.25 'Source Serif 4', Georgia, serif; margin: 0; }
${s} .seq-content p { font: 14px/1.45 'Inter Tight', system-ui, sans-serif; margin: 4px 0 0; }
${s} .seq-transition { position: relative; min-block-size: 36px; padding: 7px 0 7px 3.2rem; }
${s} .seq-transition bdi { display: inline-block; background: var(--va-paper); padding: 3px 8px; font: 13px/1.4 'Inter Tight', system-ui, sans-serif; }
${s} .seq-transition::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 1.5rem; border-inline-start: 2px solid var(--va-hue-mark); }
${s} .seq-transition[data-seq-arrow]::after { content: ''; inline-size: 9px; block-size: 9px; position: absolute; inset-block-end: 2px; inset-inline-start: calc(1.5rem - 3.5px); border-inline-end: 2px solid var(--va-hue-mark); border-block-end: 2px solid var(--va-hue-mark); transform: rotate(45deg); }
${s} .seq-layer .seq-unit { border-inline-start: 5px solid var(--va-hue-mark); }
${s} .seq-layer .seq-ordinal { background: var(--va-paper-3); }
${s} .seq-layer li:nth-child(2n) .seq-ordinal { background: var(--va-hue-tint); }
${s} .seq-layer .seq-transition::before { border-inline-start-style: dashed; }
@media (forced-colors: active) { ${s} .seq-transition::before, ${s} .seq-transition::after, ${s} .seq-ordinal, ${s} .seq-unit { border-color: currentColor; } }`;
}
