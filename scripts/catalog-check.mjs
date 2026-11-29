#!/usr/bin/env node
// Checks src/catalog/catalog.v1.json and keeps the generated tables in CATALOG.md current.
//   node scripts/catalog-check.mjs           check only; exits 1 on any failure or stale table
//   node scripts/catalog-check.mjs --write   check, then rewrite the generated tables
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import './catalog-tokens.mjs';

const root = new URL('..', import.meta.url);
const catalog = JSON.parse(readFileSync(new URL('src/catalog/catalog.v1.json', root), 'utf8'));
const docPath = fileURLToPath(new URL('CATALOG.md', root));
const failures = [];
const fail = message => failures.push(message);

// --- colour maths: WCAG 2 contrast, OKLab distance, Machado et al. 2009 simulation at severity 1.0
const linear = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const luminance = hex => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const machado = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
};
const simulate = (rgb, kind) => machado[kind].map(row => Math.max(0, Math.min(1, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2])));
const oklab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const distance = (a, b, kind) => {
  const [p, q] = [a, b].map(hex => oklab(kind ? simulate(linear(hex), kind) : linear(hex)));
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
const cvdDistance = (a, b) => Math.min(distance(a, b, 'protan'), distance(a, b, 'deutan'));

// --- structure
const unique = (items, what) => {
  const seen = new Set();
  for (const { id } of items) {
    if (!/^[a-z][a-z0-9-]{0,47}$/.test(id)) fail(`${what} id "${id}" is not a lower-case hyphenated id.`);
    if (seen.has(id)) fail(`${what} id "${id}" is repeated.`);
    seen.add(id);
  }
  return seen;
};
const hueIds = unique(catalog.hues, 'hue');
const familyIds = unique(catalog.families, 'family');
const capabilityIds = new Set(catalog.capabilities.map(c => c.id));
const kindIds = unique(catalog.kinds, 'kind');
const kinds = new Map(catalog.kinds.map(k => [k.id, k]));
const hues = new Map(catalog.hues.map(h => [h.id, h]));
// The foundation work is scoped to Kind modules. Preserve the initial draft's
// status cells outside that section and generate an exact status delta inside it.
const draftStatus = new Map(Object.entries({ 'grouped-bar': 'new', flow: 'extend',
  'layer-stack': 'new', 'comparison-matrix': 'new', 'side-by-side': 'new',
  'annotated-text': 'new', 'view-toggle': 'new' }));

const usedHues = new Set();
for (const family of catalog.families) {
  if (!hueIds.has(family.hue)) fail(`Family ${family.id} uses unknown hue ${family.hue}.`);
  if (usedHues.has(family.hue)) fail(`Hue ${family.hue} identifies more than one family.`);
  usedHues.add(family.hue);
  if (!catalog.kinds.some(k => k.family === family.id)) fail(`Family ${family.id} has no kinds.`);
}
for (const kind of catalog.kinds) {
  if (!familyIds.has(kind.family)) fail(`Kind ${kind.id} has unknown family ${kind.family}.`);
  if (!['shipped', 'extend', 'new'].includes(kind.status)) fail(`Kind ${kind.id} has unknown status ${kind.status}.`);
  for (const need of kind.requires) if (!capabilityIds.has(need)) fail(`Kind ${kind.id} requires unknown capability ${need}.`);
  // Even a static kind's declared fallback must terminate (conformance can force it).
  const path = [kind.id];
  let at = kind;
  for (;;) {
    if (catalog.terminalFallbacks.includes(at.fallback)) break;
    const next = kinds.get(at.fallback);
    if (!next) { fail(`Kind ${at.id} falls back to unknown kind ${at.fallback}.`); break; }
    if (path.includes(next.id)) { fail(`Fallback loop: ${[...path, next.id].join(' -> ')}.`); break; }
    path.push(next.id);
    at = next;
  }
  if (!catalog.terminalFallbacks.includes(kind.fallback) && !kindIds.has(kind.fallback)) fail(`Kind ${kind.id} falls back to unknown kind ${kind.fallback}.`);
}

// --- colour
const { textContrast, markContrast, cvdDeltaE, normalDeltaE } = catalog.thresholds;
const surfaces = Object.entries(catalog.surfaces);
const dashes = new Set(), glyphs = new Set();
for (const hue of catalog.hues) {
  for (const [name, surface] of surfaces) {
    if (contrast(hue.mark, surface) < markContrast) fail(`${hue.id} mark is ${contrast(hue.mark, surface).toFixed(2)}:1 on ${name}; marks need ${markContrast}:1.`);
    if (contrast(hue.ink, surface) < textContrast) fail(`${hue.id} ink is ${contrast(hue.ink, surface).toFixed(2)}:1 on ${name}; text needs ${textContrast}:1.`);
  }
  if (contrast(hue.ink, hue.tint) < textContrast) fail(`${hue.id} ink on its tint is ${contrast(hue.ink, hue.tint).toFixed(2)}:1; text needs ${textContrast}:1.`);
  if (contrast(hue.mark, hue.tint) < markContrast) fail(`${hue.id} mark on its tint is ${contrast(hue.mark, hue.tint).toFixed(2)}:1; marks need ${markContrast}:1.`);
  if (dashes.has(hue.dash)) fail(`Dash "${hue.dash}" is used by more than one hue.`);
  if (glyphs.has(hue.glyph)) fail(`Glyph "${hue.glyph}" is used by more than one hue.`);
  dashes.add(hue.dash); glyphs.add(hue.glyph);
}
for (const [name, value] of Object.entries(catalog.ink)) {
  const need = name === 'grid' ? 0 : name === 'rule' ? markContrast : textContrast; // grid lines are decorative and never carry meaning
  for (const [surfaceName, surface] of surfaces)
    if (contrast(value, surface) < need) fail(`${name} is ${contrast(value, surface).toFixed(2)}:1 on ${surfaceName}; it needs ${need}:1.`);
}
const checkPair = (a, b, where) => {
  const cvd = cvdDistance(a.mark, b.mark), normal = distance(a.mark, b.mark);
  if (cvd < cvdDeltaE) fail(`${where}: ${a.id} and ${b.id} are ${cvd.toFixed(1)} apart under red-green colour blindness; need ${cvdDeltaE}.`);
  if (normal < normalDeltaE) fail(`${where}: ${a.id} and ${b.id} are ${normal.toFixed(1)} apart in normal vision; need ${normalDeltaE}.`);
  return cvd;
};
// The order is cyclic so a figure may start at its family hue and walk forward.
const ring = catalog.hues.map((hue, i) => checkPair(hue, catalog.hues[(i + 1) % catalog.hues.length], 'Neighbours in the cycle'));
for (const [size, ids] of Object.entries(catalog.allPairsSets)) {
  if (ids.length !== Number(size)) fail(`allPairsSets.${size} has ${ids.length} hues.`);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    if (!hues.has(ids[i]) || !hues.has(ids[j])) { fail(`allPairsSets.${size} names an unknown hue.`); continue; }
    checkPair(hues.get(ids[i]), hues.get(ids[j]), `All-pairs set of ${size}`);
  }
}

// --- generated tables
const pascal = id => id.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join('');
const component = id => catalog.a2ui.componentPrefix + pascal(id);
const tables = {
  palette: ['| Hue | Mark | Text ink | Tint | Mark on paper-3 | Ink on paper-3 | Ink on tint | Line style | Glyph |', '|---|---|---|---|---|---|---|---|---|',
    ...catalog.hues.map(h => `| ${h.id} | \`${h.mark}\` | \`${h.ink}\` | \`${h.tint}\` | ${contrast(h.mark, catalog.surfaces['paper-3']).toFixed(2)} | ${contrast(h.ink, catalog.surfaces['paper-3']).toFixed(2)} | ${contrast(h.ink, h.tint).toFixed(2)} | ${h.dash} | ${h.glyph} |`)].join('\n'),
  families: ['| Family | Hue | The learner\'s question | Kinds |', '|---|---|---|---|',
    ...catalog.families.map(f => `| ${f.name} | ${f.hue} | ${f.question} | ${catalog.kinds.filter(k => k.family === f.id).length} |`)].join('\n'),
  capabilities: ['| Capability | Meaning | Kinds that need it |', '|---|---|---|',
    ...catalog.capabilities.map(c => `| \`${c.id}\` | ${c.means} | ${c.always ? 'all' : catalog.kinds.filter(k => k.requires.includes(c.id)).length} |`)].join('\n'),
  kinds: catalog.families.map(f => [`### ${f.name} (${f.hue})`, '', '| Kind | A2UI component | Answers | Needs | Falls back to | Status |', '|---|---|---|---|---|---|',
    ...catalog.kinds.filter(k => k.family === f.id).map(k => `| ${k.name} | \`${component(k.id)}\` | ${k.answers} | ${k.requires.map(r => `\`${r}\``).join(', ') || 'none'} | ${kinds.has(k.fallback) ? kinds.get(k.fallback).name : k.fallback} | ${draftStatus.get(k.id) ?? k.status} |`)].join('\n')).join('\n\n'),
  'module-status': ['| Kind | Draft status above | Current catalog status |', '|---|---|---|',
    ...catalog.kinds.filter(k => draftStatus.has(k.id) && draftStatus.get(k.id) !== k.status)
      .map(k => `| \`${k.id}\` | ${draftStatus.get(k.id)} | ${k.status} |`)].join('\n'),
};
let doc = readFileSync(docPath, 'utf8'), next = doc;
for (const [name, body] of Object.entries(tables)) {
  const pattern = new RegExp(`(<!-- generated:${name} -->)[\\s\\S]*?(<!-- /generated:${name} -->)`);
  if (!pattern.test(next)) { fail(`CATALOG.md has no generated:${name} block.`); continue; }
  next = next.replace(pattern, (_, open, close) => `${open}\n${body}\n${close}`);
}
if (next !== doc) {
  if (process.argv.includes('--write')) writeFileSync(docPath, next);
  else fail('CATALOG.md tables are stale. Run: node scripts/catalog-check.mjs --write');
}

const count = status => catalog.kinds.filter(k => k.status === status).length;
console.log(`${catalog.kinds.length} kinds in ${catalog.families.length} families: ${count('shipped')} shipped, ${count('extend')} to extend, ${count('new')} new.`);
console.log(`Closest neighbours in the hue cycle under red-green colour blindness: ${Math.min(...ring).toFixed(1)} (need ${cvdDeltaE}).`);
if (failures.length) { console.error(failures.map(f => `FAIL ${f}`).join('\n')); process.exit(1); }
console.log('Catalog checks pass.');
