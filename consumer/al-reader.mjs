import assert from 'node:assert/strict';
import { adapt, locate, nativeProposal } from './al-adapter.mjs';
import { digest, fixture, freeze } from './al-fixture.mjs';

export async function buildReader({ composeAid, renderAid, doc, esc, emit, json, examples }) {
  const base = fixture();
  const changed = fixture([{ id: 'main', label: 'Main desk', value: 3 }, { id: 'mobile', label: 'Mobile cart', value: 3 }, { id: 'annex', label: 'Annex', value: 14 }], 2);
  const clone = (key, transform) => { const x = structuredClone(base[key]); transform(x); return freeze(x); };
  const cases = [
    ['al-reader', 'Independent checkpoint example', base.release, base.session, base.selection],
    ['al-assisted', 'Assisted checkpoint example', base.release, clone('session', s => {
      Object.assign(s.attempts[0], { assistance: 'hint', evidence_strength: 'assisted_repair', mastery_eligible: false });
      Object.assign(s.componentEvidence[0], { assistance: 'hint', strength: 'assisted_repair' });
    }), base.selection],
    ['al-new-release', 'New release · new tally', changed.release, base.session, changed.selection],
    ['al-table', 'Table preference', base.release, clone('session', s => { s.preferences.representation_modes = ['table']; }), base.selection],
    ['al-prose', 'Prose preference', base.release, clone('session', s => { s.preferences.representation_modes = ['prose']; }), base.selection],
    ['al-citation-only', 'Citation-only source', clone('release', r => {
      r.kind = 'citation_only'; r.schema_version = 2;
      r.source_references = r.source_chunks.map(({ id, source_manifest_id, locator, content_hash }) => ({ source_chunk_id: id, source_manifest_id, locator, content_hash }));
      delete r.source_chunks;
      r.source_manifests = r.source_manifests.map(({ id, title, content_hash }) => ({ id, title, content_hash, url: 'https://example.invalid/tray-record' }));
    }), base.session, base.selection],
    ['al-conflict', 'Contradicting evidence', clone('release', r => { r.claim_evidence.push({ ...r.claim_evidence[1], stance: 'contradicts' }); }), base.session, base.selection],
    ['al-missing-binding', 'Missing point binding', base.release, base.session, clone('selection', s => { s.sources.pop(); })],
  ];
  const limits = [
    ['Source photo', 'earthrise', 'Actual photo and rights in the separate local consumer.'],
    ['Prediction and reveal', 'field-log', 'Interaction and practice storage in the separate local consumer only.'],
    ['Illustration', 'observatory', 'Simulated illustration in the separate local consumer.'],
  ].map(([label, name, note]) => ({ label, name, note, ...nativeProposal(examples.get(name)) }));
  assert.ok(limits.every(x => x.status === 'unsupported'));
  await emit('al-unsupported.json', json(limits));

  for (const [name, label, release, session, selection] of cases) {
    const { section, objective, block } = locate(release, selection);
    const pin = digest(JSON.stringify(release));
    const route = async consent => {
      const mapped = adapt(release, session, selection, { consent });
      const result = mapped.input ? await composeAid(mapped.input) : null;
      const projection = nativeProposal(result, mapped);
      const types = result?.artifact?.rows.flat().map(b => b.type) ?? [];
      const support = !types.includes('hint') ? 'None.' : types[0] === 'hint' ? 'Optional hint first; no requirement to open it.' : 'Task first; optional hint remains available.';
      const rationale = mapped.issue ?? result.receipt.reason;
      const chosen = types.includes('bars') ? 'Bar chart and exact-value table' : types.includes('table') ? 'Exact-value table' : 'No aid';
      const html = result?.artifact ? renderAid(result, { instanceId: `${name}-${consent ? 'yes' : 'no'}` }).html : '';
      const gap = projection.issue;
      return { receipt: { chosen, rationale, support, gap, status: projection.status, observation: mapped.observation?.summary ?? 'Not consulted: source mapping did not pass.',
        libraryEvidence: mapped.input?.evidence ?? null, timing: result?.receipt.timing ?? null, representation: mapped.preferences ?? null }, projection, html };
    };
    const denied = await route(false), granted = await route(true);
    assert.equal(digest(JSON.stringify(release)), pin, 'Composition changed the frozen fixture');
    const { path_version: v } = release;
    await emit(`${name}.receipt.json`, json({ release: { id: v.id, version: v.version, fixture_digest_before: pin, fixture_digest_after: digest(JSON.stringify(release)),
      section_id: section.id, objective_id: objective.id, block_id: block.id, visual_decision: v.artifact.visual_decisions[0] }, withoutConsent: denied.receipt, withSyntheticConsent: granted.receipt }));
    if (denied.projection.spec) await emit(`${name}.spec-proposal.json`, json(denied.projection.spec));
    const routeMarkup = ({ receipt: r, html }) => `${html ? `<details class="al-offer" hidden><summary>Open optional support</summary>${html}</details>` : ''}<dl class="al-route"><dt>Observed evidence</dt><dd>${esc(r.observation)}</dd><dt>Chosen aid</dt><dd>${esc(r.chosen)}</dd><dt>Why</dt><dd>${esc(r.rationale)}</dd><dt>Support offered</dt><dd>${esc(r.support)}</dd>${r.representation ? `<dt>Host preferences</dt><dd>${esc(r.representation.representation)} · ${r.representation.reducedMotion ? 'reduced motion · ' : ''}${r.representation.captionRequired ? 'captions required · ' : ''}${esc(r.representation.responseModes.join(', '))} response preference (no response control here)</dd>` : ''}<dt>Still unresolved</dt><dd>${esc(r.gap)}</dd></dl>`;
    await emit(`${name}.html`, doc(section.title, `<a class="back" href="index.html">← All lessons</a><article class="al-reader" data-al-reader>
<header><p class="al-label">Separate host fixture · synthetic release ${v.version}</p><h1>${esc(section.title)}</h1><p>${esc(objective.statement)}</p></header>
<ol class="al-lesson">${[...section.blocks].sort((a, b) => a.order - b.order).map(b => `<li><section data-block="${esc(b.id)}"><h2>${esc(b.accessibility.heading_label)}</h2>${b.payload.paragraphs.map(p => `<p>${esc(p.text)}</p>`).join('')}</section></li>`).join('')}</ol>
<section class="al-controls"><h2>Optional support</h2><p>Released text above stays unchanged. The host can offer support here, at the selected block, or continue without it.</p>
<p><strong>Self-report (not an attempt):</strong> ${esc(base.selfReport)}</p>
<label><input data-al-consent type="checkbox" disabled> Let the fixture use the synthetic attempt in this view</label>
<div class="al-actions" hidden><button type="button" data-al-reach>Offer at this block</button><button type="button" data-al-withhold>Continue without the aid</button></div>
<p role="status" data-al-state>The host hasn’t offered an aid.</p><div data-al-view>${routeMarkup(denied)}</div>
<template data-al-route="denied">${routeMarkup(denied)}</template><template data-al-route="granted">${routeMarkup(granted)}</template>
<noscript><p>The released lesson is available. Changing consent or offering support requires JavaScript.</p></noscript></section>
<details class="al-inspect"><summary>Inspect host cases and compatibility</summary><p><a href="${name}.receipt.json">Decision and release readback</a>${denied.projection.spec ? ` · <a href="${name}.spec-proposal.json">Native chart spec proposal (not a release artifact)</a>` : ''}</p>
<ul>${cases.map(([id, title]) => `<li><a href="${id}.html"${id === name ? ' aria-current="page"' : ''}>${esc(title)}</a></li>`).join('')}</ul>
<p>Unsupported in the inspected AL Reader:</p><ul>${limits.map(x => `<li><strong>${esc(x.label)}:</strong> ${esc(x.issue)} <a href="${x.name}.html">${esc(x.note)}</a></li>`).join('')}</ul>
<p>These precomputed variants use synthetic records only, not a browser privacy boundary. Consent and display choices reset on reload; nothing here is graded or saved to AL.</p></details></article>`, 'al-page'));
  }
  console.log(`AL-shaped reader fixture: ${cases.length} cases, immutable release digests, 3 unsupported projections.`);
}
