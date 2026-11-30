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

## Fix pass 2

The readout is now the dock: 18 px of text on desktop and 54 px on a phone, with 8 px separation from the drawing. Focus, pinning, and collision-free local tips still work without a tall fallback panel. The row is aligned to the canvas inset. Image annotations use one raster, with numbered pins and matching key badges; tapping a feature scrolls its reading into view. I did not change image pixels or source geometry. The shared inspector now retains an edge's original paint when it draws a highlight and suppresses a popup when its text is already visible. CATALOG.md describes the new contract.

I captured and reviewed one advanced specimen from each family at 1200 and 390, DPR 2, offline, in `screenshots/fix-pass-2/`. The first sheets showed a duplicate definition tooltip on the equation, idle space under the plots, and a timeline card with crowded lines. I removed the duplicate tooltip, tightened the dock, enlarged the timeline cards and re-shot. The phone photo hover was cleared as Chromium scrolled to capture the full tall frame; it is not evidence of a mobile touch pass. The equation highlight still fits too closely around some glyphs. Not every case was visually retested.

Per-finding disposition (one-based JSON record numbers, ranges inclusive). **Not fixed** includes partially addressed or unverified records. A compact shared readout can repair overlap without making the readout visible alongside a mark at the top of a very tall phone figure.

| Audit file | Fixed | Not fixed / remaining work |
|---|---|---|
| `process` | 5–6, 10–11, 13, 16–17, 20–26, 29, 35–42, 45–48, 50–51, 53, 59, 65–66, 69–70 | 1–4, 7–9, 12, 14–15, 18–19, 27–28, 30–34, 43–44, 49, 52, 54–58, 60–64, 67–68, 71. Some dense edge labels still need numbered fallback. State-machine routes need a dedicated crossing review. The sequence scrolls on one row, but every control/state height has not been verified. |
| `structure` | 1–29, 36, 38–44, 47, 49–53, 55–56, 61–65, 68, 73–74, 76, 78–80 | 30–35, 37, 45–46, 48, 54, 57–60, 66–67, 69–72, 75, 77, 81–83. The dock and fill encoding changed; graph routing, split-label fit, matrix scale, table spacing, and set semantics are not fully closed. |
| `image` | 4–6, 9, 11–16, 24, 27 | 1–3, 7–8, 10, 17–23, 25–26, 28–35. The mobile tap path now scrolls to the note, but needs direct verification on the audited specimens. Photo registration and all credit/caption order variants are not closed. |
| `language-probe` | 9, 12–13, 16, 19, 23–24, 30, 39–41, 46, 48–50, 52–53 | 1–8, 10–11, 14–15, 17–18, 20–22, 25–29, 31–38, 42–45, 47, 51, 54–55. The source token is already `0x10`; the reported glyph appearance needs separate visual verification. Playback category hue, Probe controls and all math highlight geometry are not closed. |
| `quantity-a` | 5, 21–22, 50 | 23, 35 and prior-pass caveats remain. Other records retain their Fix pass 1 disposition. Box body and both whiskers have their own records; the phone dot cluster has not been relaid. |
| `quantity-b` | No new closures. | 24 and the conditional gutter-chip/zero-baseline limits from Fix pass 1 remain. Other records retain their Fix pass 1 disposition. |

No `scene/findings.json` or `space/findings.json` was present at the final directory check. General placement and ring changes affect those families too, but the captures are not exhaustive verification of projected shapes or control states.

The base suite and catalog palette check passed. A full Playwright-enabled run was performed and was not green (340 passed, 7 failed, 3 cancelled); it found stale test selectors, a coincident box-body/median test point, diagram label collisions, and browser load failures and timeouts. Selector, hit-priority and several collision fixes were made after that run. The revised checks cover dock size, inset, overlap, local distance and SVG ring style; they do not yet exhaustively test viewport placement or the height of every control state.

## Fix pass 3

The shared inspector gives strokes priority over enclosing areas, uses a 40 CSS px proximity limit for ordinary spatial points, and exposes an offscreen docked reading in a compact viewport-edge chip when it can clear the selected mark. At 390 × 844 the new touch test deliberately positions the advanced meter pin above the bottom of the viewport with the dock entirely below it. It verifies that tapping selects the pin, that the chip and dock contain the same text, and that the chip is fully visible and does not intersect the selected pin. The dock stays in place. The same scenario is in `screenshots/fix-pass-3/image-hotspot-photo-390-edge-chip.png`.

The furnace routes now use side ports for skips and returns instead of crossing the central transitions. The new geometric test checks crossings at both layout widths. Paths retain their source paint and arrows when inspected; some dense labels still use numbers linked to a key. The sequence strip fits on one row at 390, and the mobile live-input editor reserves enough space to keep its selected output and inspection text separate. The inset assertion now measures from the nested Probe canvas when there is one; the tolerance is unchanged. Scene inspection outlines the visible projected part instead of boxing its neighbours. Resetting and changing WebGL view remain keyboard-accessible. The spatial test adds checks for projected outlines, opening the parts picker without a frame shift, and the surface card height on WebGL context loss. It does not assert the height of every possible control state.

Rebuilt the atlas, A2UI and all three explainers offline. Captured and opened 1200 and 390 CSS px DPR 2 sheets for Process, Image, Scene and Space from `screenshots/fix-pass-3/`; I also opened the phone chip, furnace, contour and leaf model separately. The atlas now demonstrates the aligned Aral Sea images in the swipe comparator; the unmatched Kīlauea photographs appear side by side instead. This removes the misleading swipe, not a pixel re-registration of Kīlauea. Credits now use `Source image` plus creator and parenthesized licence/source links, with before/after notes before the shared credit. Not all caption/credit alignments were independently rechecked.

### Space audit disposition

One-based references into `space/findings.json`. A record with multiple complaints remains open unless all were independently checked. Visual fixes made across shared renderers are not evidence that every original target is now correct.

| Records | Disposition |
|---|---|
| 1–6 | Partial. Compact readout and inline level labels; legend and rendered isolines share widths, dash patterns and paint. Traces add coordinates. The plot still does not fill the desktop card; the tracer can overlap an inline label, visible on the phone contour capture. |
| 7–11 | Partial. Removed ordinal fallback from point labels. Not all cage/point labels, grid lines, proportions or the cage ring were independently reviewed. |
| 12–13, 15–16 | Partial. Point labels use names or the keyed name list. Legend ambiguity, label clearance and desktop domain usage remain. |
| 14 | Both introductory arrows are pickable inside their hulls: their painted midpoints select the exact arrow in Chromium at both widths. The old numbered label is gone; other hull highlight positions were not independently audited. |
| 17–24 | Partial. Math keys use an outline rather than underlining, spatial traces use compact numbers and the dock replaces distant or overlapping tips. The additional intercept and precise direct-label/reading treatment remain open. |
| 25–26 | Fixed. The introductory triangle visibly has 3 cm, 4 cm and 5 cm labels at both widths. |
| 27–30 | Partial. Computed lengths are provided for unnamed sides; the reviewed triangle's B–C reads `Length: 5 cm`. Advanced brace and angle clearance and all side readings not individually verified. |
| 31–35 | Partial. Inline names replace ordinal fallback and stroked intervals retain paint; unit/colour semantics, arrow size, and exact picks for all intervals still need review. |
| 36–40 | Partial. Compact formatting removes floating-point noise and names replace ordinal fallbacks. Exact π-fraction formatting, direction arrowheads and all trace placements not closed. |
| 41–47 | Open. Projected marks no longer print ordinal labels as tick-like numbers, and use the same compact dock, but depth cues, series shapes, axes, camera collisions, mobile hover and unit wording need their own checks. |
| 48–52 | Partial. WebGL loss preserves the surface frame height and presents a static fallback. Fallback ticks, triangulation, live facet artifacts, focus geometry and scale layout are not closed. |
| 53–54 | Partial. The surface reading now names the sample by its coordinates and shows three significant digits; the captured reading clears the formula and scale. The exact audited hover positions were not all replayed. |
| 55 | Fixed. The two reviewed captures show 4 m, 3 m and 5 m, with names either directly printed or in the matching line key. |
| 56–57 | Partial. Vector identity is preserved and readings are compact; the exact advanced chart use of canvas and each hover have not been closed. |
| 58–64 | Partial. Removed misleading ordinal labels, changed reading precision, and retained streamlines on phones. Sample-by-sample highlighting, streamline key and label clearance still need review. |
| 65–66 | Partial. The shared ordinary point cutoff is 40 CSS px; the audited Noon and hub positions were not individually replayed with a ruler. |

### Scene audit disposition

| Records | Disposition |
|---|---|
| 1–2, 6 | The tall lane is gone. The reviewed cross-section specimen at both widths has a compact dock. |
| 3–5, 7–8 | Partial. The layer key and proportional drawing remain; direct layer names, every leader clearance, cross-section ring contrast and focus inset are not closed. |
| 9–18 | Partial. The pane uses the compact dock, visible-part outline, normal-font percent output and an overlay picker. Assembled model centring, hidden labels, zoom crop, assembly spacing, swatches and all exploded hover/picker states not independently verified. |
| 19–22 | Partial. Projected outlines replace the shaft box. Static and orbited shaft label placement still need review. |
| 23–24 | Fixed in the reviewed leaf model: ring follows the palisade layer, the reading is below the model, and the two epidermis layers use distinct paint and legend glyphs. Removed the unexplained pale cells. |
| 25–26 | Partial. The islands of pale tissue are gone; exact isolation and the phone callout leaders were not closed. The phone capture still has tight right-side callouts. |
| 27–32 | Open. Shared local placement/dock and paint preservation apply; the circuit leader geometry and exact wire readouts and keyboard states still need individual checks. |
| 33–39 | Open. Shared placement and stroke paint changes apply, but the scale, map colours, stroke proportions, and leaders/keys remain unverified. |
| 40–41 | Partial. Compact readout and line paint preservation; flow origin/leader geometry and flow names still open. |
| 42 | Fixed at the audited midpoint. A real mouse hover on the shaft midpoint of each of the three light rays selects that specific ray, not the enclosing tube, at 1200 and 390. The captures show ray 2. |
| 43–45 | Partial. The reviewed ray state clears the drawing, but guide-scope and tube hovers, the leader attachment points and missing ray key are not closed. |
| 46–49 | Partial. No tall idle lane; simplified motion hint and projected part silhouette. System label placement and short conduit picking remain open. |
| 50–54 | Partial. Live/inactive badges reserve the same width, and projected rings follow the part. The full set of system states, frame heights, callouts and inactive conduit contrast have not been independently verified. |

### Carry-overs from Fix pass 2

| Records | Disposition |
|---|---|
| Process 60–61 | The furnace route crossings are fixed and covered by a geometry test; label density and arrow legibility are only partially addressed. |
| Process 58, 62–64 | Partial. Return routes are attached to side ports; paint preservation, the compact dock and edge chip improve inspection. Full label text, exact Ramping and Soaking states and every control height remain open. |
| Image 1 | Fixed and reproduced by a real 390 × 844 touch with the dock below the viewport. |
| Image 10 | Removed the unregistered pictures from the swipe comparator; they are still available side by side. |
| Image 19–20, 25–26, 30, 34 | Partial. Credit order and author/licence/source grouping are standardized in the changed cases; exact caption alignment, choice of note affordance, equal picture heights and focus treatment are not all closed. |

Earlier audit dispositions otherwise stand. No assertion was removed. In particular, the consistency suite still checks at both widths, but a pass is not proof of every interaction in these tables. The final reread found 54 Scene records (3 blockers, 37 majors, 14 minors) and 66 Space records (4 blockers, 48 majors, 14 minors).

### Verification

- `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node --test --test-reporter=tap --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` — 352 passed, 0 failed, 0 cancelled, 0 skipped. This run used the committed sources and regenerated offline hosts (`6a096b8`). The media atlas, phone diagram inspection, shared atlas inspection, and spatial Chromium tests all passed.
- `node --test tests/*.test.mjs` — 103 passed, 0 failed, 0 skipped.
- `node scripts/catalog-check.mjs` — passed, including the palette check.
