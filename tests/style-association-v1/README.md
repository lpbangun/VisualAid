# Live-style association regression suite — frozen v1

## Purpose and contract

Public `@visualaid/core/explainer/v2` consumer tests for charts **and scenes**. No product helper is imported. The input is an independently packaged candidate, never a live worktree import. The suite's output is ordinal/enumerated/boolean/numeric aggregates, not rendered text, DOM/AX dumps or images. No screenshots are taken, including transient/in-memory ones. Do not run the older `font-canvas.mjs` as part of this suite.

**The invariant:** a reported verified association must be supported by the currently assessed required surfaces. If the host paint/backdrop/visibility or measurement cannot be reliably assessed, report unverified with useful author/host remediation. A name or key with no visible paint is not a readable association. A safe visible replacement, complete text/no-fit or truthful author outcome may replace the original mode; no particular repair algorithm is prescribed. Preserve exact identities, supplied values/order, selected scene endpoints and authored geometry. Do not defeat the host stylesheet to manufacture a pass. A host can hide the entire aid; the correct answer then is not a magical readable fallback.

### Freshness — two separate checks

1. **Read-time:** mutate host styling and call public `inspect()` in the **same JavaScript task**, before a mutation/resize callback can run. The return must reflect actual current computable styling. No arbitrary sleep before this assertion.
2. **Automatic active-journey reconciliation:** on a separate fresh archive-reopened preview, mutate host styling and do **not** call `inspect()`, focus a control, resize, remount or otherwise trigger the product. Within **3,000 ms**, the observable preview must become a supported association or update its actionable author finding. A later inspection must be truthful too. The browser-side observer samples DOM/style aggregates; it does not call the product. Its sampling cadence is not a required product polling frequency.

**Why 3 seconds:** this local active/connected journey affords two opportunities even to a roughly 1-second design proposed by the advisor, plus a full second of scheduling margin. It is intentionally much looser than the observed baseline's functioning scene style fast paths (under 100 ms in development), but finite enough to catch the CSSOM chart state that otherwise remains stale indefinitely. The old candidate passes safe-style controls while failing real immediate/automatic paint/font assertions. It is an evaluator threshold for this bounded local journey, not a newly asserted universal web or production SLA, and does not mandate a 1 Hz timer, an observer type or additional lifecycle machinery. Slow/suspended/background execution has no such bound. See final run receipts for actual pass/fail latency aggregates.

**Real stale window:** CSSOM edits have no universal browser mutation event. Automatic reconciliation may therefore lag the learner-facing style change for a bounded interval. This suite neither claims nor demands zero learner-side latency; immediate means *when `inspect()` is explicitly called*. It does not certify every frame during a transition. Zero latency cannot be inferred from passing this suite.

### Supported witness, not compositor truth

`oracle.mjs` independently reads the selected surfaces, ancestor visibility/opacity/effects and resolvable solid backdrops. It computes sRGB contrast using the standard luminance formula; 4.5:1 is the existing compiler theme floor, not a new accessibility-conformance claim. Stress values are far from that boundary. An opaque nearer backdrop can shield an ancestor background image; ancestor opacity/filter/blending still affects the descendants. Gradients/effects without a separate reliable compositing witness are uncertain. The oracle does not copy or call a product admission/signature helper, compare literal fixture names or use SVG-to-image round trips. A tiny local canvas counts ink for an independently qualified CSSOM **font** witness only; it does not establish DOM paint visibility or reproduce the product's glyph-collision algorithm.

Required surfaces are the currently rendered chart names and key names/values; in keyed mode the SVG and HTML keys too. Mixed scene mode includes active SVG names, active SVG badges, their key tokens/names/descriptions and visible relationship-name text. Text fallback checks its part/name/description text. Data preservation is distinct from readability: a closed table/disclosure can preserve data without proving a visible map. Plain direct, keyed, mixed and text/no-fit baselines are all exercised.

Public verified interpretation: use `observation.association.verified` when provided. For the exact old API lacking that sibling, `measured:true` in direct/keyed mode without an unavailable finding is its legacy claim of a checked association. Legacy text/unmeasured does not claim a verified drawing. No sibling field is required merely to satisfy the test. Assertions require behavior, not exact diagnostic sentences. The small repair-vocabulary predicate accepts several actions; it is not a semantic author-advice evaluator.

### Coverage

- 320, 390 and 1280 CSS-pixel controls: ordinary charts/scenes, Han/Hebrew charts, 16 ordered chart rows, repeated scene instances and deliberate no-fit text scene.
- Direct, keyed, mixed and text outcomes; real select/rail keyboard focus; normal and focused weights; archive/reopen. Hidden hosts are intentionally not required to accept keyboard focus.
- Fill opacity, transparent SVG/key text, WebKit text fill, both SVG and HTML badges, chart value text, very low contrast, ancestor opacity/visibility; gradient backdrop, blur, blend, mask and clipping uncertainty.
- CSSOM `insertRule` paint and font, `adoptedStyleSheets`, styles within a shadow root, ordinary stylesheet insertion, benign host theme, dynamic colour transition and a `transition:none` negative control.
- Throwing/null style, throwing SVG metrics and missing canvas **at mount**: truthful unverified, complete data and useful remediation; explicit remount retry after capability restoration. The suite does not invent a requirement to periodically discover arbitrary JavaScript API replacement while all styles are unchanged.
- `destroy()`, host removal and injected hidden/pagehide signals: after a 3-second grace, a 3-second quiet window has no additional product style/metric/canvas work. Return-to-visible/pageshow remains usable. These are synthetic lifecycle-signal tests, **not** a real browser BFCache, OS minimisation, memory-retention, timer-count or battery test. No particular cleanup implementation is required; quiet intervals cannot prove permanent absence of future work.
- Source-backed synthetic deny/unknown canaries: writer brief/compile/preview/reopened preview stay private; human projection retains data; model receives only aggregate booleans. Public inspection/state exclude private text, names and raw font/paint signatures. Runtime findings are checked against ordinal IDs; scene endpoint identity remains available through its public identity projection. Writer save is rejected without a write; released human save is read back via an in-page host CAS store and remains unchanged/private. Public archive equality and snapshot key/value checks are independent of style diagnostics.

### Bounded scope and limits

Qualified locally on Linux with existing Chromium 150 and 154 binaries; these are **two revisions of one engine**, not Firefox/WebKit or general cross-browser acceptance. No other engines were installed. The font transition requires installed Unifont to draw U+2800 initially and system-ui to leave it blank; both positive-control and target ink predicates must qualify in each run. A failed witness qualification is a portability/test-input issue, not proof of a product defect.

No claim of accessibility conformance, assistive-technology usability, universal Unicode distinction, hostile arbitrary CSS support, overlay/occlusion correctness, arbitrary transforms, complex colour-space compositing or an exhaustive font/browser/style envelope. Unknown is honest. A future deliberately widened support envelope or changed public DOM contract needs a versioned independent suite review, not a builder edit to this frozen gate. This suite assumes the currently exported semantic DOM classes for observation; it does not prescribe runtime internals. A surviving-element paint witness detects host-style overrides; it is not an anti-tampering proof against malicious DOM replacement.

## Run and copy unchanged

Copy the eight core files listed by `CORE-SHA256SUMS` together; no path edit is needed. Keep old v1/v1.1 suites unchanged. All run output directories must be new. `--package` is an extracted package, not source. The runner creates an isolated consumer symlink, imports the **named public API**, and copies only public assets. No install, build, lifecycle script or network service is needed.

```sh
S=/absolute/path/to/style-association-suite
PW='/home/logani/projects/Absolute Learning/node_modules/playwright/index.mjs'
CH=/home/logani/.agent-browser/browsers/chrome-150.0.7871.24/chrome
# TMPDIR must be the permitted existing runtime scratch root (keep its path short).
python3 "$S/prepare.py" --source /absolute/immutable/export \
  --revision EXACT_REVISION --out "$S/new-package"
python3 "$S/receipt.py" --receipt "$S/logs/new-all.json" -- \
  node "$S/run.mjs" --package "$S/new-package/unpacked/package" \
  --playwright "$PW" --chromium "$CH" --out "$S/new-all" --group all
# A control-only replay must pass too:
node "$S/run.mjs" --package "$S/new-package/unpacked/package" \
  --playwright "$PW" --chromium "$CH" --out "$S/new-control" --group control
# group adversarial is available for focused reproduction.
# Verify frozen source before/after a repair run, from S:
sha256sum -c CORE-SHA256SUMS
python3 verify.py --manifest MANIFEST.json
```

Run exits 1 for failed assertions, unexpected page errors or blocked non-file/data requests; 0 means the selected bounded cases passed. Launch/import errors are infrastructure, not an old-fail result. `prepare.py` records all packaged member hashes and equality to the supplied export; the revision is explicitly caller-asserted, not inferred from a tarball. Independently verify Git/export identity before assigning that label.

`CORE-SHA256SUMS` is the one-time source freeze. `MANIFEST.json` and `SHA256SUMS` seal the final evidence (excluding their own recursive hashes and the ZIP itself). The final ZIP's digest is supplied on the card. Development failures/validity corrections remain in receipts and are not counted as frozen baseline proof. After freeze, no assertions or core files are changed. Coder can verify the immutable gate, copy/commit it unchanged, then authorize the existing repair card. Passing the repaired candidate is a later implementation/evaluation decision, not a claim made here.
