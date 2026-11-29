import { escape } from '../../drawing.mjs';
import { inspectPart } from '../../lib/inspect.mjs';

export const reading = (key, name, value, hue='blue', group) => inspectPart({ key, name, hue, group, rows: Array.isArray(value) ? value : [['', value]] });
export const plate = (name, body) => `<div class="lang-inspection" aria-label="${escape(name)}" data-va-inspection data-va-direct>${body}<div class="lang-lane" data-va-tip-lane></div></div>`;
export const inspectionStyles = scope => `
${scope} [data-va-link][data-va-linked] { background:var(--va-blue-tint); text-decoration:underline; text-underline-offset:.2em; }
`;
export { mount } from '../../lib/inspect.mjs';
