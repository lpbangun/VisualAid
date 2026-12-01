import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assets, browserMountSource, catalog, compile, compileFallback, discover, kindStyles, registeredKinds, render, tokens } from '@visualaid/core/catalog';
import { assertSchema, validateFields } from '../../src/catalog/schema.mjs';
import { assertEquivalentFacts } from './image/fallback-facts.mjs';

const capabilities = catalog.capabilities.map(c => c.id);
const entries = new Map(discover({ capabilities }).kinds.map(k => [k.id, k]));
const style = name => readFileSync(new URL(assets[name]), 'utf8');
const colorNames = new Set([...style('tokens').matchAll(/^\s+(--va-[-\w]+): #[\da-f]{6};$/gm)].map(m => m[1]));
for (const name of ['mark', 'ink', 'tint']) colorNames.add(`--va-hue-${name}`);
const color = /var\((--va-[\w-]+)\)|\b(?:none|currentColor|transparent|inherit)\b/gi;
function withoutTokens(value) {
  return value.replace(color, (text, variable) => {
    if (variable) assert.ok(colorNames.has(variable), `Unknown colour token ${variable}`);
    return '';
  }).trim();
}
function colorsInCss(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, name, raw] of clean.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const value = raw.replace(/\s*!important$/, '');
    assert.doesNotMatch(value, /#[\da-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\s*\(/i, `Non-token colour in ${name}: ${value}`);
    if (/^(?:color|fill|stroke|stop-color|flood-color|lighting-color|background|background-color|text-decoration-color|accent-color|border(?:-(?:block|inline|top|right|left|bottom|start|end))*-color|outline-color)$/.test(name)) {
      assert.equal(withoutTokens(value), '', `Non-token colour in ${name}: ${value}`);
    }
    if (/^(?:outline|border(?:-(?:block|inline|top|right|left|bottom|start|end))*|box-shadow|text-shadow)$/.test(name)) {
      assert.equal(withoutTokens(value).replace(/\b(?:thin|medium|thick|solid|double|dotted|dashed|hidden|inset|outset|groove|ridge)\b|[+-]?(?:\d*\.)?\d+(?:px|rem|em|%)?/g, '').trim(), '', `Non-token colour in ${name}: ${value}`);
    }
    if (name.startsWith('--') && !['--va-serif', '--va-sans', '--va-mono'].includes(name)) assert.doesNotMatch(value.replace(/var\(--va-[\w-]+\)/g, ''), /[a-z]{3,}/i, `Untested custom property ${name}: ${value}`);
  }
}
function colorsInMarkup(html) {
  const tags = html.match(/<[^>]+>/g) ?? [];
  for (const tag of tags) {
    for (const [, value] of tag.matchAll(/\s(?:fill|stroke|color|bgcolor|stop-color|flood-color|lighting-color)=["']([^"']*)["']/gi)) {
      assert.equal(withoutTokens(value), '', `Non-token colour in ${tag}`);
    }
    for (const [, value] of tag.matchAll(/\sstyle="([^"]*)"/g)) colorsInCss(`{${value}}`);
    assert.doesNotMatch(tag, /<\s*(?:script|style|iframe)\b|\son\w+\s*=/i, `Unexpected active markup: ${tag}`);
  }
}

test('shared layout uses only generated palette tokens', () => {
  assert.equal(colorNames.size, tokens.hues.length * 3 + Object.keys(tokens.ink).length + Object.keys(tokens.surfaces).length + Object.values(tokens.ramps).flat().length + 3);
  colorsInCss(style('frame'));
  colorsInCss(kindStyles());
  colorsInCss(readFileSync(new URL('../../examples/catalog-atlas/atlas.css', import.meta.url), 'utf8'));
});

const modules = new Map(registeredKinds.map(module => [module.id, module]));
for (const entry of entries.values()) test(`${entry.id} conforms on every example`, () => {
  const module = modules.get(entry.id);
  assert.ok(module, `${entry.id} has no module`);
  assert.ok(entry.fallback === 'words' || modules.has(entry.fallback), `${entry.fallback} has no module`);
  assertSchema(entry.schema);
  assert.ok(entry.available);
  assert.ok(Array.isArray(module.examples) && module.examples.length >= 2);
  for (const level of ['introductory', 'advanced']) assert.ok(module.examples.some(e => e.level === level), `Missing ${level} example.`);
  if (entry.requires.includes('render.interact') || module.mount) assert.ok(browserMountSource(module.id));
  for (const example of module.examples) {
    const { level, writerPrompt, brief, proposal } = example;
    assert.ok(writerPrompt.trim(), `Missing writer prompt in ${level}`);
    assert.equal(proposal.kind, entry.id);
    validateFields(proposal.fields, entry.schema, '/fields');
    const options = { capabilities, assets: example.assets, evidence: example.evidence };
    const result = compile(brief, proposal, options);
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
    assert.equal(result.kind, entry.id);
    assert.deepEqual(compile(structuredClone(brief), structuredClone(proposal), options), result);
    assert.ok(result.alt.length);
    assert.ok(result.refs.length);
    const html = render(result);
    assert.match(html, /<figcaption>/);
    assert.match(html, /<details class="va-alt">/);
    assert.equal(render(compile(brief, proposal, options)), html);
    colorsInMarkup(html);
    const fallback = compileFallback(brief, proposal, options);
    assert.equal(fallback.ok, true, JSON.stringify(fallback.diagnostics));
    assert.equal(fallback.kind, entry.fallback, JSON.stringify(fallback.diagnostics));
    assertEquivalentFacts(result, fallback);
    assert.deepEqual(fallback.refs, result.refs);
    assert.deepEqual(fallback.bindings, result.bindings);
    assert.ok(fallback.diagnostics.some(d => d.code === 'kind-fallback'));
    colorsInMarkup(render(fallback));
  }
});
