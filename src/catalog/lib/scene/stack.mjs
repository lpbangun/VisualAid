import { geometry } from './core.mjs';

export function checkStack(links, parts) {
  const order = new Map(parts.map((p, i) => [p.id, i]));
  links.forEach((r, i) => {
    geometry(r.kind !== 'above' || order.get(r.from) < order.get(r.to), `/fields/relations/${i}`, 'The top-to-bottom order contradicts the bound relationship.', 'Reorder the parts to match the evidence.');
  });
}

// The schematic separates the silhouettes so it can also draw explicit links.
// Nested assembled relationships lack a corresponding box in this exploded order;
// for them use the retained text alternative rather than a contradictory schematic.
export function stackFallback({ parts, relations, notes }, spec) {
  if (spec.links.some(r => r.kind === 'inside')) return null;
  return { parts: parts.map(({ entity }, i) => ({ entity, box: { x: 5, y: i * 2, width: 14, height: 1 } })), ...(relations ? { relations } : {}), ...(notes ? { notes } : {}) };
}
