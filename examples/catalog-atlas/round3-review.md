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

## Fix pass 4

Inspection now paints strokes in their original stacking context, beneath labels and arrowheads. The selected stroke keeps its hue and dash phase, gains at most 0.75 CSS px of core weight, and gets a paper-separated blue halo. Shape rings on rectangles, circles and ellipses sit outside the mark rather than replacing its border. A viewport chip can appear only if the dock is fully outside the viewport and the full chip fits in an empty frame rail; otherwise the dock stays the sole reading. A visible chip hides the painted dock copy without creating a second live region. This means there is deliberately no floating reading in the middle of a very tall diagram with no visible empty rail. The photo touch path has an actual empty rail; image data, positioning and credits are unchanged.

I opened the Absolute Learning chosen-layout reference and notebook chart specimens in offline Chromium. In the first atlas screenshots exchange pills hid whole arrows, rock-cycle labels lost their names, staged controller and valve showed numbers, multi-line events were detached notes, and the manor routes crossed. Successive captures exposed a clipped return label, clipped state trigger text and sticky gallery navigation covering the figure. I enlarged or moved pills, spaced the routes and removed the gallery navigation's sticky positioning **for capture only**. I reviewed contact sheets of final interactive specimens from every Process kind at 1200 and 390 CSS px, DPR 2, and paired Quantity/Structure specimens. The original-resolution PNGs are in `screenshots/fix-pass-4/`. They are examples of selected states, not a print-readiness certification. In particular, long readings on phones can still scroll and some compact diagrams still use numbered routes.

### Audit 3 disposition

References are one-based JSON record numbers; ranges are inclusive. “Addressed” means a change targets the reported problem, not independent reviewer sign-off. Where a finding has multiple claims, “partial” means at least one remains. Previously fixed records keep their audit status; the `clean:true` summaries at the end of each audit are not findings. No specifics from Image, Language/Probe, Scene or Space were started beyond the common inspector and its touch regression.

| File | Records | Status |
|---|---|---|
| quantity-a | 5, 20, 23, 40–43, 46–49, 51–52 | Addressed: named spectral red; protected strip baseline; removed in-bar symbols; zero spotlight; non-overlapping chip policy; on-plot event leaders; larger point marks; units in values and no heatmap coordinate prefix; empty-bin spotlight; full axis ticks. Phone readings reserve two lines rather than three, but unusually long readings still scroll. |
| quantity-a | 44–45, 50, 53 | Partial. More room for direct labels and y chips; existing ticks/labels still take precedence over chips. A box-body outline now stands away from the box; its anatomy labels were not relaid. Nearby dots retain their true x positions, but the narrow cached series still looks like a tight vertical cluster. |
| quantity-b | 5, 14, 31, 35–38, 40–41, 44, 53 | Addressed: direct event leaders, separated scatter marks with exact coordinates, side-correct cutoff text and matched swatches, nonnegative scatter domain for the example, decimal alignment at the canvas inset, fewer tiny end-label leaders, swatches in the dock. |
| quantity-b | 39, 42–43, 52 | Partial. Larger markers; the checked all-pairs scatter palette is retained. Peers are ordered and values stay with units, but two lines are not enough for some peer combinations. The y chip remains conditional. |
| quantity-b | 45–51 | Open: slope typography/repeated axis chip, phone portion layout, consistency of waffle reading and swatches, stacked-bar label rhythm, stat alignment. |
| process | 1, 6, 9, 11, 13, 15, 17, 36–37, 42, 48–55, 58–62, 64–65, 69, 71 | Addressed: source-colour route highlighting below unobscured labels, names beside cycle arcs, offset message pills, safe chip placement, named controller, visibly separate node and connector rings, no redundant state/actor glyphs, active-state border retained. |
| process | 23–24, 38, 41, 56–57, 63, 66–68, 70 | Partial. Smaller weight on route names, nearby score heading and clearer arrow; named valve fits inside the diamond in the captured stage and the dashed state outline is kept. All stage/control combinations were not re-captured. Rails are farther apart, but the narrow furnace still keys one trigger by number and the advanced pipeline keeps multiple compact numeric badges. Pipeline keys still restate some direct labels. Sequence selection styling is unchanged; its inspection ring is clearer. |
| process | 31, 34, 47 | Open: canal gate wording/focus details and family-marker chrome. |
| structure | 26, 37–38, 40, 43–44, 50, 52, 54, 63–82, 84–88, 95 | Addressed: clearance for cell ring; no content-overlapping chip or duplicate; shared lookup row reading without filler; reordered routes in manor example; tick guides; no popup on signed comparison marks; edge badge/dash preservation; round side-by-side focus; row/column navigation; shorter, higher-contrast dock and normalized units/punctuation; aligned lookup endpoints. The narrow manor still has a route whose badge does not fit. |
| structure | 53, 90, 92–94, 96 | Partial/open: the signed comparison still lacks a sign key, and set phrasing/intersection paint, block key rhythm, tree alignment and matrix scale still need work. Shared edge/ring and region changes do not close the layout findings. |
| structure | 83, 89, 91 | Open: inconsistent tree duplicate reading, split key repetition and triple intersection styling. |

`CATALOG.md` allows numbered edge fallback and conditional axis chips. The audit asks for all audited cycle/state labels and more consistent chips; the shipped narrow state chart and conditional chips do not yet meet that stronger bar. The required all-pairs scatter colours take precedence over matching the line palette. No new dependencies, network reads, v1/v2 changes or frozen fixture edits were made.

### Verification

- `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs` — passed; the already-retuned blue palette needed no change (closest red–green simulated neighbours: 20.0; minimum 8).
- `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs`, `node examples/catalog-explainers/build.mjs` — rebuilt offline outputs; the atlas reported zero unbuilt or failing examples.
- `node --test tests/*.test.mjs` — 103 passed, none failed or skipped.
- `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node --test --test-reporter=tap --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` — 354 passed, zero failed, cancelled or skipped. The new edge test measures sampled screen-space path exposure and label clearance, then exercises the rendered path via pointer events and checks the active underlay's paint, weight and arrowhead opacity. It is not a pixel audit of arbitrary writer-supplied graphs.
- Re-listed `audit3`: all eight files are present. Only Quantity A/B, Process and Structure were in this pass's audit scope.

## Fix pass 5

Rebuilt the merged atlas before changing renderers and opened the chosen Absolute Learning reference and the frozen bar, ramp and sampled-dot specimens in Chromium. The baseline had a stepped blue-and-white outline with inner marks on the retaining ring, a box on the key instead of a highlight on several real strokes, short math outlines, and repeated panel hints. The live-input phone editor reserved a large empty well. The first revised captures showed that a compact fixed maximum could still clip the example’s final chip, wire group centres weren't reliable hover samples, and low-priority leaf labels could still sit on a layer. I let the chip list grow further, added a visible overflow cue, and captured real stroke samples instead of generic group centres. Capture waits for the visible rasters to decode. The review images are in `screenshots/fix-pass-5/` at 1200 and 390 CSS px, DPR 2. These show selected interactive states, not all orbit angles or devices.

The main changes are the original-paint stroke underlay for group geometries, the device-resolution outside contour for projected parts, compact readouts just below the 3D drawings, a contained upward-opening parts picker, and named 3D callouts even when an assembled layer needs a dashed leader to the outside face. The projected hit samples come from the same ownership mask as the focus outline; a resize updates both, including a figure just outside the viewport. Probe changes reserve state-dependent rows without moving the caption and replace black state edges with keyed dashes. Small multiples share one reading for the bar fixtures. Photo annotations keep the admitted raster and target positions, with numbered discs displaced from their targets and identical cased leaders. Frame pairs and sequences are static because the removed inspector exposed only their printed captions and transitions.

### Audit 3 disposition

One-based JSON record numbers. Previously `fixed` entries and `clean` summaries are excluded. “Addressed” means the change targets the reported defect and was checked on the rebuilt specimens or in the browser tests; it does not claim arbitrary input or independent reviewer sign-off. Partial and open entries are **not closed**.

| File and records | Disposition |
|---|---|
| Scene 7, 10 | Addressed: assembled camera centres current geometry; all callout names retained at 0% on the tested assembly. Hidden-layer leaders terminate on the enclosing face. |
| Scene 8, 11, 12–13, 17–18, 21, 24, 28, 30, 32–35, 39–40, 62–63, 67, 69–73, 76–77 | Partial: adopted edge terminators, named pills where they fit, compact readout, protected strokes, outside callout placement, correct visible route picking, clearer state terms and a ray key. Some narrow labels are still keyed, some 3D leaders land near other parts, ticks and swatches are not all normalized, and some run-on connection descriptions and low-contrast idle-state changes remain. Not all control and orbit combinations were replayed. |
| Scene 19, 64–66, 68 | Addressed: source-preserving accent halo around the actual visible conductors, circuit symbols and map strokes. Verified representative real stroke hits at both widths. |
| Scene 37 | Partial: existing change to breaker paint and inactive arrows retained; no independent contrast recheck of dead conduit. |
| Scene 41–54 | Addressed: padded blue key outline outside text, with a separate ring for circular callouts. |
| Scene 55–61 | Addressed in the contour algorithm: higher resolution, rounded contour joins, no inner hole loops or tiny detached fragments. The archived shots cover selected parts, not each listed washer/handwheel hover. |
| Scene 74–75, 78–80 | Addressed: contained picker at both widths and reading row directly beneath viewport. |
| Language/Probe 11–12, 16–17, 19, 22–23, 26–35, 39, 43–44, 48, 51–52, 54–55 | Addressed: no contextual glyph substitution, balanced math key, explicit reserved heights, blue focus, keyed changed edges, separate Lamp hue, less dead space, full-width code tables, protected cutoff, zero marker, blue candidate bars, shared hint and padded rings. Height checks operate both levels at each width. |
| Language/Probe 13–15, 18, 20–21, 36–38, 40–42, 45–47, 49–50 | Partial: plot domains, cutoff clearance, panel grid, ring geometry, scroll affordance and tooltip placement improved. Long chip output still uses bounded scrolling, some nested charts retain key placement or repeated dock text, and all reported hover positions were not independently replayed. |
| Language/Probe 24–25, 53 | Open: variable face consistency in every worked line, non-redundant language readings, and the analogy connector’s overlap under focus. |
| Space 8, 10–11, 24, 26, 32, 34, 46, 50, 54, 56–57, 59, 64–66, 70–72 | Addressed on the changed renderers: outside vertex names, differentiated hull/arrow key, neutral point membership glyphs, named intervals, capped point marks and droplines, no dangling point ordinals, source-colour arrow halos, sign/unit cleanup, protected axes and a nearby 3D dock. |
| Space 9, 12, 33, 37, 44–45, 47, 49, 58, 62, 67–69 | Partial: more drawing space and labelled point offsets, thinner dead space, fewer confusing marks, lighter surface shading. Some dense point names still use a key, intersecting point projections remain possible, the selected surface ticks are not consistently spaced on every viewport, and triangle-side and vector label clearances were not replayed exhaustively. |
| Space 1, 18, 21, 28, 30, 53, 55, 60–61, 63 | Open: contour/formula alignment and inline contour level collisions, full tracer prose and keyboard rounding, crossing marker, geometry annotation placement and parametric arrow size. |
| Image 18–20, 21–29, 32–33 | Addressed: one credit layout and inset, dot-ended offset leaders, matching circular markers and frame numbers, no repeated offscreen captions or transition popup, and a divider grip clamped inside its image. |
| Image 17, 30, 34 | Partial: compact two-line phone reading kept to avoid hover reflow; small reserved area remains. Letter and photo feature clearance improved, with no general guarantee for dense geometry. Grid clips its focus paint to the image corner; grid casing remains an open visual refinement. |
| Image 31, 35 | Open: no distinct advanced registered swipe specimen and no new sourced-photo crop. The existing source photography and credit were preserved. |

### Contract notes

The audit suggests a single legend swatch shape for all 3D parts; the catalog instead calls for redundant glyphs when hues encode identity. I kept them. A visible offscreen chip is conditional on an empty safe rail; it is not an always-on tooltip. At phone width, a long reading may scroll inside a bounded lane rather than moving the rest of the figure. The retained paint and contrast checks do not amount to a general print or full accessibility certification.

### Verification

- `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs` — passed; the existing blue and the generated tables did not need a palette change.
- `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs`, and `node examples/catalog-explainers/build.mjs` — passed offline; zero unbuilt or failing atlas examples.
- `node --test tests/*.test.mjs` — 103 passed, zero failed or skipped.
- `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node --test --test-reporter=tap --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` — 356 passed, zero failed, cancelled, or skipped in the integration run. The expanded browser checks include exact figure heights for the named Probe controls, the four circuit and two map stroke samples, 3D picker bounds, assembled labels at 0%, and offset photo leaders. A separate targeted rerun of both spatial browser files passed after the final projected-resize change.
- `node examples/catalog-atlas/capture-fix-pass-5.mjs` — 46 captures. I opened contact sheets of the final renders at both widths, including hover states for each Scene and Probe kind and static image frames where there is no inspection. Some visual limitations remain visible: a phone leaf callout still sits over another layer, not every advanced embedding point is directly labelled, and the contour/surface scale and several leader positions need another layout pass. No v1/v2 or frozen fixture files changed.

## Merge with benchmark

Merged `build/r3-bench` into `build/r3-fix`. The 36-cell subject × level benchmark, per-kind discovery guidance and writer self-check are available offline. The shared inspector (including ring, tip and dock), token palette and established label placement were retained. The combined renderers use shared XY playback scales, visible leaders for displaced scatter marks, compact stage and schematic canvases, wrapped bar labels, keyed coincident slope paths and the time basis on numeric headline cards. The schematic already drew straight links. Rounded checkpoints now compile, and the long charging formula wraps within the phone frame.

I rebuilt the atlas, A2UI, guided explainers and benchmark specimens. Initial captures showed clipped discount labels, overlapping slope headings, invisible scatter leaders, dead space around the insertion and triangle diagrams, and a clipped formula. I fixed those cases and opened the final wide and phone captures in `../catalog-benchmark/screenshots/merge/` (1200 and 390 CSS px, DPR 2). Headline number is intentionally static. The selected states do not certify arbitrary writer layouts: some stage labels still need their numbered key, and the benchmark uses the source unit “wedges” even for a count of one.

The original judge scores are tied to both the prompt and the exact PNG. `--judge claude --offline` now replays those artifacts without replacing them; it is not a fresh judgment of the merged renders. It recovered all 72 cached judgments with none pending and exited 1 for the known physics/secondary proposal with an unknown entity ID in `/fields/sequence/0`. No model calls, dependency installs or network fetches were made.

With `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs"`, `BENCH_BROWSER=1 node --test --test-reporter=tap --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` passed all 372 tests (none skipped), and `BENCH_BROWSER=1 node --test tests/catalog/bench*.test.mjs` passed all 16. `node --test tests/*.test.mjs` passed all 103 legacy tests, and `node scripts/catalog-check.mjs` passed.

## Fix pass 6

Inspection now has one sticky, opaque reading dock per mounted inspection wrapper. The old viewport-edge chip is gone. The dock keeps the same layout reserve in its idle and active states (two desktop lines, three phone lines); long readings wrap upward without moving the frame. The reading carries the mark glyph, and a compact pin icon shows whether it is held. Touch and arrow selection can move a mark clear of the dock; hover does not scroll. A local tip still requires a clear position. State-machine controls remain above the inspection plot.

Re-rendered the atlas offline and compared it with the Absolute Learning chosen-layout reference and frozen notebook specimens. The baseline phone side-by-side had a ring but no visible reading; the cycle pill broke “Condensation,” and the furnace alarm label initially interrupted its own route after it was widened. I fixed those, recaptured, and checked the latest screenshots at 1200 × 800 and 390 × 844, DPR 2. The 67 viewport PNGs are in `screenshots/fix-pass-6/`. I opened the key Process and Structure specimens individually and reviewed contact sheets covering the capture set. The selected state is not a check of every part or of print readiness. Visible remaining defects include tight three-column block labels, some photo pins over printed meter text, and repeated or crowded keys.

### Audit 4 disposition

These are one-based records from the final directory review. `findings.json` existed for Process, Structure, Quantity A and B, Image, Space and Language/Probe; the Scene directory had no findings file at that check. The shared dock targets every out-of-view or clamped-reading finding, but does not certify every audited pointer coordinate.

| Audit | Addressed in this pass | Open / not verified |
|---|---|---|
| Process | 18, 28–39, 41–43, 45–46, 48: named and separated furnace rails, adjacent label leaders, dock, unclipped cycle labels, diamond-shaped valve ring and visible entering heads, full strip rings, matching phone pipeline badges, named canal gates, key only for unlabelled cycle arcs. | 23, 40, 44, 47, 49, and remaining visual variants: staged controls can still wrap, routing score heading remains, exchange pills can touch lifelines, and dense timeline dots still need a spacing pass. 50 conflicts with the required catalog family hue/glyph. |
| Structure | 1–2, 4–7, 22–24, 27–34, 36–37, 39, 41–42, 46: shorter full dock text, planar manor links with padded names, signed comparison key and zero tick, circular dot ring, inset matrix-cell ring, larger cell plate, neutral set overlaps and aligned keys. | 35, 38, 40, 43–45, 47–48: dashed halo finish, lookup row focus, cell focus contrast, tree geometry and key cleanup. Zero-based comparison bars remain required by the catalog. |
| Quantity A/B | Replaced the offscreen/clamped dock path, including the multi-line peer readings and exact-value table. | Axis chips remain conditional as specified; the checked scatter palette was retained. Dense or displaced marks, annotation leaders, axis layout and remaining static issues not closed. |
| Image | Shared dock removes the offscreen and partially visible readout cases; pin-shaped swatch and normal top inset. Original admitted rasters, feature positions and attribution retained. | Individual pin/printed-label collisions, grid focus edges, registration and credit layout are not all closed. |
| Space | Shared dock; linked inline trace labels now pick a nearby point on the selected trace; polygon focus paints above its own boundary. | Did not replay every inline label or camera state. Scale, arrow and 3D geometry findings remain. |
| Language/Probe | Shared dock removes the clamp; reveal reserves the updated dock height and live input no longer reserves a second empty readout lane. | Typography, popup/connector clearance and control-state layout not all addressed. |

The sticky requirement supersedes the older `CATALOG.md` edge-chip policy. The updated spec records the replacement. A viewport showing less than the height of the reading cannot simultaneously show the entire reading and every part beneath it. Mouse hover is not allowed to scroll, so the sampled viewport checks are not a claim of collision-free coverage for arbitrary scroll positions or arbitrarily long source text.

### Verification

- `node --test tests/*.test.mjs` — 103 passed, none skipped.
- `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs` — passed. No palette change was needed.
- `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs`, `node examples/catalog-explainers/build.mjs` — regenerated offline. The atlas reported zero unbuilt or failing examples.
- With `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs"`, `node examples/catalog-atlas/capture-fix-pass-6.mjs`, `node examples/catalog-atlas/capture-fix-pass-6.mjs state-machine`, and `node examples/catalog-atlas/capture-fix-pass-6.mjs side-by-side layer-stack timeline` succeeded.
- With that Playwright path, `node --test --test-reporter=tap --test-concurrency=2 tests/catalog/sticky-readout.browser.test.mjs tests/catalog/image/fix-pass-3.browser.test.mjs tests/catalog/quantity/inspect.test.mjs` — 35 passed. This checks representative real phone taps and keyboard selections on tall diagrams, a synthetic long reading that grows upward and independently exercises real Quantity datum coordinates. It is not every datum in every interactive state across the catalog.
- With the same path, `node --test --test-reporter=tap --test-concurrency=2 tests/catalog/process/edge-ink.browser.test.mjs` — 2 passed after the final furnace label position change.
- With the same path and `BENCH_BROWSER=1`, `node --test --test-reporter=tap --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` — not confirmed green. The latest completed integration run had 372 passes and two failures: the narrow furnace label on its wire (subsequently fixed and retested) and an atlas consistency timeout. A final full rerun was started; see the handoff for its status.

No installs, network requests, legacy implementation changes, frozen fixture edits, or pushes.

## Fix pass 7

Scatter no longer moves observations or adds leaders to spread them out. A paper edge and distinct translucent shapes expose overlap; exact ties share the coordinates and a `×N` badge, and the keyboard still reaches independent records. The advanced reading for Loam at 9 mm/h now points to 0.9 mm/h. Box whiskers receive a stroke highlight with no invented dot. Inline contour labels knock out the curve beneath the type and select their authored curve anchor; the zero label no longer selects the far branch. The point regression reconstructs numeric XY scales from painted ticks, checks marks within 0.5 CSS px at both widths, and checks geometry/inspection agreement across Quantity and Space. This is not an independent scale proof for every categorical layout or a WebGL pixel readback.

The phone line and multi-line reserve the width for data and move their series names above the plot. Event leaders avoid other series’ points. Heatmap ticks centre on their cells, and the reading names the field rather than showing a stray separator or a misleading swatch. The exact-value table right-aligns tabular figures and pads to a common decimal count per column. The meter specimen places the annotated photo and its key side by side on desktop and preserves the original raster; pins and leaders use reserved clear areas around printed text. Grid badges use the pin style. The hex chip shows literal `0x10`; live input wraps into an internally scrollable, bounded area. Space ticks use the mathematical minus, some authoring descriptions stay in the alternative rather than in the dock, and surface readings name all three axes. Desktop vector labels fit beside the arrows; on the phone two still use the key on the advanced specimen.

I opened the chosen-layout reference and reviewed the 60 paired viewport PNGs (1200 × 800 and 390 × 844, DPR 2) in [fix-pass-7](screenshots/fix-pass-7/), individually for key states and by contact sheet for the full set. The first round showed a selected scatter symbol partly overpainted by a nearby mark, a contour ring too far from its label, and vector labels crossing axis ink. I corrected the selected scatter paint, ringed the anchored contour label, and reserved the vector axis gutter before re-shooting. The meter key now fills the unused desktop column; the photograph alone does not span the whole frame. The 390 × 844 dock sweep found a complete on-screen reading in 287 sampled hovers on 38 kinds (both levels, up to four targets per figure), but did not replay every original scroll position, touch, or exact reported mark. No print-readiness claim for the whole atlas.

### Audit 4 disposition

One-based record numbers, excluding entries already marked `fixed` and clean summaries. `Partial` includes related improvements without complete evidence. Files were re-read, including Scene (68 records, 45 non-fixed findings).

| File | Addressed in the named specimens | Partial / open |
|---|---|---|
| Quantity A | 8, 19–20, 22–23 | 9, 14, 17–18, 21, 24–26. Dock sampled at 390; off-tick chips remain conditional. |
| Quantity B | 9, 34–39 | 8, 11–12, 14–21, 23–33, 40–47. Dock sampled at 390; not every original target replayed. Scatter retains the checked all-pairs palette. |
| Image | 12, 25–26, 30–32, 38 in the reviewed views | 1, 4, 13, 15–16, 18–24, 27–29, 33–37. Some leaders exceed the requested range, and image width, overall caption/credit placement, and all 100% grip variants are not closed. |
| Language/Probe | 1–2, 56–57 | 3–4, 8, 11–12, 14–15, 17–19, 31–32, 36–37, 40, 42–43, 45–55, 58–60. Sampled dock visibility improved; math overlay, reveal placeholder, cutoff/label clearance and other control findings still need dedicated work. |
| Space | 23, 27, 54–56, 61–62, 66 in reviewed examples | 1, 7–8, 11–13, 16–17, 25, 30–31, 33–35, 37–38, 40, 42–53, 57–60, 63–65, 67–70. Formula and contour key alignment improved; phone 3D labels and ticks, geometry spacing, and exhaustive target/negative-sign review remain open. |
| Process | No new per-record closures. The furnace assertions pass. | 18, 23, 28–50 retain the pass 6 disposition or need more evidence. |
| Structure | No new per-record closures. | 1–2, 4–7, 22–24, 27–48 were not fully replayed. Representative tall dock cases passed. |
| Scene | No new per-record closures. | 2–7, 10, 12, 14–19, 29, 35–36, 38–39, 43–68 remain open or unverified, including picker artefacts, callouts and orbit/zoom states. |

The audit’s request to make scatter use the ordinary line palette conflicts with the catalog’s checked all-pairs rule for freely positioned marks. Conditional axis chips are also part of the catalog contract: available gutter space and printed labels take priority. The sticky dock stays; the viewport-edge chip was not restored.

### Verification

- `BENCH_BROWSER=1 PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node --test --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` — exit 0; **384 passed, 0 failed, 0 skipped, 0 cancelled** in 490.8 seconds. The eight family consistency checks took 13.9–25.8 seconds each; they still check both widths and share a bar reference to compare styles across families. The separately timed Image, Language and Probe checks inspect every marked part; they now batch pointer dispatch through Chromium’s painted hit test and scroll token chips into view before probing them.
- `node --test tests/*.test.mjs` — exit 0; **103 passed**, none failed, skipped or cancelled.
- `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs` — exit 0; 80 kinds and a closest simulated red–green neighbour distance of 20.0 (minimum 8). The accent blue was already retuned.
- `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs`, `node examples/catalog-explainers/build.mjs`, and `node examples/catalog-benchmark/build.mjs` — completed offline. The atlas reported no missing or failing examples; benchmark layout still reports overlap observations, not fresh writer or judge scores.
- `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node examples/catalog-atlas/capture-fix-pass-7.mjs` — 60 viewport captures. Re-shot the changed planar Space views with `contour coordinate-plane vector-diagram embedding-plot function-plot number-line parametric-curve geometry-figure vector-field` as arguments after the final gutter change.

No installs, network requests, v1/v2 changes, frozen fixture edits, or pushes.

## Fix pass 8

Started with the Scene callouts. The schematic leader origins now sit on the painted symbol profiles rather than on bounding boxes. The tank, valve and pipe and the four optical parts have direct names and a paper-separated focus halo on the part itself. The browser regression checks all seven names, leader endpoints (within 4 CSS px of the actual path), leader lengths (at most 48 CSS px), and hover halos at both widths. The introductory map names Great hall at both widths. The dense circuit and map specimens use numbered callouts throughout; the return-junction leader now joins the dot. The 3D part picker opens directly below its disclosure, in flow after the legend, with no internal clipping. Solid parts use off-model callouts; their focus paths paint below the callout layer. A dashed leader with no attachment dot indicates an occlusion, not a seam on the front face.

Process changes include shorter, more legible cycle pills, consistent numbered labels for phone pipelines and states, separate arrowhead paint, and message badges kept within their routes' lanes. Structure changes include aligning single-child tree levels to the parent, distinct lookup readings for each column, inset matrix focus, and round dot focus. Formula highlights now measure the whole scripted term and have inner clearance from fraction rules. The answer grows the prediction figure only on reveal instead of taking up blank space ahead of time. Worked solution suppresses the redundant sans-serif popup; the equation stays typeset in the main view. The phone cutoff and value labels are separated in the sampled bars. Like the other charts, probes use the existing complete dock; charts no longer show intermittent axis chips. Scatter keeps its checked palette. Advanced phone 3D scatter labels all 16 points by number in the default projection, with names and readings beside the matching numbers; no data positions were changed.

The raster bytes and bound annotation coordinates were not replaced. At both widths all annotated-photo, hotspot-photo and annotated-illustration atlas overlays had one leader per pin; projected visible lengths measured 21.6–44.6 CSS px (subtracting the pin radius). The printed meter text is protected by existing raster-specific exclusion rectangles, not by OCR. Comparison text now precedes credits in paired and swipe images; separate frame descriptions remain with their own attribution.

### Screenshot inspection

[Fix pass 8 captures](screenshots/fix-pass-8/) include the two levels of every Scene kind, both widths and two picker-open states. The captures use local Chromium, DPR 2, viewports 1200 × 800 and 390 × 844. I reviewed contact sheets of the captures and opened key failures at full size. First captures showed numeric fallback on the optical lens and sensor, a missing Great hall name at desktop, sparse phone model callouts, false attachment dots on occluding solids, and tightly wrapped names in the phone point key. I staggered the optical callouts, reserved room above the hall, added more off-model 3D slots, removed the false dots, and split the names and readings in the key onto separate rows before re-shooting. The first MathML attempt showed overlapping glyphs: Chromium treated `mpadded width="+8px"` as an 8px box. The re-shoot uses CSS padding on a MathML row around the whole script. The photos retained readable feature callouts in the reviewed examples, but not all alternate captures were visually reviewed at full size. Static image kinds have no selected part; the hidden-answer prediction screenshots show the pre-reveal state. The overall atlas is not ready for print review as a set.

### Audit 4 entries still open or partial

Numbers refer to one-based entries in the named `findings.json` files; ranges are inclusive. These are residuals after the targeted improvements, not claims that the old captures still match. A representative resolved hover does not close an audit entry that cited several marks, scroll positions or states.

| File | Entry | Reason |
|---|---:|---|
| scene | 2, 19 | The 3D canvas and controls still use different widths at desktop, and the legend retains shape as a redundant group cue. |
| scene | 3, 57, 64, 65 | Labels no longer paint on solids in captured assembled views. Several assembled surfaces are physically occluded; dashed leaders end at the first visible surface, not behind it. Some dashed leaders are long; +3 zoom and all 0% attachments were not verified. |
| scene | 10, 29 | Lamp badge clearance was not measured against 8 px; wire readings still contain the nested terminal wording. |
| scene | 15–16, 18, 38–39, 53–54 | Off-model callouts and inactive-route fading were implemented; all operating states, especially paused copy and isolation-dependent height, and all leader associations were not replayed. The inlet note still mentions bands. |
| scene | 49–51 | The schematic and map remove unmatched badge numbers from the key. Cross-section repeats layer names beside numbered keys at desktop, and the layer halo is still mostly a front-face treatment; its margin layout remains unchanged. |
| scene | 55–56, 66–67 | Resting labels clear the silhouette in captures. Pixel-edge tracing retains visible islands; hiding every island would also hide some genuinely disconnected visible geometry. Zoom/orbit and the selected barrel bore need separate rendering and checks. |
| scene | 61–63, 68 | Sample captures show complete readings; not every reported scroll position was replayed. |
| process | 18, 41 | Matched numbers make edge identity consistent, but the two parallel Cooling approaches still use adjacent side channels. |
| process | 23, 37, 46 | Reduced staged-scene label size, moved focus below arrowheads, and retained both gate names. Stage controls still wrap and diamond/ellipse semantics remain implicit. The reach/boat ring interaction was not fully replayed. |
| process | 28–29, 48 | Condensation and Evaporation fit in the checked views; still uses a mixed name/number key when longer labels compete for space, and advanced desktop vertical whitespace remains. |
| process | 30–36 | The shared inspector protects control rectangles and retains the full-text dock; the original 620px desktop control and phone scroll alignments were not all replayed. |
| process | 38–40 | Inset cell focus and foreground arrowheads improve the captured states; every named window cell, incoming arrow and cycle node was not replayed. |
| process | 42, 44–45, 47, 49–50 | The compact pipeline now uses only numbers but the return path still runs along the node. Routing weights, timeline near-coincident points, process marker colour and dashed exchange halo paint were not redesigned. Exchange labels were moved off the lifelines. |
| structure | 1–2, 6, 22, 27–34 | Original per-mark viewport and partially off-screen dock states not exhaustively replayed. Relation-list routing and detailed text also remain open (4–5, 33). |
| structure | 4–5, 35–36, 39–40, 43, 46–48 | Relation-list crossings, dashed focus style, some tip redundancy, small grid/weak focus, key layout and near-full zero-based matrix bars were not redesigned. |
| structure | 7, 23–24, 37–38, 41–42, 44–45 | Signed key and round dot treatment, inset focus, lookup labels and hierarchy alignment improve the named cases. Not every related ring, key or parent/child link was replayed; set-region halo style and relation-key prose remain. |
| language-probe | 3–4, 14–15, 36–37, 42, 45, 59 | Popup wrapping, neutral grouped bar keys, repeated readings, italic consistency and implicit algebra multiplication remain. Worked solution now avoids the untypeset redundant popup; the full-text dock is still plain text. |
| language-probe | 8, 11–12, 17–19, 31–32, 40, 43, 55, 58 | Targeted clearance/width changes were captured, but alternate cutoff labels, all formula terms, focus states, annotation boundaries and exact popup placements were not replayed. |
| language-probe | 49–54, 60 | Full-text sticky behavior preserved; did not exhaustively reproduce the audit's scroll positions. |
| image | 1, 20–24, 29 | Three-line phone reserve is retained; original pinch/scroll offsets and all touch variants were not replayed. |
| image | 4, 15–16, 18–19, 27–28, 33, 35–37 | Frame-wide caption, unique Aral exemplars, end-stop grip, grid outer-edge focus, micrograph crop, uniform widths and compact/meaningful keys remain open. Different natural image aspects were kept; no replacement photos were sourced. |
| image | 25–26, 34 | Meter exclusion geometry and offset leaders prevent the original reported crossings in the sampled views; only the current fixture has source-specific exclusions. Frame descriptions precede credits, but the shared outer figure title is still below the canvas. |
| space | 1, 7–8, 11–13, 17, 25, 30–31, 33–35, 37, 40, 59–60, 63–65, 67–70 | Planar annotation sizes, model crossing, precise trace end values, sign review, facet, desktop callout leaders and framing remain open; phone changes did not touch them. |
| space | 38, 57–58 | Phone ticks stay on the side of their tick mark; collision handling still drops some ticks (notably the crowded corner/extrema). This does not change the measure or plotted point. |
| space | 42–53 | The captured phone 3D reading is visible, but the reported low-in-viewport positions (including taps) were not exhaustively replayed in every Space kind. |
| quantity-a | 14, 17–18, 21, 24–26 | Whisker boundaries, dense stack height, axis-label clearance and phone charts were not redesigned; earlier scroll sampling does not establish all dock states. |
| quantity-b | 12, 14, 16–21, 23–33, 40–47 | Axis chips are now consistently off, but remaining layout/terminology and exact scroll/keyboard states were not replayed; entry 40 also asks about baseline coincidence independent of chips. |

Quantity B 8 retains the checked scatter palette by decision. Quantity A 9 and Quantity B 11, 15 no longer have the chip inconsistency. The catalog currently describes *conditional* chips; this pass instead consistently shows no chips, and keeps the same exact readings and droplines. The no-reserve requirement for a hidden reveal is incompatible with the old assertion that showing the answer never changes figure height; the test now verifies that opening adds the content and closing returns to the exact starting height. The picker likewise reflows only while open, to avoid either blocking the model or permanently reserving space for its options.

### Verification

- With `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs"` and Chromium temporary profiles on tmpfs, `BENCH_BROWSER=1 node --test --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` passed **385/385** (0 failures, skips or cancellations; 674.5 s). An earlier overlapping run hit an atlas startup timeout and the old fixed non-square scatter assertion. On the final assertions, `node --test tests/catalog/spatial/browser.test.mjs tests/catalog/scene/fix-pass-8.browser.test.mjs` passed **2/2**.
- `node --test tests/*.test.mjs` passed **103/103**. `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs` both passed: 80 kinds, closest simulated hue neighbours 20.0 (threshold 8). No v1/v2 behavior or frozen fixtures changed.
- `node examples/catalog-atlas/build.mjs` reported no failed examples. `node examples/catalog-a2ui/build.mjs`, `node examples/catalog-explainers/build.mjs` and `node examples/catalog-benchmark/build.mjs` regenerated offline. The benchmark still reports some layout observations; no writer or judge was run.
- The committed directory contains 154 viewport PNGs, including the follow-up `node examples/catalog-atlas/capture-fix-pass-8.mjs playback predict-reveal before-after` for manual steps, revealed predictions and the 100% divider. In the inspected 100% state the divider grip still stacks its chevrons (Image 33).

## Fix pass 9

The shared inspection row stays in normal flow while idle and reserves one line at both widths. The existing live status panel is used in place if the reading fits onscreen and clears the ring. Otherwise it moves to the farther visible frame edge, with a 12 CSS px tie band, testing the other edge and then a compact side slot if needed. It wraps in opaque paper and never catches pointer events. It keeps the same text, swatches, status semantics and pin state when moving. Touch and keyboard now reveal only clipped selections; hover never scrolls. The atlas keeps its navigation and exposes its occupied top inset to the inspector.

Process panels now name the water/rock transitions on the ring, associate exchange messages with their own arrows in both layouts, and show the current state with a solid outline and filled dot. Furnace routes 4 and 6 use opposite rails and distinct dash patterns. Following a transition reveals the new state. The advanced stage picker and arrows fit on a single row without a repeating key, and shared sequence tokens have a double edge plus a matching label. The three phone projection boxes in the attention diagram preserve whole words. Dashed routes retain their original dash pattern over one continuous focus underlay. Set regions use a dark outline, tint and all the matching set swatches; paired comparisons name the panel and measure. Cage polygons gain a visibly heavier, tinted focus highlight. The advanced surface shows three ticks on each axis at 390. Numeric tables align decimals without printing extra zeros; stacked rectangles have rectangular swatches. Meter features now pick against their admitted locations before the surrounding glass region, and annotated images share the desktop photo/key layout. No source raster or admitted geometry was replaced.

### Screenshot review

Opened the Absolute Learning chosen layout and frozen notebook bar, ramp and sampled-dot pages offline. In the first 1200 × 800 and 390 × 844 captures, the new bar could still meet a tall card in a short visible slice, the last exchange label was clipped, the sparse surface was missing an interior z tick, and the initial pulse leader had no legal route through the other series. Reworked short-slice placements, added room under the last exchange message and reserved slots for the surface ticks. Reviewed paired DPR 2 viewport captures and contact sheets in [fix-pass-9](screenshots/fix-pass-9/), including idle versus active flow and the actual bottom-of-viewport tree and photo selections. The advanced multi-line note now names Pulsed flow and 3 min without an ambiguous crossing leader; it is still printed below the chart, not on the trace.

### Limits and open audit work

- The viewport sweep checks a painted target per mounted specimen/inspection wrapper at the top, middle and bottom at both requested sizes; kinds without inspection have no readout to exercise. Existing exact-datum tests cover additional marks. Not every possible datum, adjacent overlap, control state, camera angle, or browser engine was tested.
- A viewport that shows less space than the wrapped reading plus the selected geometry cannot show both at full extent. The inspector favours a legal side slot, then keeping the mark centre exposed. A floating edge can still paint over *other* marks in the slice; it cannot intercept their pointer events. This is a limit of the requested overlay, not a claim that every screen position is completely unobscured.
- Further audit items remain: some Process and Structure keys and spacing, plot annotation/axis refinements and dense series crossings, several 3D/circuit callout placements, and detailed Image pin, crop, grid, comparison, and credit variants. The advanced pulse annotation is explicitly keyed rather than direct. The benchmark still reports layout observations, not fresh writer or judge outcomes. The final Audit 5 directory check found Process, Structure, Space, Quantity B, Image, and Scene; no Language/Probe or Quantity A findings file was present.

### Verification

- `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs`: passed; no palette change.
- `node --test tests/*.test.mjs`: 103 passed, none failed or skipped.
- `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs`, `node examples/catalog-explainers/build.mjs`, and `node examples/catalog-benchmark/build.mjs`: regenerated offline.
- With `PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs"`, `node --test tests/catalog/sticky-readout.browser.test.mjs` passed all 3 tests, and `node --test tests/catalog/fix-pass-9.browser.test.mjs` passed the additional diagram, surface tick, exact-value, and meter-feature check at both widths.
- With the same path and `BENCH_BROWSER=1`, `node --test --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs` passed all 386 tests selected by that run (zero failures, skips or cancellations; 502.4 s). The additional `fix-pass-9.browser.test.mjs` file was added after that run started and passed separately as recorded above.
- With the same path, `node examples/catalog-atlas/capture-fix-pass-9.mjs` captured 34 final PNGs (~6.5 MiB).

No installs, network requests, v1/v2 code changes, frozen fixture changes, or pushes.

## Fix pass 10

The reading band now wraps down in flow rather than growing over the last row of content. It uses the complete active part bounds for edge placement. The prediction panel keeps its reading inside its own padding; short viewport slices can place the same band outside the current figure when neither in-frame edge clears the part. Hover preserves the selected mark's viewport position. The hexadecimal reading disables contextual substitutions, and the browser test checks `0x10` on the chip, note, reading and alternative.

Charts now use a validated five-stop, even-lightness blue heatmap, a single-cell outline, and a protected colour key. The 2010 ring clears the nearby sample and trough label; the dashed guide breaks around the label. The pulse label attaches to the three-minute Pulsed flow sample in a diagonal gap between traces. The signed phone chart stacks names above rows, allowing more of its width for values. Sampler values sit beyond the bars and clear the cutoff. Grouped chart keys are squares; line keys use a line and its marker; some other keys reproduce actual marks. The box summary keeps its three distinct, directly labelled groups. The surface has a higher viewing angle, no isolated dark facet in the reviewed views, and at least three labelled ticks on each axis at 390.

The 3D renderer uses the visible silhouette for shorter leaders, tests routes against foreground model pixels, and omits a callout when it cannot find a legal slot. Dashed leaders stop at the assembly boundary for obstructed parts. At 0% separation, the advanced lens retained all six labels in the reviewed captures. The intro distribution-board leads attach to their own parts; the board behind a mounted part is allowed under its leader. The introductory Lamp label now has padding. Leaf annotation pin placement and hit-radius tuning were made without changing the raster or its admitted annotation locations. The advanced phone attention diagram already preserves whole words in three projection boxes; the pass-nine check was rerun.

### Visual review and remaining work

[Pass-ten captures](screenshots/fix-pass-10/) contains 78 PNGs (about 13 MB) from local Chromium at DPR 2, 1200 × 800 and 390 × 844. Inspected contact sheets at both widths and individual images for the readings, charts, scenes and annotations needing rework. First captures showed an upward reading overlap, a pulse label relegated to a footnote on mobile, missing leaf rail labels, and a dark facet in the surface profile. Re-shot the changed views after adjusting the band, trace label routing, model rail and viewing angle. The set includes playback after a manual step, the lens at zero separation and two viewport-edge readings.

- The 390 leaf model still has one layer labelled in the key but not by a direct callout. The hydraulic-loop relief valve is also key-only in the default capture. The callout solver favors omission over crossing a pipe or another part. Not every zoom, camera angle or operating state was reviewed. The exploded slider still shows short hairlines over the labels in some captures.
- Extremely short slices can put an edge reading over an adjacent specimen or over inactive ink (see the edge-state captures). The selected part remains separate and the band never intercepts the pointer. Not every guard-cell/pore coordinate, chart end label, zero-line tooltip, or legend/readout swatch in the catalog was independently re-audited. The remaining audit minors were not closed as a group.
- The previous invariant that the entire figure never changes height was incompatible with a reading band that grows downward, or with removing fixed empty control space. Updated the browser checks to verify that marks do not move and that a floating reading consumes no in-flow space; normal-flow height changes are allowed below the marks. Clarified the swatch rule in `CATALOG.md`: draw the real mark and encode identity on the plot or with named spatial order, not an unrelated icon in the key.

### Verification

- `node --test tests/*.test.mjs`: 103 passed. `node scripts/catalog-check.mjs --write` and `node scripts/catalog-check.mjs`: passed, 80 kinds; closest simulated hue neighbours 20.0 (minimum 8).
- `node examples/catalog-atlas/build.mjs`, `node examples/catalog-a2ui/build.mjs`, `node examples/catalog-explainers/build.mjs`, `node examples/catalog-benchmark/build.mjs`: regenerated offline. The benchmark still reports some layout observations; no writer or judge was run.
- `BENCH_BROWSER=1 PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node --test --test-concurrency=2 tests/catalog/*.test.mjs tests/catalog/*/*.test.mjs`: 389 passed, none failed, skipped or cancelled (552.0 s). An earlier full run found an incomplete assembled-lens key and a scroll shift on dense 3D scatter; both passed on the final run.
- A separate Chromium geometry check measured the 390 px advanced signed axis at 61.7% of the frame width and the longest default labelled Scene 3D leader at 115.8 CSS px across six specimens and both viewports.

No installs, network requests, v1/v2 changes, frozen fixture changes or pushes.
