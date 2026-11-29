// Catalog acquisitions have their own allowlist; the legacy source lane is unchanged.
const cc = 'https://creativecommons.org';
export const sourceLicences = Object.freeze(Object.fromEntries([
  ['PD-USGov-NASA', 'U.S. public domain (NASA government work)', `${cc}/publicdomain/mark/1.0/`],
  ['Public-Domain', 'Public domain', `${cc}/publicdomain/mark/1.0/`],
  ['CC0-1.0', 'Creative Commons CC0 1.0', `${cc}/publicdomain/zero/1.0/`],
  ...['2.0', '2.5', '3.0', '4.0'].flatMap(v => [
    [`CC-BY-${v}`, `Creative Commons Attribution ${v}`, `${cc}/licenses/by/${v}/`],
    [`CC-BY-SA-${v}`, `CC BY-SA ${v}`, `${cc}/licenses/by-sa/${v}/`],
  ]),
].map(([id, label, url]) => [id, Object.freeze({label, url})])));

export function sourceLicence(id, url) {
  if (!Object.hasOwn(sourceLicences, id)) return null;
  const licence = sourceLicences[id];
  // Retain existing attested NASA/CC0/CC BY 4.0 rights evidence URLs. For new
  // entries accept only their canonical licence (avoid changing a port's terms).
  return ['PD-USGov-NASA', 'CC0-1.0', 'CC-BY-4.0'].includes(id) || url === licence.url ? licence : null;
}
