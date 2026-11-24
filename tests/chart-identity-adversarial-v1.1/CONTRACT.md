# v1.1 public mounted chart-observation contract (proposed, not present on the parent)

## Scope and exact API header

Source identity: `9bc01e5b09bf85db029ccaf75e77e2aca5e6e101`, `src/explainer/v2/index.d.mts:72–91,112–124`; implementation `index.mjs:252–305`, `runtime.js:476–582`. The existing public `Handle.inspect()` reports scene `labels`, not chart findings. It does **not** currently satisfy the extension below. Parent failures for missing chart records are therefore expected, not an allegation that an undocumented API already exists.

Minimal additive public header proposed for Coder's adoption:

```ts
interface ChartIdentityObservation {
  view: string; // existing chart view ID, not author/source prose
  measured: boolean; // qualified original-name paint observation, NOT bbox measurement
  mode: 'direct' | 'keyed'; // actual current association channel
  findings: {
    kind: 'blank' | 'collision' | 'verification-unavailable';
    bars: number[]; // ascending, unique 1-based ORIGINAL dataset-row ordinals
    message: string; // truthful human-readable explanation, ordinal references only
    repair: string; // actionable author repair/recheck instruction, no raw labels
  }[];
  keyed: {bar: number; key: string}[]; // complete stable mark/key binding in keyed mode
}
// ADD to the existing inspect() return; retain every existing field:
// charts: ChartIdentityObservation[]
```

This is an **observation/interop contract**, not a prescription for the builder's paint algorithm, caches, class names or warning placement. `charts` must be a live public mount result, not a new field that a test or caller inserts into a stored projection. A separate visible author notice can mirror these findings, but generic prose alone is insufficient. A human/author can retrieve the structured ordinal findings through the supported preview → mount → `inspect()` journey. Warning wording is not fixed; the suite checks a bounded English issue/repair vocabulary and exact implicated ordinals. This is not universal natural-language evaluation.

## Meaning and validity

- `blank`, `bars:[i]`: the exact original name has no ink in the qualified current style/font observation. A positive layout box is insufficient. U+2800 is **not** universally blank. U+200B/U+2063 are also evaluated from current painting, not blacklisted by code point.
- `collision`, `bars:[i,j]`: the two original names have equal **nonempty** qualified paint signatures. Normalized equality, cross-script membership or equal bounds alone must not be described as measured paint equality. The required conservative name/key choice for equivalent variants remains in the unchanged v1 predicates; that policy is distinct from a paint diagnosis.
- A blank/collision requires the correct finding and an actual safe keyed association. `mode:'keyed'` must agree with what is displayed. The key preserves bar→raw name/value linkage; it does not create distinct category meanings. Repair should ask the author to replace/clarify a missing label or make ambiguous labels distinguishable, then preview/recheck.
- When rendering/measurement is unavailable, inconclusive or untrustworthy: `measured:false`, `mode:'keyed'`, a `verification-unavailable` finding covering **all affected bars** (all bars in these complete-failure probes), and a complete distinguishable visible key. Say verification is unavailable; do not fabricate a blank or collision diagnosis. A repair can offer a supported browser/font, retry after fonts settle, and human review. Key fallback is not a claim that painting was verified.
- For these qualified probes, `measured:true` means original-name verification, even when the runtime has already switched to keys. Conservative keyed mode is permissible without inventing a defect. An unproblematic chart need not emit a record; if it does, its findings must be truthful.
- Recompute after font/style/focus/layout changes and after archive reopen; retract a blank warning when the same name demonstrably acquires ink, restore it when the font returns. Do not silently equate languages or claim semantic understanding.
- `keyed` covers all original rows in order, with unique nonblank keys matching the actual marks and immediate raw-name/value entries. Existing paint/geometry/readability/instruction assertions run on **human preview, writer preview, archive-reopened writer preview and released learner mounts**; the new contract cannot substitute a JSON claim for a visible mapping.

## Stage, trust and persistence boundaries

1. `createExplainerHost(brief)`/`compile(draft)` have no browser, computed font or paint measurement. Empty and ordinary-space input retain the original input-invalid diagnostic checks. Admitted invisible/colliding labels must reach mounted checking; a font-blind guess cannot satisfy it.
2. `host.render(compiled)` is a **host-only human preview** (`phase:'preview'`). The type's explicit “Human/learner only … Never give … projection, its mount, or screenshots to a model” restriction still applies, even for a preview.
3. `host.authorPreview(compiled)` is the separately filtered writer projection. Do not rename `render` as safe writer input. The suite passes these only to the offline browser and returns aggregate booleans/counts, never a host DOM/AX/image snapshot to a model.
4. Synthetic `approve` is used only to exercise public release/archive/state protocols; it is not human acceptance. `host.archive`/`host.reopen` recompute bindings. The reopened writer preview comes from `host.authorPreview(reopened.release)`, never a hand-edited projection.
5. Released mount state is saved/read through the public CAS protocol. Preview saves are not expected to succeed (runtime currently restricts save to released mounts). The state header remains `{version,stateKey,stage,opened,reflection}`: observations are not persisted in learner state. Compile diagnostics, archive fields, projection fields and a stored “warning” are **not** substitutes for live `inspect().charts`.
6. No test writes product/private stores, appends fake diagnostic fields to projections or mutates the source brief to tell the runtime a paint outcome. Same-mount font round trips make cached/static “always blank” or absent-warning output fail. Hostile-canvas tests deliberately change only main-realm browser capability before mount; the isolated clean iframe is the independent test oracle, never a provider of product findings. The sole writer must not access harness globals or special-case test IDs (independent diff review still required).
7. All diagnostic fields must be ordinal/fixed-template data, not raw labels, claims, source text, rasters or raster hashes. Denied/unknown **synthetic source-backed canaries** exercise authorBrief/compile/writer projection, mounted writer DOM (locally reduced), `inspect`, `snapshot` and archive-reopened writer paths. No real restricted material is used. Host-only preview legitimately contains the canary; its inspection still must not echo it into the model-facing observation channel.

## Oracle and browser variation

v1's exact local raster predicates remain unchanged when canvas is available. Added probes qualify X/A/B ink and compare actual attached-name before/hidden paint deltas in transient process memory; no screenshots or raw buffers are saved or sent to a model. For unsupported canvas, the unmodified independent predicates run in a clean iframe realm, while the product's main realm gets null `getContext`, throwing `getImageData`, or transparent/untrustworthy readback. A product diagnosis cannot come from the oracle.

Font cases use already installed system-ui (fontconfig: DejaVu Sans) and Unifont, with inherited `--sans` changes on the **same public handle**, both stages, and the full round trip again on an archive-reopened writer mount. A braille blank→painted→blank witness qualifies that these two fonts really exercise remeasurement. If unavailable on another host, `fontTransitionWitness` produces **compatibility exit 2**, not a product-blankness verdict. Replace the independently authorized font-observation configuration only by an independently reviewed version, not a builder waiver. U+200B/U+2063 need not change ink across these fonts; their truthful blank findings must still persist.

This does not solve near-confusables, semantic equivalence, arbitrary bidi shaping, color/contrast, all canvas privacy noise, cross-OS/browser/font behavior, screen-reader conformance or learner comprehension. Test observations qualify these local exact-equality/zero-ink cases only.
