# Conclusion: correct the stage, retain the failure

**v1.1 is a separately authored successor test kit, not a product fix.** It removes the contradicted demand that a font-blind Node compiler diagnose actual browser blankness for admitted U+2800/U+200B/U+2063 names. It instead demands targeted, truthful, actionable live mounted-author findings and safe learner association, including font/focus/archive transitions. Empty/ordinary-space diagnostics remain at input/compile. All original fixtures and noncontradicted predicates remain.

Evidence date: 2026-11-24 (final receipts completed before 11:40 CET). Owner/return path: Coder via native `t_c126aa43`. Scope: isolated `/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/chart-adversarial-suite-v1.1/`, no product/shared-worktree changes.

## Exact source and package

- Repository revision: `9bc01e5b09bf85db029ccaf75e77e2aca5e6e101` (frozen test-only parent).
- Original external suite manifest: `0fc88701e7b82bb467c0fedcfe34cf27030b0fd1bbf667f1c97e72be2e9b4bb0`.
- Independently verified every one of its 13 listed files against original external bytes, preserved copy and exact Git blobs. Original manifest/SHA256SUMS and old 4edbe31 baselines remain unchanged. `cases.mjs` is byte-identical.
- Fresh `git archive` export, offline `npm pack --ignore-scripts`, isolated unpacked package. All 34 package file members independently match both exported source and exact Git blobs. No repository package self-reference was used.
- Actual npm tarball SHA-256: `e9fad9fc11cdee1cb539d39e3a954ce0084454b9c68c03ae6f26888b1ad63f62`.
- Runtime asset: `63d912d431a98ed717a489a9fc89eadf7763d422c82734b6878a168e2df2210e`.
- Style asset: `e1b82290cabde2be96ea51908d49da7de14a2de606795a624d4c07bd534151f6`.
- Store asset: `286e9c2a2eb0dd59ee6a48b8ea2e431dd60437efd1e039e8a1d787cb8e238054`.

Full package/member/browser/font hashes: `package-source.json`. Source/old-kit preservation proof: `source-verification.json`. Commands: `COMMANDS.sh`; canonical raw aggregate receipts: `receipt-baseline/`.

## Why v1's assertion was invalid [observed + tested]

Frozen `preserved-v1/run.mjs:25–26,48–53` only considers constructor/compile diagnostics for `blankAuthorDiagnostic`; the browser mount comes later (`:69–89`). Its own paint oracle reads computed browser fonts (`preserved-v1/measure.mjs:64–108`). Exact-parent `index.mjs:172–180` binds chart data without a browser/font input. The original builder's question in `/home/logani/oprun-evidence/engineering-fleet/pi-lane/t_e33958d5/card-1795514946/QUESTION.md` was therefore independently substantiated, not accepted merely on the builder's assertion.

Fresh same-archive/same-mount U+2800 results at 390 px:

| Inherited font | Canvas first-name ink | Actual key-name changed pixels | Actual direct SVG-name changed pixels |
|---|---:|---:|---:|
| system-ui | 0 | 0 | 0 |
| locally installed Unifont | 32 | 24 | 48 |
| return to system-ui | 0 | 0 | 0 |

The pattern holds in overview/focus and is repeated after public archive reopen on a writer mount. Nonblank controls paint; raw names/values and geometry are separately checked. U+200B and U+2063 remain zero-ink in both tested fonts and already have a usable ordinal mapping on this parent, but still lack required author findings. Nonzero glyph painting is not proof of useful category meaning; human semantic review remains necessary.

No screenshot/DOM/AX/raw raster was saved or sent to a model. Scripts compare transient attached-name before/hidden paint buffers locally and emit counts only. Exact canonical rows are in `receipt-baseline/font-canvas/result.json`.

## Baseline results [tested]

Node `v26.8.2`, Chromium `149.0.7827.55`, offline, device scale 1, reduced motion, original widths 320/390/1280. No selector override.

| Suite/selection | Passed / cases | Failed cases | Failed assertions | Exit |
|---|---:|---:|---:|---:|
| Unchanged v1, fresh same-parent package replay | 23 / 28 | 5 | 111 | 1 |
| v1.1 original cases, all | 20 / 28 | 8 | 702 | 1 |
| v1.1 original multilingual/clean controls | 11 / 11 | 0 | 0 | 0 |
| v1.1 added font/canvas/privacy | 2 / 13 | 11 | 396 | 1 |

Zero fatal/compatibility failures, page errors, forbidden requests or incomplete journeys in canonical receipts. Complete canonical replay aggregates are byte-identical to the preceding full replay. `baseline-summary.json` records this mechanically.

Original-case failures remain `cross-script-a`, `cross-script-o`, `braille-blank`, `zero-width-blank`, `invisible-separator`; new mounted-author checks also reveal missing collision findings for `nfd-equivalent`, `nbsp-equivalent`, `ignorable-equivalent`. Their original safe-mapping policy is retained; the adopted author-warning requirement applies when they are actually paint-identical. No data loss is claimed. Counts repeat across widths/stages/author paths; they are not 702 independent defects.

Added cases: five same-mount font round trips, six null/throwing/transparent-canvas cases, and two denied/unknown synthetic source-backed canary controls. Both privacy controls pass. Font/canvas cases fail for absent chart diagnostics and/or unsafe association/unavailable fallback, not because the independent oracle failed. One preliminary fault-injection/oracle error is retained and excluded; `REVIEW.md` explains the correction.

## Public API finding and minimal contract [observed + proposed]

The exact parent has **no chart diagnostic inspection channel**: `src/explainer/v2/index.d.mts:114–123` and `runtime.js:576–580` expose scene label observations, not chart findings. `host.render(compiled)` is explicitly human-only; `host.authorPreview(compiled)` is separately filtered (`index.d.mts:88–90`, `index.mjs:252–267`). Preview state saves are forbidden (`runtime.js:571–574`), so the original released save/readback/remount protocol remains separate.

`CONTRACT.md` proposes the smallest additive public inspection header, `inspect().charts`, with view ID, truthful measured/mode flags, exact 1-based bar ordinal findings and complete key binding. It keeps existing public headers and prohibits author/source prose in model-facing observations. It is an **explicit proposal for Coder to adopt**, not a claim that the current API promised it. No direct private-store writes or hand-edited projections were used. Static diagnostics or stored warning fields cannot satisfy the live checks; full font round trips reject stale/always-blank findings.

The tests accept implementation-independent warning wording within a bounded English issue/repair vocabulary, and use original versioned markup selectors only for observation. They do not prescribe a particular paint helper, signature algorithm or rendering strategy. Correct target ordinals, actual painted/key association and truthful finding kind are required—not merely text containing “label”.

## Preservation and review

`ASSERTION-MATRIX.md` specifies every changed/added assertion and enumerates retained original predicates/protocols. `case-assertion-matrix.json` has all 28 original IDs with exact old/new check frequencies. `run.mjs.diff` is limited to version/import, corrected stage assertion, mounted-projection observation plumbing and its new guard. `measure.mjs.diff` only introduces the clean test-oracle canvas realm for added hostile-canvas cases; normal original predicates are unchanged. `cases.mjs.diff` is empty.

Independent source/API review confirmed the defect. Independent authored-test review found five holes; all were corrected and exercised: original identity/geometry checks on author paths, meaningful font transition qualification, full reopened-writer transitions/stages, exact visibility restoration and truthful keyed-mode reporting. `REVIEW.md` records scope and corrections. No passing product diagnostic implementation exists on this parent, so a positive runtime-warning implementation/acceptance result cannot be claimed.

## Limits, route and next action

Actual parent-session identity: `openai-codex/gpt-6.1-sol`, explicit card model/provider override; no route switch requested or fallback receipt observed. Both native read-only helper receipts report `gpt-6.1-sol` and included cost `0.0`; main token/cost accounting is unavailable. No model call exists inside the tests, and no paid retrieval, installation or service was used. Final Chromium temporaries are rooted inside this evidence folder; earlier preliminary launches used the runtime's managed ephemeral TMPDIR (disclosed, no durable task evidence intentionally written there). No public service, product/config/profile/skill edit or repository commit was made.

Not checked: candidate product implementation, full unrelated `./verify-visualaid`, whole-goal/product acceptance, all fonts/platforms, noisy-canvas variants beyond these three failure modes, near-confusables, semantics, screen-reader/contrast/occlusion conformance, unbounded-chart performance. The local font transition is qualified, not universal; absent transition/paint qualification yields compatibility exit 2.

**Next useful action:** Coder inspects this manifest, exact assertion matrix and proposed public header; adopts/adjusts the public contract independently if needed, then supplies the immutable kit/path/hash to the original builder at its safe checkpoint. Keep v1 and historical baselines unchanged. The builder must not edit either frozen suite or satisfy warnings with source leakage/static code-point rules. Coder/evaluation owns post-build proof and any product acceptance decision.
