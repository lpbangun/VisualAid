# Subject × level benchmark: pi

6/36 cells completed; 0 writer-blocked. 12 scored slots (16 JSON submissions, including repairs). 91.7% compiled **among scored slots**; blocked cells without proposals are not in that denominator. Fallbacks are a subset of successfully compiled slots.

| Cell | Slots | First try | After repair | Fallback | Failed | Rendered kinds | Families |
|---|---:|---:|---:|---:|---:|---|---|
| [algebra/secondary](algebra/secondary/index.html) | 2 | 2 | 0 | 0 | 0 | multi-line, function-plot | quantity, space |
| [biology/secondary](biology/secondary/index.html) | 2 | 2 | 0 | 0 | 0 | annotated-photo, concept-graph | image, structure |
| [language-literature/primary](language-literature/primary/index.html) | 2 | 2 | 0 | 0 | 0 | annotated-text, schematic-scene | language, scene |
| [physics/primary](physics/primary/index.html) | 2 | 0 | 1 | 0 | 1 | playback | probe |
| [physics/university](physics/university/index.html) | 2 | 1 | 1 | 0 | 0 | line, parameter-probe | probe, quantity |
| [statistics/secondary](statistics/secondary/index.html) | 2 | 2 | 0 | 0 | 0 | box, playback | probe, quantity |

## Failures and blockers

- **physics/primary, proposal 1**: symbol-mismatch /fields/parts/2/state — The state claim must read “Open” or “Closed”.

## Layout

22 figure screenshots; 4 have box or size findings. Initial states only, at 1200px and 390px with device scale 2. The font floor is 12 CSS px, including SVG viewBox scaling. Text overlaps use a 1px tolerance. Bounds include SVG geometry, text, and raster/CSS bar boxes, not stroke paint, occlusion, arbitrary clip paths, or interactive states beyond the initial one. Disclosures are measured as rendered (typically closed); a box intersection is not necessarily an ink collision. See scores for exact pair and clip details.

- [physics/university · proposal 1 · 390px](physics/university/screenshots/1-390.png): 1 overlapping text pair(s); 1 clipped bounds.
- [physics/university · proposal 1 · 1200px](physics/university/screenshots/1-1200.png): 1 overlapping text pair(s); 1 clipped bounds.
- [physics/university · proposal 2 · 390px](physics/university/screenshots/2-390.png): 10.13px minimum text; 11 overlapping text pair(s); 1 clipped bounds.
- [physics/university · proposal 2 · 1200px](physics/university/screenshots/2-1200.png): 10.13px minimum text; 2 overlapping text pair(s); 1 clipped bounds.

## Family coverage by subject

Coverage is based on rendered kinds, not failed or replaced requests. Missing families are gaps in this run, not proof that a subject cannot use those families.

| Subject | Writer completed | Families used | Families never used |
|---|---:|---|---|
| algebra | 1/3 | quantity, space | process, structure, image, language, scene, probe |
| arithmetic | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| biology | 1/3 | image, structure | quantity, process, language, scene, space, probe |
| chemistry | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| computer-science | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| earth-science | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| economics | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| geometry | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| history-civics | 0/3 | — | quantity, process, structure, image, language, scene, space, probe |
| language-literature | 1/3 | language, scene | quantity, process, structure, image, space, probe |
| physics | 2/3 | probe, quantity | process, structure, image, language, scene, space |
| statistics | 1/3 | probe, quantity | process, structure, image, language, scene, space |

## Kind coverage

**Never proposed (69):** bar, grouped-bar, stacked-bar, part-whole, area, slope, scatter, histogram, dot-strip, heatmap, threshold-bars, banded-bars, stat, value-table, flow, pipeline, cycle, timeline, sequence-strip, staged-scene, state-machine, exchange, routing, ordered-list, tree, layer-stack, block-diagram, set-diagram, cell-grid, split-diagram, lookup, comparison-matrix, side-by-side, relation-list, source-photo, sourced-photo, hotspot-photo, generated-illustration, annotated-illustration, before-after, image-pair, image-grid, image-sequence, token-strip, equation-breakdown, worked-solution, code-trace, analogy-map, definition-card, cross-section, exploded-view, plan-map, model-3d, system-3d, number-line, coordinate-plane, geometry-figure, parametric-curve, vector-diagram, vector-field, embedding-plot, contour, surface-3d, scatter-3d, sampler, view-toggle, predict-reveal, live-input, small-multiples. This counts named catalog kinds in parseable proposal arrays from any turn, including failed or replaced requests. Unknown names and non-array responses do not count.

**Never rendered (70):** bar, grouped-bar, stacked-bar, part-whole, area, slope, scatter, histogram, dot-strip, heatmap, threshold-bars, banded-bars, stat, value-table, flow, pipeline, cycle, timeline, sequence-strip, staged-scene, state-machine, exchange, routing, ordered-list, tree, layer-stack, block-diagram, set-diagram, cell-grid, split-diagram, lookup, comparison-matrix, side-by-side, relation-list, source-photo, sourced-photo, hotspot-photo, generated-illustration, annotated-illustration, before-after, image-pair, image-grid, image-sequence, token-strip, equation-breakdown, worked-solution, code-trace, analogy-map, definition-card, cross-section, exploded-view, plan-map, network-schematic, model-3d, system-3d, number-line, coordinate-plane, geometry-figure, parametric-curve, vector-diagram, vector-field, embedding-plot, contour, surface-3d, scatter-3d, sampler, view-toggle, predict-reveal, live-input, small-multiples. Some kinds cannot be used with the declared capabilities or evidence in this matrix.

## Poor answers that compiled

Pi was run on six cells, all now covered by the resumed Claude matrix. These are notes from the original Pi sample, not a full Pi visual audit or a runtime ranking.

- [Physics university, parameter probe · 1200](physics/university/screenshots/2-1200.png) / [390](physics/university/screenshots/2-390.png): **library rendering** cuts the annotation identifying the constant percentage off on the left at desktop and on both sides at mobile, and labels illustrative outputs “measured points.” **Writer choice** puts slider positions at 2–5, so it cannot highlight 1, the value the question asks about.

For contrast, the [language and literature primary annotated text](language-literature/primary/screenshots/1-1200.png) uses two underlined spans and numbered notes to point straight to the subject and verb.

## Compiler constraint encountered
- **Physics primary, rejected slot:** `network-schematic` asks for a claim ID whose literal text is “Open” or “Closed.” The passage has both states as complete sentences, but those individual state labels were not supplied as separate claim IDs. The field schema does not express that literal-value requirement. Adding individual admitted state labels would remove this benchmark evidence limitation in a next revision; this comparison retains the original evidence and failure.
