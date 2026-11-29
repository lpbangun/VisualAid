// Catalog families share neutral readouts and the frame's sizes. Figures may
// position their targets differently, but details should never obscure marks.
export const keyRadius = '.2rem';
export const tickFont = '12px system-ui, sans-serif';
export const focusRing = 'outline: 2px solid var(--va-ink); outline-offset: 2px;';

export function inspection(scope, target, detail) {
  return `
${scope} ${detail} { display: none; min-inline-size: 0; padding: .25rem .45rem; border-inline-start: 2px solid var(--va-rule); background: var(--va-paper-2); color: var(--va-ink-2); font-size: .82rem; line-height: 1.4; overflow-wrap: anywhere; }
${scope} ${target}:is(:hover, :focus-visible) ${detail} { display: block; }
@media (forced-colors: active) { ${scope} ${detail} { border-color: currentColor; } }
`;
}
