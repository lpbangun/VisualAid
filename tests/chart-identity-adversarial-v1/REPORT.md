# Findings: independent frozen chart-identity suite v1

**Delivered:** reusable public-package offline Chromium suite, frozen baseline receipts and SHA-256 kit. **Baseline fails meaningfully, not just on a fixture assumption:** 28 cases, 23 pass, 5 fail; all 11 ordinary/multilingual controls pass. Reviewer is not the owner of final acceptance; no product repair, product acceptance, commit or deployment is claimed.

## Exact identity and execution

- Baseline: `/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/candidate-4edbe31/`, commit **4edbe318a238d19a7647f34054a9009fc73fd5b0** as verified by Coder. This is an exported tree, not a Git checkout; I did not independently re-prove Git tree identity.
- Actual `@visualaid/core` 1.3.0 tarball SHA-256: `762e37152bbf6300951e467f03cd5e491848ba025d9660a0c1b90c9b2d82f319`. All **34** packaged file members independently hashed equal to the frozen candidate before isolated extraction. Complete member map: `baseline-package.json`; exported browser asset hashes are also in each result and `baseline-summary.json`.
- Runtime: Node **v26.8.2**, Chromium **149.0.7827.55**, widths **320/390/1280**, device scale 1, reduced motion, fonts ready, two animation frames before measurement. File-only offline browser testing; no installation or external browser service.
- Exact commands and reuse/integration procedure: `README.md`. The package is resolved by its **public** `@visualaid/core/explainer/v2` subpath through an isolated consumer bridge; browser assets are exported asset URLs. Supplied package/source is not modified.

| Executed group | Cases | Passed | Failed | Aggregate observations* | Assertion failures | Exit |
|---|---:|---:|---:|---:|---:|---:|
| all | 28 | 23 | 5 | 1096 | 111 | **1** |
| control | 11 | 11 | 0 | 462 | 0 | **0** |
| regression | 17 | 12 | 5 | 634 | 111 | **1** |
| all, independent repeat invocation | 28 | 23 | 5 | 1096 | 111 | **1** |

All four runs have zero infrastructure/fixture compatibility failures. The two all-group JSON files are byte-identical. *An observation is a record of related booleans/counts, not a distinct fixture or viewport: it includes lifecycle and interaction records as well as visual measurements. All-group includes 468 layout measurements, 156 public save/readback/reopen checks, 26 host archive/reopens and 78 fresh browser contexts.

## Actual old-fail results

1. **Cross-script equal-glyph name channel:** `cross-script-a` uses Latin A and Cyrillic А; `cross-script-o` uses Latin o and Cyrillic о. Both compile without diagnostics and choose direct names in every measured view. Independent canvas probes at computed text styling yield an equal nonzero raster pair; actual SVG text boxes agree in dimensions. X paints and A/B differ, qualifying the local measurement. Each case fails visual identity and the instruction-channel check in **18** measured views (initial, focus, remount, resize-away/return across the three starting widths). These are **font-local collisions**, not a claim that all fonts or scripts behave alike.
2. **U+2800 BRAILLE PATTERN BLANK:** zero painted name ink despite a positive-sized SVG text box; accepted without a host diagnostic and used as a direct name. **18** visual-identity and **18** instruction failures, plus one missing-author-diagnostic assertion. Width alone is not proof of a useful name.
3. **U+200B ZERO WIDTH SPACE and U+2063 INVISIBLE SEPARATOR:** each has **one missing-author-diagnostic failure only**. The visible stable identifier channel, exact names/values/order and instruction checks **pass**. Do not turn these into mapping-failure or data-loss claims.

The 111 failed assertions are repeated checks of **five cases**, not 111 independent defects. The instruction failure is intentionally conditional on the measured identity channel and is not independent evidence from a language model.

## Controls, preservation and corrected assumptions

All 11 valid controls pass: ordinary labels, varied short labels, `1` versus `01`, accent distinctions, Han, Arabic, Hebrew, Cyrillic, Indic, legitimate Persian joiners and case variants. Numeric author names mixed with long labels, alternate numeric/symbol namespaces, normalization/ignorable variants, bidi controls, long labels and 16 dense categories also exercise the existing repaired mapping, rather than assuming a particular width always selects a particular mode. Empty and ordinary-space-only inputs are intentionally invalid diagnostic controls and pass their targeted public-API diagnostics.

Every all-group check of exact raw key names, values/units, source order, table contents, zero-baseline proportional geometry and focus binding passes (**468** observations each). All **156** saved states and **26** released-archive reopens pass. All **78** context error/request checks pass. Thus the frozen baseline preserves original characters, values and order even where its direct-name instruction is unsafe.

Pre-freeze calibration corrections are retained in `REVIEW.md`: JSON object property order was not a persistence defect; a 1–4 CSS px inline horizontal overhang within key padding was not a misbound category. The final key-association oracle checks the correct vertical entry and overall key containment, rather than demanding every inline fragment stay inside a grid content box. Those fixture assumptions are not frozen as failures. Independent source/aggregate reviewers corroborated the substantive failure classification and controls; no rendered snapshots were supplied to them.

## Acceptance policy and next action

Safe alternatives remain open: targeted author diagnostic/rejection for ambiguous names, or useful stable identifiers preserving exact input. Blank-name diagnostics are a separate obligation from learner mapping. There is no requirement for UTS#39, a particular replacement label, border, digit-only badge, left-side ID, script rejection, or one fixed name/key mode at a width. A visible one-to-one mapping plus true channel instructions is the intended invariant. A blanket multilingual/numeric refusal fails controls.

**Next useful action:** Coder verifies the manifest, then the already-created sole-writer card `t_27fffd6a` commits the exact allowlisted kit after the independent scene repair. Brief a later product fix against the frozen suite; do not modify this suite to make a product change green. Run all controls and regressions on the next supplied package, then independently inspect fixture-specific hardcoding. Final product acceptance remains Coder/Logani's decision.

## Material limits

- Font-local canvas probing plus SVG boxes is not a screenshot/pixel-equivalent SVG oracle, universal spoof detector, or cross-platform font guarantee. Only aggregate booleans/counts leave Chromium; canvas pixels are transient local computation, never sent to a model or retained as images.
- The current observation adapter targets the v2 public rendering contract: SVG bar primitives, key/table, entity/focus attributes and native select. Selector-only overrides are supported; a materially different representation/attribute/API needs independent adapter/version review. A selector incompatibility is not evidence of a product identity defect. English instruction relations are bounded machine checks, not general semantic truth or learner-comprehension validation.
- No real authors, learners, restricted sources, photos, credentials, private store internals, full AT/screen-reader, theme/contrast/occlusion, browser zoom, user stylesheet, all-Unicode or all-chart testing. No full `verify-visualaid` build, live worktree inspection/write, model-backed product run, public hosting, production or paid service.
- Actual parent session route: **openai-codex / gpt-6.1-sol**, explicitly pinned by this card/runtime, not the role's usual DeepSeek default. Two native independent review children reported the same model; reported incremental child cost was 0/included. Total parent inference tokens/billing were unavailable; no separate paid inference/API was invoked. Chromium tests themselves use no model.
- Model evidence intake was limited to source text, retained report text and aggregate booleans/counts. Earlier review reports describe a synthetic snapshot deviation; this suite did **not** repeat that workflow.

## Retrievable deliverables

All files below live under `/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/chart-adversarial-suite/`:

- `run.mjs`, `cases.mjs`, `measure.mjs`: standalone reusable test source.
- `frozen-baseline/{all,control,regression,repeat}/result.json`: frozen actual aggregate outputs.
- `baseline-package.json`, `baseline-summary.json`: exact package identity/member hashes and compact computed results.
- `README.md`, `REVIEW.md`, `REPORT.md`: command, integration, independent validity review and findings.
- `verify-manifest.py`, `manifest.json`, `SHA256SUMS`: machine-verifiable frozen allowlist.
- `chart-adversarial-suite-v1.zip`: downloadable allowlisted kit, excluding unpacked product, symlinks and calibration artifacts.
