import { escape } from '../../drawing.mjs';
import { inspectPart } from '../../lib/inspect.mjs';

export const reading = (key, name, value, hue='blue', group) => inspectPart({ key, name, hue, group, rows: Array.isArray(value) ? value : [['', value]] });
export const plate = (name, body) => `<div class="lang-inspection" aria-label="${escape(name)}" data-va-inspection data-va-direct>${body}<div class="lang-lane" data-va-tip-lane></div></div>`;
export const inspectionStyles = scope => `
${scope} .lang-lane { position: relative; }
${scope} .lang-inspection[tabindex] .lang-lane { height: 84px; margin-top: 10px; }
${scope} .lang-lane .va-inspect-stage { inset-block:0 auto; padding-top:6px; }
${scope} .lang-lane .va-inspect-status { position:absolute; inset:0; margin:0; height:100%; }
${scope} .lang-inspection:not([data-va-status-only]) .va-inspect-status { clip-path:inset(50%); }
${scope} .lang-inspection .va-inspect-tip { max-width:100%; box-shadow:none; }
${scope} .va-inspect-row > bdi:empty { display:none; }
${scope} .va-inspect-row:has(> bdi:empty) > :last-child { text-align:start; }
${scope} [data-va-part-datum][data-va-focused] { background:var(--va-blue-tint); outline:2px solid var(--va-blue-mark); outline-offset:-2px; border-radius:4px; }
${scope} [data-va-link][data-va-linked] { background:var(--va-blue-tint); text-decoration:underline; text-underline-offset:.2em; }
@media(max-width:450px) { ${scope} .lang-inspection[tabindex] .lang-lane { height:100px; } }
`;
export { mount } from '../../lib/inspect.mjs';
