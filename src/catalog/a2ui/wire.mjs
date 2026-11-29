// Shared by the Node author and the offline browser. Inputs are already inert JSON.
export const wireJSON = value => JSON.stringify(value, (_, item) =>
  item !== null && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);

export const revisionPattern = /^[a-f0-9]{64}$/;
export const idPattern = /^[a-z][a-z0-9-]{0,47}$/;

export function catalogGroup(requires) {
  if (requires.includes('render.webgl')) return 'spatial';
  if (requires.includes('image.display')) return 'media';
  return 'core'; // Other optional capabilities are enforced at host compile time.
}
