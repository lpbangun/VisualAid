# Subject × level benchmark: claude

36/36 cells completed; 0 writer-blocked. 101 scored slots (125 JSON submissions, including repairs). 97.0% compiled **among scored slots**; blocked cells without proposals are not in that denominator. Fallbacks are a subset of successfully compiled slots.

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
| [history-civics/secondary](history-civics/secondary/index.html) | 3 | 2 | 1 | 0 | 0 | concept-graph, block-diagram, staged-scene | process, structure |
| [history-civics/university](history-civics/university/index.html) | 3 | 3 | 0 | 0 | 0 | flow, staged-scene, concept-graph | process, structure |
| [language-literature/primary](language-literature/primary/index.html) | 2 | 2 | 0 | 0 | 0 | annotated-text, schematic-scene | language, scene |
| [language-literature/secondary](language-literature/secondary/index.html) | 3 | 3 | 0 | 0 | 0 | concept-graph, annotated-text, predict-reveal | language, probe, structure |
| [language-literature/university](language-literature/university/index.html) | 2 | 1 | 0 | 0 | 1 | concept-graph | structure |
| [physics/primary](physics/primary/index.html) | 3 | 1 | 1 | 0 | 1 | relation-list, concept-graph | structure |
| [physics/secondary](physics/secondary/index.html) | 3 | 2 | 1 | 0 | 0 | multi-line, scatter, comparison-matrix | quantity, structure |
| [physics/university](physics/university/index.html) | 3 | 2 | 0 | 0 | 1 | line, stat | quantity |
| [statistics/primary](statistics/primary/index.html) | 3 | 3 | 0 | 0 | 0 | part-whole, split-diagram, bar | quantity, structure |
| [statistics/secondary](statistics/secondary/index.html) | 3 | 3 | 0 | 0 | 0 | box, dot-strip, predict-reveal | probe, quantity |
| [statistics/university](statistics/university/index.html) | 3 | 3 | 0 | 0 | 0 | part-whole, split-diagram, bar | quantity, structure |

## Failures and blockers

- **language-literature/university, proposal 1**: block-route /fields/relationships/0 — Use a checked flow from one component to a component in the next stage.
- **physics/primary, proposal 1**: symbol-mismatch /fields/parts/2/state — The state claim must read “Open” or “Closed”.
- **physics/university, proposal 1**: invalid-field /fields/dataset — Checkpoints must match the first formula at their x values (within dataset precision).

## Layout

196 figure screenshots; 21 have box or size findings. Initial states only, at 1200px and 390px with device scale 2. The font floor is 12 CSS px, including SVG viewBox scaling. Text overlaps use a 1px tolerance. Bounds include SVG geometry, text, and raster/CSS bar boxes, not stroke paint, occlusion, arbitrary clip paths, or interactive states beyond the initial one. Disclosures are measured as rendered (typically closed); a box intersection is not necessarily an ink collision. See scores for exact pair and clip details.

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
- [physics/university · proposal 2 · 390px](physics/university/screenshots/2-390.png): 1 overlapping text pair(s); 1 clipped bounds.
- [statistics/primary · proposal 2 · 390px](statistics/primary/screenshots/2-390.png): 11.73px minimum text.
- [statistics/university · proposal 2 · 390px](statistics/university/screenshots/2-390.png): 11.73px minimum text.

## Family coverage by subject

Coverage is based on rendered kinds, not failed or replaced requests. Missing families are gaps in this run, not proof that a subject cannot use those families.

| Subject | Writer completed | Families used | Families never used |
|---|---:|---|---|
| algebra | 3/3 | probe, quantity, space, structure | process, image, language, scene |
| arithmetic | 3/3 | probe, quantity, space, structure | process, image, language, scene |
| biology | 3/3 | image, process, quantity, scene, space, structure | language, probe |
| chemistry | 3/3 | probe, process, quantity, scene, space, structure | image, language |
| computer-science | 3/3 | process, quantity, structure | image, language, scene, space, probe |
| earth-science | 3/3 | process, quantity, scene, space, structure | image, language, probe |
| economics | 3/3 | probe, quantity, space | process, structure, image, language, scene |
| geometry | 3/3 | quantity, scene, structure | process, image, language, space, probe |
| history-civics | 3/3 | process, structure | quantity, image, language, scene, space, probe |
| language-literature | 3/3 | language, probe, scene, structure | quantity, process, image, space |
| physics | 3/3 | quantity, structure | process, image, language, scene, space, probe |
| statistics | 3/3 | probe, quantity, structure | process, image, language, scene, space |

## Kind coverage

**Never proposed (43):** stacked-bar, area, histogram, heatmap, banded-bars, timeline, sequence-strip, state-machine, exchange, routing, ordered-list, tree, layer-stack, set-diagram, cell-grid, source-photo, sourced-photo, generated-illustration, annotated-illustration, before-after, image-pair, image-grid, image-sequence, token-strip, equation-breakdown, worked-solution, code-trace, analogy-map, definition-card, exploded-view, model-3d, system-3d, geometry-figure, parametric-curve, vector-diagram, vector-field, embedding-plot, contour, surface-3d, scatter-3d, sampler, live-input, small-multiples. This counts named catalog kinds in parseable proposal arrays from any turn, including failed or replaced requests. Unknown names and non-array responses do not count.

**Never rendered (48):** stacked-bar, area, histogram, heatmap, threshold-bars, banded-bars, pipeline, cycle, timeline, sequence-strip, state-machine, exchange, routing, ordered-list, tree, layer-stack, set-diagram, cell-grid, source-photo, sourced-photo, generated-illustration, annotated-illustration, before-after, image-pair, image-grid, image-sequence, token-strip, equation-breakdown, worked-solution, code-trace, analogy-map, definition-card, exploded-view, network-schematic, model-3d, system-3d, geometry-figure, parametric-curve, vector-diagram, vector-field, embedding-plot, contour, surface-3d, scatter-3d, sampler, view-toggle, live-input, small-multiples. Some kinds cannot be used with the declared capabilities or evidence in this matrix.

## Poor answers that compiled

I inspected the 1200 CSS px captures for all 36 cells: all 98 rendered figures, grouped into per-cell contact sheets for comparison. Links below go to the original PNGs. A figure is listed when its visible encoding omits or obscures something essential to the question, materially misleads, or fails to work as an independent alternate. Labels in the last column identify the main cause, not an automatic judgment. Figures not listed are not certified; I did not review every 390 px capture or every interactive state in this pass.

| Figure (1200 px unless noted) | What is weak | Main cause |
|---|---|---|
| [Algebra primary 2 · lookup](algebra/primary/screenshots/2-1200.png) | Highlights the four-tile result but doesn't distinguish the fixed entrance tile from each new group of three. The learner still has to infer the rule from a table. | Writer choice |
| [Algebra primary 3 · parameter probe](algebra/primary/screenshots/3-1200.png) | The slider advances table row number: setting 1 means zero beds. Moving it never shows the invariant tile or adds a visible group of three. | Writer choice |
| [Algebra university 1 · function plot](algebra/university/screenshots/1-1200.png) | The trace reports coordinates on the V, not the secant slopes. It shows where the cusp is, but leaves the reason for non-differentiability implicit. | Writer choice |
| [Arithmetic primary 3 · bar](arithmetic/primary/screenshots/3-1200.png) | Shows 3 vs 2, but separate bars don't show why the pieces are comparable: all are equal parts of one tray. | Writer choice |
| [Arithmetic secondary 1 · bar](arithmetic/secondary/screenshots/1-1200.png) | Four prices are readable, but the chart treats the offers as parallel categories rather than marking the second reduction against the new $80 base. At [390 px](arithmetic/secondary/screenshots/1-390.png) labels also have measured collisions. | Writer choice; library rendering on mobile |
| [Arithmetic secondary 2 · number line](arithmetic/secondary/screenshots/2-1200.png) | The prices are located, but there are no spans showing $20 vs $16 or which amount each 20% applies to. | Writer choice |
| [Arithmetic secondary 3 · stat](arithmetic/secondary/screenshots/3-1200.png) | Reports the $4 price difference without showing why the repeated discount uses a smaller base. | Writer choice |
| [Arithmetic university 1 · scatter](arithmetic/university/screenshots/1-1200.png) | When both methods give +$0.05, markers overprint. It is much harder to count the positive and negative contributions than in the dot strip. | Writer choice; library rendering of coincident marks |
| [Arithmetic university 3 · playback](arithmetic/university/screenshots/3-1200.png) | Joins four discrete rounding cases with sloped segments, and the two views use different vertical scales (only one shows zero). The visual comparison should be of signed contributions, not interpolated slopes. | Writer choice; library rendering of separate scales |
| [Biology primary 1 · staged scene](biology/primary/screenshots/1-1200.png) | A route crosses the seed label; root and shoot become 4 and 2. Stage numbering differs from the part key, so following the animation is harder than reading the flow. | Library rendering; writer choice of layout |
| [Biology primary 2 · schematic scene](biology/primary/screenshots/2-1200.png) | Root and shoot are interchangeable rectangles, and an arrow up from the seed points toward true leaves. The notes give the order, but the picture does not show which part emerges first. | Writer choice |
| [Biology secondary 3 · concept graph](biology/secondary/screenshots/3-1200.png) | It says guard cells border a pore, but no surface is shown and a learner cannot locate the pore. | Writer choice |
| [Biology university 1 · function plot](biology/university/screenshots/1-1200.png) | Starts the trace at x ≈ 6.88, with no Km landmark or marked before/after intervals. It shows saturation but leaves the specific comparison in the question to the learner. | Writer choice |
| [Biology university 3 · scatter](biology/university/screenshots/3-1200.png) | A few dots show levelling-off, but neither Km nor the two doubling intervals are identified. | Writer choice |
| [Chemistry primary 1 · staged scene](chemistry/primary/screenshots/1-1200.png) | Three boxes are named but the transition arrows do not say dissolving or evaporation; the initial note describes only visible grains. The interaction highlights states instead of making the conservation of salt visible. | Writer choice |
| [Chemistry primary 2 · schematic scene](chemistry/primary/screenshots/2-1200.png) | Identical water-filled symbols for visible grains, clear solution and recovered solid can suggest nothing changed. The words do the work. | Writer choice |
| [Chemistry secondary 1 · grouped bars](chemistry/secondary/screenshots/1-1200.png) | Shows oxygen at zero and water at four, but supplies no 2-to-1 grouping to explain why oxygen limits the yield. | Writer choice |
| [Chemistry secondary 2 · slope](chemistry/secondary/screenshots/2-1200.png) | The crossed before/after slopes draw attention to the direction of change, not the two complete reaction groups that set the yield. | Writer choice |
| [Chemistry secondary 3 · comparison matrix](chemistry/secondary/screenshots/3-1200.png) | Repeats the counts, without marking how the reactants pair or how to derive the yield. | Writer choice |
| [Chemistry university 2 · line](chemistry/university/screenshots/2-1200.png) | The log-only view makes equal vertical drops look like the answer unless the student reconstructs the missing concentration scale. | Writer choice |
| [Computer science primary 1 · line](computer-science/primary/screenshots/1-1200.png) | Shows positions 5–7 remain but turns cards into a continuous graph, including non-card positions. It doesn't visibly eliminate 1–4 using the comparison 12 > 8. | Writer choice |
| [Computer science primary 2 · value table](computer-science/primary/screenshots/2-1200.png) | Lists the sorted cards but shows neither the middle test nor the discarded half. | Writer choice |
| [Computer science primary 3 · lookup](computer-science/primary/screenshots/3-1200.png) | Starts with key 6 and returns 12, as though the position were known. The task starts with target 12 and asks how to discover the position. | Writer choice |
| [Computer science secondary 1 · staged scene](computer-science/secondary/screenshots/1-1200.png) | Four boxes describe operations but never show the array, the moving gap, or the stop comparison in place. The diagram also takes a tall canvas for one row. | Writer choice; library rendering of stage canvas |
| [Computer science secondary 3 · concept graph](computer-science/secondary/screenshots/3-1200.png) | Re-encodes the ordered prose in boxes, without depicting the changing array or showing why 2 stays put in the sorted prefix. | Writer choice |
| [Computer science university 3 · slope](computer-science/university/screenshots/3-1200.png) | Six endpoints all land on 1; two exact ties also share a start. The learner cannot reliably trace each argument back along its line. The grouped bars make the same comparison clearer. | Writer choice; library rendering of coincident paths |
| [Earth science primary 1 · plan map](earth-science/primary/screenshots/1-1200.png) | Both brooks stop short of the fork, the stream starts after another gap, and no arrows show flow. This contradicts the visible topology the question calls for. | Writer choice of geometry/routes |
| [Earth science secondary 2 · coordinate plane](earth-science/secondary/screenshots/2-1200.png) | The five numbered points mark positions, but there's no contrast of runs for equal rises or indication of contour spacing. | Writer choice |
| [Earth science secondary 3 · scatter](earth-science/secondary/screenshots/3-1200.png) | Isolated dots leave the two stretches implicit and show neither gradient measurement nor the spacing of successive contour crossings. | Writer choice |
| [Earth science university 1 · cross-section](earth-science/university/screenshots/1-1200.png) | A textured two-layer block shows neither a seismic path crossing the boundary nor a path that cannot cross. The explanation is relegated to the notes. | Writer choice |
| [Economics primary 2 · coordinate plane](economics/primary/screenshots/2-1200.png) | The numbers next to the dots identify points, not bundle sizes; negative rides have no meaning here. No graphical change of two rides for three snacks is shown. | Writer choice |
| [Economics secondary 3 · scatter](economics/secondary/screenshots/3-1200.png) | The tiny first split is nearly hidden by overprinting at year two, and there is no cue to the $110 base. | Writer choice; library rendering of nearly coincident marks |
| [Economics university 1 · function plot](economics/university/screenshots/1-1200.png) | Starts at the new buyer equilibrium but does not bracket the $6 wedge or measure the $4 and $2 changes from the original clearing price. The [mobile view](economics/university/screenshots/1-390.png) gives priority to generic intercepts over direct curve names. | Writer choice; library rendering on mobile |
| [Economics university 2 · grouped bars](economics/university/screenshots/2-1200.png) | Prices alone let a reader calculate the burden, but omit the quantity change and how the equilibria are determined. | Writer choice |
| [Economics university 3 · multi-line](economics/university/screenshots/3-1200.png) | Both supply curves have the same direct label, “Supply”; the complete name survives only in the key. The distinction is central to reading the wedge. | Library rendering |
| [Geometry primary 1 · side by side](geometry/primary/screenshots/1-1200.png) | The two panels plot the same fence lengths as bars and dots. Neither shows the equal tile counts or the two outlines. | Writer choice |
| [Geometry primary 2 · bar](geometry/primary/screenshots/2-1200.png) | Reports 16 vs 14 without showing why the gardens use the same number of tiles. | Writer choice |
| [Geometry secondary 1 · relation list](geometry/secondary/screenshots/1-1200.png) | Route topology and names don't show the two triangles or multiplication of independent dimensions. | Writer choice |
| [Geometry secondary 2 · schematic scene](geometry/secondary/screenshots/2-1200.png) | Orthogonal routes replace both hypotenuses with doglegs, depicting shapes that are not triangles. Formula notes cannot correct the drawing. | Writer choice of kind; library route rendering |
| [Geometry secondary 3 · concept graph](geometry/secondary/screenshots/3-1200.png) | Vertex cards and dashed routing do not encode either area or a geometric enlargement. | Writer choice |
| [Geometry university 1 · schematic scene](geometry/university/screenshots/1-1200.png) | Right-angle routing turns the mapped boundary into an apparent rectangle. No closed source square or directed traversal makes the orientation reversal visible. | Writer choice of kind; library route rendering |
| [Geometry university 2 · concept graph](geometry/university/screenshots/2-1200.png) | The positions of the graph cards do not represent coordinates; the square, orientation and area comparison are absent. | Writer choice |
| [Geometry university 3 · relation list](geometry/university/screenshots/3-1200.png) | The map lists image vertices, but never draws the source and image polygons on comparable scales or traces their orientation. | Writer choice |
| [History/civics primary 2 · staged scene](history-civics/primary/screenshots/2-1200.png) | Four of five boxes reduce to numbers, and the arrow from the vote to signs reads as unconditional. The passing condition is what the learner needs. | Library rendering of labels; writer choice of transition encoding |
| [History/civics secondary 2 · block diagram](history-civics/secondary/screenshots/2-1200.png) | Works by itself, but is almost indistinguishable from proposal 1: same nodes, placements, arrows and text. The second kind adds no useful alternate way to learn. | Writer choice |
| [History/civics secondary 3 · staged scene](history-civics/secondary/screenshots/3-1200.png) | The merge is visible, but every node is numbered despite desktop space. The first note describes Congress only while both routes are highlighted. Students must cross-reference the key for the crucial ratification step. | Library rendering; writer choice of stages |
| [History/civics university 2 · staged scene](history-civics/university/screenshots/2-1200.png) | “Certification” is reduced to 3; the initial panel shows only the proposal date. Neither the threshold nor the short interval between ratification and certification is visually encoded. | Writer choice; library rendering of labels |
| [Language/literature primary 2 · schematic scene](language-literature/primary/screenshots/2-1200.png) | Four empty boxes with displaced labels obscure the original sentence. No mark singles out who chased or relates the subject to the verb. | Writer choice |
| [Language/literature secondary 2 · annotated text](language-literature/secondary/screenshots/2-1200.png) | Underlines all three chunks and says attachment is ambiguous, but never shows which reading gives binoculars to the speaker and which to the ranger. | Writer choice |
| [Language/literature secondary 3 · predict/reveal](language-literature/secondary/screenshots/3-1200.png) | Response cards show two paraphrases, but the visible prompt is only the sentence plus “Pick a position on the outcome track.” It doesn't ask a concrete question or depict what attaches to what. | Writer choice of prompt and kind |
| [Language/literature university 2 · concept graph](language-literature/university/screenshots/2-1200.png) | The cards identify good cues, but the node called “Combined sentence” never displays that sentence. The learner can't locate the shifts in the actual excerpt. | Writer choice |
| [Physics primary 2 · relation list](physics/primary/screenshots/2-1200.png) | A closed loop of three boxes supplies connectivity but never depicts an open switch or which lamp state goes with the gap. | Writer choice; brief lacks standalone states required by the circuit kind |
| [Physics primary 3 · concept graph](physics/primary/screenshots/3-1200.png) | Again draws only the connected loop, so the “break” appears solely in a description, not on the relevant path. | Writer choice; same brief limitation as proposal 2 |
| [Physics secondary 3 · comparison matrix](physics/secondary/screenshots/3-1200.png) | Lists speeds rather than comparing acceleration. The learner must derive 4 vs 2 m/s² without a rise/run comparison or a reference to the identical force. | Writer choice |
| [Physics university 3 · stat](physics/university/screenshots/3-1200.png) | Reports 6.321 V with a bare “1”; it doesn't show the 10 V ceiling, the next interval, or why the remaining gap shrinks. | Writer choice; renderer doesn't show the x-axis label alongside the value |
| [Statistics primary 2 · split diagram](statistics/primary/screenshots/2-1200.png) | The yellow segment shows “3,” a key number easily mistaken for three wedges beside “4 wedges” and “3 wedges.” The child must use the key to recover that there is one yellow wedge. | Library rendering |
| [Statistics secondary 3 · predict/reveal](statistics/secondary/screenshots/3-1200.png) | Displays the equal-median statement and two class choices, but no spreads or question about the middle half. It tests guessing rather than reading a comparison from evidence. | Writer choice |
| [Statistics university 1 · part-whole](statistics/university/screenshots/1-1200.png) | Shows the correct positive-flag denominator, but not why false flags dominate: a small false-positive rate applied to a much bigger pool. | Writer choice |
| [Statistics university 2 · split diagram](statistics/university/screenshots/2-1200.png) | The positive-only block repeats the numerator/denominator split without showing the underlying population or screening rates. | Writer choice |
| [Statistics university 3 · bar](statistics/university/screenshots/3-1200.png) | The 931 correct clears dominate the scale, masking the 18-versus-49 comparison. No grouping or linked denominator shows which parcels were flagged. | Writer choice |

Examples worth retaining as contrasts: [hire-plan trace](algebra/secondary/screenshots/2-1200.png) starts at the exact crossing; [rounding dot strip](arithmetic/university/screenshots/2-1200.png) stacks counts on both sides of zero; [leaf annotation](biology/secondary/screenshots/1-1200.png) links the actual slit to a label (the single guard-cell point does not outline the pair); [physics speed lines](physics/secondary/screenshots/1-1200.png) make the slope difference visible; [box summary](statistics/secondary/screenshots/1-1200.png) aligns both medians on a shared scale.

## Compiler constraints to surface in `discover()`

- **`pipeline` — directed reachability from the first spine entity.** Treat the selected `/fields/routes/*/relation` IDs as directed `flow` edges with the checked brief's `from → to` endpoints. Starting at `/fields/spine/sequence/0` (not the first item of `/fields/nodes`), every `/fields/nodes/*/entity` must be reachable by following those selected edges forward; the start is trivially reachable. A link in the brief but omitted from `routes` cannot establish reachability. Spine links must also be present in `routes`. Two independent upstream entries that only merge downstream are invalid even if the graph is weakly connected; the first entry cannot reach the other. The compiler at `src/catalog/kinds/process/pipeline.mjs` emits `invalid-field` at `/fields/nodes`: “Every pipeline node needs a path from the first spine step.” See [secondary civics turn 1](history-civics/secondary/run.json); repair used `concept-graph` without inventing a common predecessor. **Discovery suggestion:** attach a kind-level semantic constraint with `start: spine.sequence[0]`, `edges: routes[*].relation` (checked directed flow), `targets: nodes[*].entity`, and the diagnostic path. A schema description on `spine` can restate it; ordinary field-shape validation can't prove it.
- **`network-schematic` — conditional state field and exact resolved claim text.** A `/fields/parts/i/state` claim ID is required for `symbol: "switch"` or `"breaker"` and forbidden for other symbols. The binder resolves it through `ctx.claim()`, lowercases the checked claim text, and compares it with `open` or `closed` with no trimming, punctuation stripping, or inference. Thus `Open`, `open` and `CLOSED` pass the value comparison; `Open switch: broken loop, lamp off.`, `Closed.` and a surrounding-space variant do not. The proposal supplies an ID, not a free-form state string. `src/catalog/kinds/scene/network-schematic.mjs` emits `symbol-mismatch` at `/fields/parts/i/state` for missing/forbidden state or a nonmatching literal; the latter diagnostic says “The state claim must read ‘Open’ or ‘Closed’.” See [primary physics](physics/primary/run.json). **Discovery suggestion:** expose the `requiredFor`/`forbiddenOtherwise` symbols, the case-insensitive exact resolved-text enum and the diagnostic path. If discovery becomes evidence-aware, flag when no cleared claim can satisfy the enum, rather than inviting the writer to invent one.
