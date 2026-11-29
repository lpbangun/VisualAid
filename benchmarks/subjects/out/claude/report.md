# Subject × level benchmark: claude

29/36 cells completed; 7 writer-blocked. 85 scored slots (99 JSON submissions, including repairs). 98.8% compiled **among scored slots**; blocked cells without proposals are not in that denominator. Fallbacks are a subset of successfully compiled slots.

| Cell | Slots | First try | After repair | Fallback | Failed | Rendered kinds | Families |
|---|---:|---:|---:|---:|---:|---|---|
| [algebra/primary](algebra/primary/index.html) | 3 | 3 | 0 | 0 | 0 | line, lookup, parameter-probe | probe, quantity, structure |
| [algebra/secondary](algebra/secondary/index.html) | 2 | 2 | 0 | 0 | 0 | multi-line, function-plot | quantity, space |
| [algebra/university](algebra/university/index.html) | 2 | 2 | 0 | 0 | 0 | function-plot, scatter | quantity, space |
| [arithmetic/primary](arithmetic/primary/index.html) | 3 | 3 | 0 | 0 | 0 | part-whole, split-diagram, bar | quantity, structure |
| [arithmetic/secondary](arithmetic/secondary/index.html) | 3 | 3 | 0 | 0 | 0 | bar, number-line, stat | quantity, space |
| [arithmetic/university](arithmetic/university/index.html) | 3 | 1 | 2 | 0 | 0 | scatter, dot-strip, playback | probe, quantity |
| [biology/primary](biology/primary/index.html) | 3 | 3 | 0 | 0 | 0 | staged-scene, schematic-scene, flow | process, scene |
| [biology/secondary](biology/secondary/index.html) | 3 | 2 | 1 | 0 | 0 | annotated-photo, hotspot-photo, concept-graph | image, structure |
| [biology/university](biology/university/index.html) | 3 | 2 | 1 | 0 | 0 | function-plot, line, scatter | quantity, space |
| [chemistry/primary](chemistry/primary/index.html) | 3 | 3 | 0 | 0 | 0 | staged-scene, schematic-scene, concept-graph | process, scene, structure |
| [chemistry/secondary](chemistry/secondary/index.html) | 3 | 3 | 0 | 0 | 0 | grouped-bar, slope, comparison-matrix | quantity, structure |
| [chemistry/university](chemistry/university/index.html) | 3 | 3 | 0 | 0 | 0 | function-plot, line, playback | probe, quantity, space |
| [computer-science/primary](computer-science/primary/index.html) | 3 | 1 | 2 | 0 | 0 | line, value-table, lookup | quantity, structure |
| [computer-science/secondary](computer-science/secondary/index.html) | 3 | 3 | 0 | 0 | 0 | staged-scene, flow, concept-graph | process, structure |
| [computer-science/university](computer-science/university/index.html) | 3 | 3 | 0 | 0 | 0 | grouped-bar, concept-graph, slope | quantity, structure |
| [earth-science/primary](earth-science/primary/index.html) | 3 | 2 | 1 | 0 | 0 | plan-map, staged-scene, block-diagram | process, scene, structure |
| [earth-science/secondary](earth-science/secondary/index.html) | 3 | 2 | 1 | 0 | 0 | line, coordinate-plane, scatter | quantity, space |
| [earth-science/university](earth-science/university/index.html) | 2 | 2 | 0 | 0 | 0 | cross-section, concept-graph | scene, structure |
| [economics/primary](economics/primary/index.html) | 2 | 2 | 0 | 0 | 0 | line, coordinate-plane | quantity, space |
| [economics/secondary](economics/secondary/index.html) | 3 | 2 | 1 | 0 | 0 | multi-line, playback, scatter | probe, quantity |
| [economics/university](economics/university/index.html) | 3 | 3 | 0 | 0 | 0 | function-plot, grouped-bar, multi-line | quantity, space |
| [geometry/primary](geometry/primary/index.html) | 2 | 1 | 1 | 0 | 0 | side-by-side, bar | quantity, structure |
| [geometry/secondary](geometry/secondary/index.html) | 3 | 2 | 1 | 0 | 0 | relation-list, schematic-scene, concept-graph | scene, structure |
| [geometry/university](geometry/university/index.html) | 3 | 2 | 1 | 0 | 0 | schematic-scene, concept-graph, relation-list | scene, structure |
| [history-civics/primary](history-civics/primary/index.html) | 3 | 3 | 0 | 0 | 0 | flow, staged-scene, concept-graph | process, structure |
| [history-civics/secondary](history-civics/secondary/index.html) | 3 | 2 | 0 | 0 | 1 | block-diagram, staged-scene | process, structure |
| [history-civics/university](history-civics/university/index.html) | 3 | 3 | 0 | 0 | 0 | flow, staged-scene, concept-graph | process, structure |
| [language-literature/primary](language-literature/primary/index.html) | 0 | 0 | 0 | 0 | 0 | — | — |
| [language-literature/secondary](language-literature/secondary/index.html) | 0 | 0 | 0 | 0 | 0 | — | — |
| [language-literature/university](language-literature/university/index.html) | 0 | 0 | 0 | 0 | 0 | — | — |
| [physics/primary](physics/primary/index.html) | 0 | 0 | 0 | 0 | 0 | — | — |
| [physics/secondary](physics/secondary/index.html) | 0 | 0 | 0 | 0 | 0 | — | — |
| [physics/university](physics/university/index.html) | 0 | 0 | 0 | 0 | 0 | — | — |
| [statistics/primary](statistics/primary/index.html) | 3 | 3 | 0 | 0 | 0 | part-whole, split-diagram, bar | quantity, structure |
| [statistics/secondary](statistics/secondary/index.html) | 3 | 3 | 0 | 0 | 0 | box, dot-strip, predict-reveal | probe, quantity |
| [statistics/university](statistics/university/index.html) | 3 | 3 | 0 | 0 | 0 | part-whole, split-diagram, bar | quantity, structure |

## Failures and blockers

- **history-civics/secondary**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).
- **history-civics/secondary, proposal 1**: invalid-field /fields/nodes — Every pipeline node needs a path from the first spine step.
- **language-literature/primary**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).
- **language-literature/secondary**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).
- **language-literature/university**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).
- **physics/primary**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).
- **physics/secondary**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).
- **physics/university**: writer-rate-limited — Claude subscription usage limit reached (HTTP 429).

## Layout

168 figure screenshots; 20 have box or size findings. Initial states only, at 1200px and 390px with device scale 2. The font floor is 12 CSS px, including SVG viewBox scaling. Text overlaps use a 1px tolerance. Bounds include SVG geometry, text, and raster/CSS bar boxes, not stroke paint, occlusion, arbitrary clip paths, or interactive states beyond the initial one. Disclosures are measured as rendered (typically closed); a box intersection is not necessarily an ink collision. See scores for exact pair and clip details.

- [algebra/primary · proposal 3 · 390px](algebra/primary/screenshots/3-390.png): 10.13px minimum text; 2 overlapping text pair(s).
- [algebra/primary · proposal 3 · 1200px](algebra/primary/screenshots/3-1200.png): 10.13px minimum text.
- [arithmetic/primary · proposal 2 · 390px](arithmetic/primary/screenshots/2-390.png): 11.73px minimum text.
- [arithmetic/secondary · proposal 1 · 390px](arithmetic/secondary/screenshots/1-390.png): 2 overlapping text pair(s); 2 clipped bounds.
- [biology/primary · proposal 1 · 390px](biology/primary/screenshots/1-390.png): 1 overlapping text pair(s).
- [biology/primary · proposal 1 · 1200px](biology/primary/screenshots/1-1200.png): 1 overlapping text pair(s).
- [biology/university · proposal 2 · 390px](biology/university/screenshots/2-390.png): 1 overlapping text pair(s).
- [chemistry/primary · proposal 1 · 390px](chemistry/primary/screenshots/1-390.png): 2 overlapping text pair(s).
- [chemistry/primary · proposal 1 · 1200px](chemistry/primary/screenshots/1-1200.png): 2 overlapping text pair(s).
- [chemistry/university · proposal 2 · 390px](chemistry/university/screenshots/2-390.png): 1 overlapping text pair(s).
- [chemistry/university · proposal 3 · 390px](chemistry/university/screenshots/3-390.png): 2 overlapping text pair(s); 1 clipped bounds.
- [computer-science/primary · proposal 1 · 390px](computer-science/primary/screenshots/1-390.png): 1 overlapping text pair(s).
- [earth-science/secondary · proposal 1 · 390px](earth-science/secondary/screenshots/1-390.png): 1 overlapping text pair(s).
- [earth-science/secondary · proposal 1 · 1200px](earth-science/secondary/screenshots/1-1200.png): 1 overlapping text pair(s).
- [earth-science/university · proposal 1 · 390px](earth-science/university/screenshots/1-390.png): 10.41px minimum text.
- [economics/primary · proposal 1 · 390px](economics/primary/screenshots/1-390.png): 1 overlapping text pair(s); 1 clipped bounds.
- [history-civics/university · proposal 2 · 390px](history-civics/university/screenshots/2-390.png): 1 overlapping text pair(s).
- [history-civics/university · proposal 2 · 1200px](history-civics/university/screenshots/2-1200.png): 1 overlapping text pair(s).
- [statistics/primary · proposal 2 · 390px](statistics/primary/screenshots/2-390.png): 11.73px minimum text.
- [statistics/university · proposal 2 · 390px](statistics/university/screenshots/2-390.png): 11.73px minimum text.

## Family coverage by subject

- algebra: probe, quantity, space, structure
- arithmetic: probe, quantity, space, structure
- biology: image, process, quantity, scene, space, structure
- chemistry: probe, process, quantity, scene, space, structure
- computer-science: process, quantity, structure
- earth-science: process, quantity, scene, space, structure
- economics: probe, quantity, space
- geometry: quantity, scene, structure
- history-civics: process, structure
- language-literature: none rendered
- physics: none rendered
- statistics: probe, quantity, structure

Never rendered: stacked-bar, area, histogram, heatmap, threshold-bars, banded-bars, pipeline, cycle, timeline, sequence-strip, state-machine, exchange, routing, ordered-list, tree, layer-stack, set-diagram, cell-grid, source-photo, sourced-photo, generated-illustration, annotated-illustration, before-after, image-pair, image-grid, image-sequence, annotated-text, token-strip, equation-breakdown, worked-solution, code-trace, analogy-map, definition-card, exploded-view, network-schematic, model-3d, system-3d, geometry-figure, parametric-curve, vector-diagram, vector-field, embedding-plot, contour, surface-3d, scatter-3d, sampler, view-toggle, live-input, small-multiples. Some of these kinds cannot be used with the declared capabilities or evidence in this matrix.

## Visual review

I opened both viewport PNGs for 12 Claude figures and two Pi figures (28 screenshots across the twelve subjects; see the [Pi notes](../pi/report.md#visual-review)). This is a sample, not approval of every figure. I added the missing source-passage disclosure to the benchmark page and re-shot both widths. Figure rendering is unchanged by the benchmark: the defects below are retained as evidence rather than painted over or fixed by hand-editing the proposals.

**Compiled, but a poor or incomplete answer**

| Cell and screenshot pair | What is wrong or missing |
|---|---|
| Algebra primary, parameter probe ([1200](algebra/primary/screenshots/3-1200.png), [390](algebra/primary/screenshots/3-390.png)) | The slider changes row number, not number of beds (at 1 the output says 0 beds). It highlights a lookup but never makes the invariant entrance tile or the new group of three visible. Too much interface for the question. |
| Computer science secondary, staged scene ([1200](computer-science/secondary/screenshots/1-1200.png), [390](computer-science/secondary/screenshots/1-390.png)) | Four labelled boxes sound like a trace, but there is no row of entries or moving gap, so one cannot trace the insertion by following marks. The desktop stage has a large empty area around the single row. |
| Earth science primary, plan map ([1200](earth-science/primary/screenshots/1-1200.png), [390](earth-science/primary/screenshots/1-390.png)) | The brooks stop short of the fork, and the downstream channel starts after another gap. There are no flow arrows. This contradicts the intended visual evidence that the channels join, even though the text says they do. |
| Economics university, function plot ([1200](economics/university/screenshots/1-1200.png), [390](economics/university/screenshots/1-390.png)) | Clear curves, but it marks only the new buyer equilibrium. It does not bracket the $6 wedge or show the $4 and $2 changes against the original price. Mobile keeps three generic intercept labels and loses direct curve names, so the least relevant numbers take most of the space. |
| Geometry university, schematic scene ([1200](geometry/university/screenshots/1-1200.png), [390](geometry/university/screenshots/1-390.png)) | The bent relations make the mapped edges look rectangular. The square is not drawn, the parallelogram is not drawn as a parallelogram, and neither traversal has direction arrows. No amount of label spacing would fix the choice of representation. |
| History and civics university, staged scene ([1200](history-civics/university/screenshots/2-1200.png), [390](history-civics/university/screenshots/2-390.png)) | One of the three equivalent boxes just says “3” despite having room for “Certification” in more than one line. The step hides relative timing and the crucial 36-of-48 threshold until the learner reads the notes. A time-scaled figure would show how close certification was to ratification. |

**Stronger, with limits**

- [Arithmetic primary · 1200](arithmetic/primary/screenshots/1-1200.png) / [390](arithmetic/primary/screenshots/1-390.png): a directly labelled shared whole makes Ada's larger share easy to see. Percentages compete with the intended unit; eight individual eighths would better support a primary learner counting equal pieces.
- [Algebra secondary · 1200](algebra/secondary/screenshots/2-1200.png) / [390](algebra/secondary/screenshots/2-390.png): the trace starts precisely at the crossing and the curves swap order. On mobile the 6-dollar intercept label crosses the other curve, while a legend rather than direct curve labels must do more of the work.
- [Biology secondary annotated photo · 1200](biology/secondary/screenshots/1-1200.png) / [390](biology/secondary/screenshots/1-390.png), [hotspot · 1200](biology/secondary/screenshots/2-1200.png) / [390](biology/secondary/screenshots/2-390.png): the admitted crop makes the slit identifiable and both forms credit the source. Both label “Guard cells” with a single target on one of the two cells; a pair of outlines would teach the pairing better. The long pore leader runs close to the existing microscope pointer. Both alternate kinds use the same photograph, so they are not independent modalities.
- [Chemistry secondary · 1200](chemistry/secondary/screenshots/1-1200.png) / [390](chemistry/secondary/screenshots/1-390.png): zero marks for depleted oxygen and pre-reaction water are useful. Grouped bars tell what was left but omit the two-hydrogen-to-one-oxygen grouping that explains why oxygen runs out.
- [Statistics secondary · 1200](statistics/secondary/screenshots/1-1200.png) / [390](statistics/secondary/screenshots/1-390.png): aligned medians and visibly different box widths answer the question. Desktop ticks make the shared 6 explicit; mobile ticks skip it, making the shared position easier to compare than to read exactly.

**Authoring and catalog limits.** A kind's schema tells writers field shape, but not every domain constraint. For example, the secondary civics task has two initial routes that merge. The pipeline compiler instead requires every node to be reachable from the first spine node; the first attempt did not compile, and the subscription limit prevented a repair. This is not evidence the catalog cannot represent this with any kind. The screenshot sample also shows that passing geometric box checks does not prove a diagram has the right geometry or meaningful edge topology. There was no image generation, and no photo search was needed: both photo variants bind the same local classroom asset. At 390px the mobile rendering remains a product-quality benchmark, not a textbook-ready set.
