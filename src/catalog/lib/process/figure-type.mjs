// Refined Monograph roles. These are family-local, not changes to host or frame CSS.
const serif = "'Source Serif 4', Georgia, serif";
const sans = "'Inter Tight', system-ui, sans-serif";
const mono = "'JetBrains Mono', ui-monospace, monospace";
export const titleFace = (size = 19) => `500 ${size}px/1.22 ${serif}`;
export const readingFace = (size = 15) => `400 ${size}px/1.45 ${serif}`;
export const interfaceFace = (size = 14) => `400 ${size}px/1.35 ${sans}`;
export const labelFace = (size = 12) => `500 ${size}px/1.32 ${mono}`;
