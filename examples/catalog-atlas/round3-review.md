# Round 3 integration review

## What changed

Merged Process/Structure, Space/Scene, and Image/Language/Probe separately onto the Quantity branch. The atlas and both hosts use one inspector (`src/catalog/lib/inspect.mjs`) for SVG data, DOM/MathML parts, links and keys, diagram routes, continuous curve tracing, and projected geometry. The shared frame draws the focus ring, popup and status line; native controls retain their own keyboard stops. The A2UI visual no longer adds a redundant stop when an inspector is present. Guided stages that expose addressable parts mount the same engine without replacing their controls or prose links. Existing photos, annotation positions, and attribution were retained.

The family marker keeps its glyph and hue. Color assignment for data series starts at accent blue (or the fixed checked scatter set); signed splits retain two hues. The spec now states that distinction. The old rule that the first series inherited the family hue conflicted with this round. A solid's projected bounding box is useful for inspection but is not an occlusion-aware silhouette. A bent stroke's bounding-box center can be empty; the browser test uses the middle of the stroke in that case.

## What I saw

Opened `views-v2/chosen.html`, the frozen notebook bar, line and sampled-dot specimens, and the built atlas and hosts in offline Chromium. Captured at viewport widths 1200 and 390, DPR 2. Compared paired shots for the dot strip, box summary, step flow, hierarchy, annotated photo, token strip, stone column, function plot, sampler, A2UI drawing-time bars, and the first interactive stage of each guided explainer. The gallery captures are in the family folders under `screenshots/`; the paired integration specimens are in `screenshots/round3-integration/`.

The first merged pass had tooltip labels breaking mid-word, photo status lines with a stray colon, function tooltips hiding part of the equation key, and a shaft highlight that only boxed a small patch at its pin. I re-shot after addressing those defects. The final phone function specimen shows the equation and the selected point together. The shaft box now follows the whole part's projection; it can cross a foreground part. The dot-strip shot shows the selected pupil at one of several repeated values, and the advanced box plot uses blue, green and violet with named, shaped groups.

## What the tests do and do not show

The consistency test passed in Chromium without SVG text-overlap exceptions. It checks the built figures at both levels and widths, including extra specimens of the same level, and samples up to 12 visible inspection targets per figure in its initial state. It checks the 12.5 CSS px floor at both widths, not the separate 14 px desktop aspiration. It samples actual painted-center hits; it does not exhaustively drive every possible slider, camera angle or alternate state. Some kinds intentionally have native controls or a static presentation rather than datum inspection. Family tests provide additional exact-hit, keyboard, forced-colors and fallback coverage.

Remaining visual differences: some dense diagrams and projected scenes need a reserved lane, which can put the tooltip farther from the active part than an overlay would, and leaves blank space when idle. In a tight flow, a nearby tooltip can still cover another step while leaving the focused step clear. Keys that double as annotation lists or controls still have family-specific layouts. The guided stages share the frame and engine but do not all expose every drawn primitive or exact value (for example, the chemistry speed-bin inspection can report only a bin name). Small labels in some guided stages still need a separate typography pass. I did not individually open every archived capture or certify all figures as print-ready. No independent typography or contrast audit, other browser engines, live image acquisition, or production host verification was performed.

## Verification

With `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs"`:

- `node --test tests/*.test.mjs` — 103 passed, 0 failed, 0 skipped.
- `node --test tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` — 348 passed, 0 failed, 0 skipped.
- `node scripts/catalog-check.mjs` — passed all generated table, palette and capability checks (80 kinds; closest red–green simulated neighboring pair 20.0, minimum 8).

Regenerated with `node scripts/catalog-check.mjs --write`, `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs` and `node examples/catalog-explainers/build.mjs`. Used the four atlas family capture scripts (`capture-quantity.mjs`, `capture-diagrams.mjs`, `capture-spatial.mjs`, `capture-media.mjs 1200` and `capture-media.mjs 390`) and `capture-round3.mjs`. No dependencies installed or remote content fetched. Updated older catalog assertions to check the new fixed palette order and all eight distinct catalog glyphs, the two labeled native state controls per state-machine specimen, the actual A2UI inspector focus stop, and the current 3D phone aspect ratio, keyboard orbit chord and part selector. No v1/v2 implementation, frozen fixture or hash was edited.

## Fix pass 1

The shared inspector no longer chooses a distant corner or covers the least-bad group of marks. It checks eight local anchors against plotted marks, SVG and HTML labels, keys, controls and protected strokes. A local tip has a caret; when no clear position fits, the same reading docks in a lane reserved at mount. Crosshair chips are drawn outside the plot and omitted when a printed tick, mark or label already occupies that space. Pinning now has a visible label. The keyboard focus outline follows the figure frame where the inspector is its direct child.

I captured Quantity at 1200 and 390 CSS pixels, DPR 2, offline. I opened the advanced specimens as contact sheets across all 17 kinds and opened individual multi-line, stacked-bar and part-whole hover captures at full size. Stat is intentionally static. In the first captures the old tooltip could sit far from the active point, dense mobile markers hid traces, and the waffle key competed with the plot. Intermediate captures revealed a misleading −10 tick on a nonnegative line chart and an area tip covering the fill; I removed the artificial tick and protected the fill, then re-shot and reviewed line, multi-line and area at both widths. Captures are in `screenshots/fix-pass-1/`. The reserved lane still leaves idle space, particularly when a local overlay fits. I did not individually inspect every introductory PNG at full size or certify the atlas as print-ready.

The audit JSON files did not include IDs. References below use the file's directory and one-based record number; ranges include both endpoints. “Addressed” describes a code change, not independent visual approval of the specific original interaction. Unlisted ranges are explicitly not closed.

| Audit records | Status |
|---|---|
| quantity-b 1–9 | Addressed: local placement, axis chips, shaped swatches and separate comparison rows, lighter phone markers and consistent event notes. Short leaders can still appear on displaced end labels. |
| quantity-b 10–17 | Addressed: nonoverlapping tips, inset frame focus, desktop bar labels that include amounts without a redundant key, fixed waffle key template, larger solid cells, per-cell ordinal in the dock. |
| quantity-b 18–23 | Addressed: padded scatter scales, no doubled baseline, legal local/docked tips, no overprinted guide labels. Both readings are always in the tip, but an axis chip is not guaranteed. Exact coincident samples share a hollow marker and list all matching series. |
| quantity-b 24 | Partial: thinner mobile scatter symbols; kept the required all-pairs scatter palette and above-plot key rather than applying the line palette. |
| quantity-b 25–35 | Addressed: padded slope endpoints and protected strokes; segment-centered values or a leader for narrow segments; closing ticks; currency written `$8 million` in the inspector. A highlight at zero can still touch a baseline. |
| quantity-b 36–47 | Addressed: compact headline treatment, attached cutoff label, consistent outside-end values, threshold key, balanced exact values with a spanning unit header and no synthetic trailing zeroes, table row/cell inspection. |
| quantity-a 1–4, 6–22, 24–34, 36–49, 51–63 | Addressed in the shared placement engine and/or Quantity layout. Axis chips are conditional; group keys are retained where labels do not fit directly, and box-body hover selects the nearest summary statistic. The five-year and signed charts are still readable without hover. |
| quantity-a 5, 23, 35, 50 | Partial: the lane is shorter and the hint is at its start; the median is identified and the axis has more ticks, but tightly clustered samples still stack at 390; box anatomy is still called out only on the first group; heatmap retains some space before its exact-cell disclosure. |
| process 1–71; structure 1–83 | Shared hover-placement, focus and resting-hint changes apply, but these files are **not closed**. Diagram routes, badge and title fit, static alignments, tall phone legends and individual controls need a follow-up with their own screenshots. |
| image 1–35; language-probe 1–55 | Shared placement and currency formatting apply, but these files are **not closed**. No photo pixels, credits or annotation locations were changed. Mobile hotspot visibility, image registration, language typography, and the Probe-specific state and layout findings remain. |

Specification discrepancy: the prior tooltip text in `CATALOG.md` explicitly permitted least-bad overlap; this pass requires a clear candidate or a dock. A fixed dock and zero layout shift necessarily trade some resting space for reliable inspection. The catalog also explicitly requires the checked scatter-only all-pairs palette, so using the multi-line palette to satisfy quantity-b 24 would contradict it.
