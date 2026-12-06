# VisualAid catalog v1 (draft)

This is the target vocabulary for VisualAid: every kind of visual a writer may ask for, what a host must be able to do to show it, how it is coloured, and how it travels over A2UI into a notebook. It is a specification. The `Status` column records shared conformance, including the declared fallback, rather than mere module presence.

The source of truth is `src/catalog/catalog.v1.json`. The tables in this file are generated from it. Run `node scripts/catalog-check.mjs` to check the catalog and the colour rules, and add `--write` to refresh the tables after an edit.

## The bar

Three references set the granularity and the level of interaction.

- **gemma.ai visual guide to Gemma 4** (`gemma.ai/tutorials/visual-guides/gemma-4/`). Forty static figures in one article, each a specific diagram type: layer stacks, side-by-side stacks, a sequence strip with a sliding window, vector rotation, patch grids, tensor splits, lookup tables, routing diagrams, an embedding-space plot, a spectrogram. This sets how fine the catalog must be. "Chart" and "scene" are not enough.
- **gemma.ai "How LLMs work"** (`gemma.ai/learn/how-llms-work/`). Five chapters that alternate prose with live demos: a tokenizer that colours text by token type, a point cloud with analogy arrows, sliders that reshape a probability distribution with a cutoff line, a sample button, view toggles, and stepped playback. This sets the interaction bar, covered by the Probe family.
- **How It's Wired** (`how-its-wired.vercel.app`). A navigable 3D model of a home distribution board whose parts can be switched and tripped. This sets the 3D bar: a physical system with states, as well as mathematical surfaces.

## Who writes what

The division of labour does not change from v2.

1. The **writer** (an agent role inside the host product) reads the passage and the learner's level, and returns a data-only proposal that names a kind from this catalog and fills its fields. It never writes markup, SVG or A2UI.
2. **VisualAid** checks the proposal against the kind's schema, the source evidence and the host's declared capabilities, and compiles it. If the host lacks a capability, VisualAid follows the kind's fallback instead of failing.
3. The **host** wraps the compiled result in A2UI messages and renders it with the VisualAid components registered in its A2UI client.

## Families

Eight families, one per question a learner can have. A quiet family marker above each canvas pairs a catalog glyph and hue with the family name. Data marks use a separate colour rule.

<!-- generated:families -->
| Family | Hue | The learner's question | Kinds |
|---|---|---|---|
| Quantity | blue | How much, how many, how does it compare or change? | 17 |
| Process and time | green | What happens, in what order, and what triggers what? | 10 |
| Structure | violet | What are the parts and how are they related? | 11 |
| Image | amber | What does it look like, and where on it is the thing? | 10 |
| Language and notation | magenta | What does this text, symbol or expression say, piece by piece? | 7 |
| Scene and model | orange | How is a physical thing or place arranged, and how does it behave? | 7 |
| Space and function | teal | How do position, shape and a mathematical relationship behave? | 11 |
| Probe | red | What happens if I change this? | 7 |
<!-- /generated:families -->

## Kinds

`shipped` means both example levels pass shared conformance. `extend` and `new` are not yet conforming, even if the main renderer is present. Run `node scripts/catalog-status.mjs --write` after changing kind contracts to record the current test results and regenerate the tables.

<!-- generated:kinds -->
### Quantity (blue)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Bar comparison | `VaBar` | Which category is larger, and by how much? | none | Exact-value table | shipped |
| Grouped bars | `VaGroupedBar` | How do two to four series compare within each category? | none | Exact-value table | shipped |
| Stacked bars | `VaStackedBar` | How do parts add up to each total? | none | Exact-value table | shipped |
| Part of a whole | `VaPartWhole` | What share does each part take? One segmented bar or a 10 by 10 unit grid; never a pie. | none | Exact-value table | shipped |
| Line over an ordered axis | `VaLine` | How does one quantity change? | none | Exact-value table | shipped |
| Multiple lines | `VaMultiLine` | How do two to four series change against each other? | none | Exact-value table | shipped |
| Area | `VaArea` | How does an accumulated amount change? | none | Line over an ordered axis | shipped |
| Slope (before and after) | `VaSlope` | Which items rose and which fell between two moments? | none | Exact-value table | shipped |
| Scatter | `VaScatter` | Do two measures move together? | none | Exact-value table | shipped |
| Histogram | `VaHistogram` | How are values spread out? | none | Exact-value table | shipped |
| Dot strip | `VaDotStrip` | Where does each individual value sit? | none | Exact-value table | shipped |
| Box summary | `VaBox` | How do the middle and spread of groups compare? | none | Exact-value table | shipped |
| Heatmap | `VaHeatmap` | Where in a two-way grid is a quantity high or low? Covers spectrograms and attention weights. | none | Exact-value table | shipped |
| Bars with a cutoff | `VaThresholdBars` | Which values fall on each side of a threshold? | none | Bar comparison | shipped |
| Banded spectrum | `VaBandedBars` | How do many small values group into named bands? | none | Bar comparison | shipped |
| Headline number | `VaStat` | What is the one number that matters, with its unit and comparison? | none | words | shipped |
| Exact-value table | `VaValueTable` | What are the exact values? | none | words | shipped |

### Process and time (green)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Step flow | `VaFlow` | What are the steps in order? | none | Ordered steps in words | shipped |
| Pipeline with branches and loops | `VaPipeline` | Where does the path split, merge or feed back? | none | Step flow | shipped |
| Cycle | `VaCycle` | What repeats, and where does it restart? | none | Step flow | shipped |
| Timeline | `VaTimeline` | When did each thing happen, and how far apart? | none | Ordered steps in words | shipped |
| Sequence strip with a window | `VaSequenceStrip` | Which items in a row are in view at this step? | none | Ordered steps in words | shipped |
| Staged scene | `VaStagedScene` | What changes at each stage of the same picture? | `render.interact` | Step flow | shipped |
| State diagram | `VaStateMachine` | What states exist and what moves between them? | none | Exact-value table | shipped |
| Exchange between actors | `VaExchange` | Who sends what to whom, in order? | none | Ordered steps in words | shipped |
| Routing (one to few of many) | `VaRouting` | Which few of many options are chosen for this input? | none | Step flow | shipped |
| Ordered steps in words | `VaOrderedList` | What are the steps, in text? | none | words | shipped |

### Structure (violet)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Concept graph | `VaConceptGraph` | Which ideas connect, and how? | none | Relations in words | shipped |
| Hierarchy | `VaTree` | What contains or descends from what? | none | Relations in words | shipped |
| Layer stack | `VaLayerStack` | What are the layers, and which ones differ? | none | Ordered steps in words | shipped |
| Block diagram | `VaBlockDiagram` | What components make up the system and what passes between them? | none | Relations in words | shipped |
| Sets and overlap | `VaSetDiagram` | What is shared and what is distinct? Two or three sets only. | none | Comparison matrix | shipped |
| Cell grid | `VaCellGrid` | Which cells of a grid are in which state? Covers patch grids and lit-dot grids. | none | Exact-value table | shipped |
| Split and slice | `VaSplitDiagram` | How is one block divided into named portions? Covers tensor and parameter splits. | none | Exact-value table | shipped |
| Lookup | `VaLookup` | Which row does this key select, and what comes out? | none | Exact-value table | shipped |
| Comparison matrix | `VaComparisonMatrix` | How do several things compare on the same attributes? | none | Exact-value table | shipped |
| Side by side | `VaSideBySide` | What is the one difference between two otherwise equal diagrams? | none | Comparison matrix | shipped |
| Relations in words | `VaRelationList` | What are the relationships, in text? | none | words | shipped |

### Image (amber)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Source photo | `VaSourcePhoto` | What does the real thing look like? | `image.display` | words | shipped |
| Photo found for the passage | `VaSourcedPhoto` | What does the real thing look like, when the lesson supplied no photo? | `image.display`, `image.search`, `image.evaluate` | Generated illustration | shipped |
| Annotated photo | `VaAnnotatedPhoto` | Where on the photo is each feature? Pins, outlined regions, callouts and a numbered key. | `image.display` | Source photo | shipped |
| Photo with hotspots | `VaHotspotPhoto` | What is this part? The learner opens one feature at a time. | `image.display`, `render.interact` | Annotated photo | shipped |
| Generated illustration | `VaGeneratedIllustration` | What might it look like? Labelled as generated; never evidence. | `image.display`, `image.generate`, `image.evaluate` | Schematic scene | shipped |
| Annotated generated illustration | `VaAnnotatedIllustration` | Which part of the picture is which? Labels are drawn by the renderer, never inside the image. | `image.display`, `image.generate`, `image.evaluate` | Schematic scene | shipped |
| Before and after | `VaBeforeAfter` | What changed between two images of the same frame? | `image.display`, `render.interact` | Image pair | shipped |
| Image pair | `VaImagePair` | How do two images differ, shown next to each other? | `image.display` | words | shipped |
| Image cut into a grid | `VaImageGrid` | How is an image divided into patches or tiles? | `image.display` | Cell grid | shipped |
| Image sequence | `VaImageSequence` | How does the appearance change across a few frames? | `image.display` | Ordered steps in words | shipped |

### Language and notation (magenta)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Annotated passage | `VaAnnotatedText` | Which words carry the idea, and what does each marked span mean? | none | words | shipped |
| Segmented text | `VaTokenStrip` | How is a string cut into pieces, and what type is each piece? | none | Exact-value table | shipped |
| Equation breakdown | `VaEquationBreakdown` | What does each term of the formula stand for? | `render.math` | Exact-value table | shipped |
| Worked solution | `VaWorkedSolution` | How does each line follow from the one before? | none | Ordered steps in words | shipped |
| Code trace | `VaCodeTrace` | What does each line do to the values? | none | Exact-value table | shipped |
| Analogy map | `VaAnalogyMap` | Which part of the familiar thing matches which part of the new one? | none | Comparison matrix | shipped |
| Definition with example and non-example | `VaDefinitionCard` | What counts as this term and what does not? | none | words | shipped |

### Scene and model (orange)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Schematic scene | `VaSchematicScene` | How are the parts arranged and joined? | none | Relations in words | shipped |
| Cross-section | `VaCrossSection` | What is inside, layer by layer? | none | Schematic scene | shipped |
| Exploded parts | `VaExplodedView` | What are the parts and how do they fit together? | none | Schematic scene | shipped |
| Plan or map | `VaPlanMap` | Where are things relative to each other on the ground? | none | Relations in words | shipped |
| Circuit or network schematic | `VaNetworkSchematic` | What is wired to what, using the field's standard symbols? | none | Relations in words | shipped |
| 3D model | `VaModel3d` | How is the object built in three dimensions? The learner orbits, zooms and isolates parts. | `render.webgl`, `render.interact` | Exploded parts | shipped |
| 3D system with states | `VaSystem3d` | What does the system do when a part is switched? The home distribution board example. | `render.webgl`, `render.interact` | Staged scene | shipped |

### Space and function (teal)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Number line | `VaNumberLine` | Where do values and intervals sit relative to each other? | none | Exact-value table | shipped |
| Coordinate plane | `VaCoordinatePlane` | Where are these points, segments and shapes? | none | Exact-value table | shipped |
| Geometry figure | `VaGeometryFigure` | What are the lengths, angles and constructions in this figure? | none | words | shipped |
| Function plot | `VaFunctionPlot` | What shape does this function make, and where are its key points? | `compute.expr` | Line over an ordered axis | shipped |
| Parametric curve | `VaParametricCurve` | What path does a point trace as the parameter runs? | `compute.expr` | Coordinate plane | shipped |
| Vector diagram | `VaVectorDiagram` | How do these arrows add, scale or rotate? | none | Exact-value table | shipped |
| Vector field | `VaVectorField` | Which way and how strongly does the field point at each place? | `compute.expr` | Vector diagram | shipped |
| Labelled point cloud | `VaEmbeddingPlot` | Which items sit near each other, and what direction separates the groups? | none | Comparison matrix | shipped |
| Contour map | `VaContour` | Where is a two-input function high, low or flat? | `compute.expr` | Heatmap | shipped |
| 3D surface | `VaSurface3d` | What does a two-input function look like as a landscape? | `compute.expr`, `render.webgl`, `render.interact` | Contour map | shipped |
| 3D point cloud | `VaScatter3d` | How are points arranged when three measures matter? | `render.webgl`, `render.interact` | Labelled point cloud | shipped |

### Probe (red)

| Kind | A2UI component | Answers | Needs | Falls back to | Status |
|---|---|---|---|---|---|
| Parameter probe | `VaParameterProbe` | What happens to the picture as I move this value? One to three sliders bound to another kind. | `render.interact` | Small multiples | shipped |
| Sampler | `VaSampler` | What comes out when I draw from this distribution? | `render.interact` | Bars with a cutoff | shipped |
| View toggle | `VaViewToggle` | What is the same content in its other form? | `render.interact` | Side by side | shipped |
| Predict, then reveal | `VaPredictReveal` | What do I expect, before I see it? | `render.interact` | words | shipped |
| Playback | `VaPlayback` | How does it unfold when played, paused and stepped? | `render.interact`, `render.motion` | Staged scene | shipped |
| Live input | `VaLiveInput` | What does the system do with my own input? | `render.interact`, `compute.live` | Segmented text | shipped |
| Small multiples | `VaSmallMultiples` | How does the picture look at three or four fixed settings? The static form of a probe. | none | Exact-value table | shipped |
<!-- /generated:kinds -->

## Capabilities

A host declares what it can do when it creates the explainer host. The writer sees the declared list through `discover()` and should only propose kinds the host can show. The compiler enforces it either way.

<!-- generated:capabilities -->
| Capability | Meaning | Kinds that need it |
|---|---|---|
| `render.svg` | Static SVG and DOM. Every host has this. | all |
| `render.interact` | Pointer and keyboard interaction: hover, focus, select, drag, sliders. | 13 |
| `render.motion` | Timed animation and playback. Off when the learner prefers reduced motion. | 1 |
| `render.webgl` | WebGL 3D with camera navigation. | 4 |
| `render.math` | Typeset mathematics. | 1 |
| `compute.expr` | Trusted evaluator for a closed expression grammar. No arbitrary code. | 5 |
| `compute.live` | Host function that recomputes a view from learner input, e.g. a tokenizer. | 1 |
| `image.display` | Show an admitted raster with attribution. | 10 |
| `image.search` | Find openly licensed photos and return bytes, creator, licence and source URL. | 1 |
| `image.generate` | Text-to-image through the agent runtime, in a named house style. | 2 |
| `image.evaluate` | Automatic check that a generated or found image is fit to show, and where its named parts are. | 3 |
| `learner.modality` | Host can rank the alternates in a slot by the learner's observed modality preference. | 0 |
<!-- /generated:capabilities -->

Rules:

- A capability is declared by trusted host code. A proposal can never grant one.
- Every kind names a fallback. Following fallbacks from any kind always ends at a kind that needs no optional capability, or at words. The check script enforces this.
- A fallback keeps the same source evidence and equivalent source facts in the text alternative. Only the form changes. Raster credit and annotation locations describe the image actually displayed; omit them if the fallback displays no raster.
- `render.motion` is treated as absent when the learner prefers reduced motion.
- A kind that needs no interaction may export `mount` as an optional enhancement. The host mounts it only if it declared `render.interact`; the static render must be complete by itself.
- A composite binds child fields against the same brief and adds the child's requirements to its own. If any required capability is absent, follow the outer kind's fallback chain. A static alternative can use a child's complete static render without mounting it, but it still needs capabilities for that child’s data and visual form.
- Over A2UI, a client advertises its catalogs. A kind's own requirements determine its catalog; a nested media or spatial view also needs the appropriate advertised catalog (see “A2UI”).

## Images

Images come from three lanes. The lane is always visible to the learner.

| Lane | Kinds | Where the pixels come from | Label shown | May carry facts |
|---|---|---|---|---|
| Source | `source-photo`, `annotated-photo`, `hotspot-photo` | The lesson's own approved material | Creator, licence, source | Yes |
| Sourced | `sourced-photo`, then the annotation kinds | `image.search`, limited to openly licensed collections | Creator, licence, source, "found for this passage" | Yes, after the rights and source checks pass |
| Generated | `generated-illustration`, `annotated-illustration` | `image.generate`, through the agent runtime | "Generated illustration" | No |

Rules for sourced photos:

- The search adapter returns bytes, creator, licence, source URL and a content hash. The catalog admits `PD-USGov-NASA`, `Public-Domain`, `CC0-1.0`, and CC BY / CC BY-SA versions 2.0, 2.5, 3.0 and 4.0. It refuses NC, ND and anything outside this list. New entries require the canonical licence URL; legacy NASA, CC0 and CC BY 4.0 attestations remain compatible. The v2 source lane is unchanged.
- Bytes are fetched by the host, checked and stored. The learner's browser never loads a third-party URL.
- Attribution is rendered by the component and cannot be omitted.
- Search once. When no candidate can be admitted, or the candidate fails its evaluation, use the generated-illustration fallback if its capabilities are available.

Rules for generated images:

- A generated image illustrates. It is never evidence for a claim, and a claim that appears beside it must still resolve to source evidence.
- The prompt asks for no text, numbers or labels inside the image. All labels, pins and callouts are drawn by the renderer from checked data.
- The style comes from a named house style supplied by the host, so generated images match the rest of the page.
- Generation happens at reading time or ahead of time, for every generated kind including annotated ones. No human inspects the image. The image evaluator below decides whether it is shown.
- Without `image.generate` or `image.evaluate`, the kind falls back to a schematic scene. There is no paid fallback.

### Image evaluator

Every generated image, and every photo returned by `image.search`, passes a small automatic evaluator before a learner sees it. The evaluator is the `image.evaluate` capability: deterministic checks in VisualAid plus a vision-model subject check supplied by the host. For annotated acquisitions, a host can also supply `verifyOverlay` to judge the composited raster and the renderer's marks.

| Check | How | Applies to |
|---|---|---|
| Decodes, expected size and aspect, not blank or near-uniform | Deterministic | All |
| Contains no text, numbers or labels | Vision model | Generated |
| Shows the requested subject, with every named part visible | Vision model, against the subject brief | All |
| Matches the named house style | Vision model, against the style description | Generated |
| Suitable for learners | Vision model | All |
| Each part to be annotated is located, with a position | Vision model returns a point or box per named part | Annotated kinds |
| Licence is on the allowlist and attribution is complete | Deterministic | Sourced |

- The evaluator returns pass or fail with a one-line reason per check. The verdict is stored with the image hash.
- Only the generated lane can retry: on failure regenerate once with the failed checks added to the prompt. If the retry fails, use the schematic fallback. A sourced failure never triggers a second search.
- Annotation positions come from the evaluator's located parts, never from the image generator. A part that cannot be located drops that annotation; if fewer than half remain, the image fails.
- The optional overlay judge checks each named mark against the actual composite. It can propose a corrected location once. If any mark moves, a second overlay pass rechecks all retained marks, with no further corrections. Failed marks are dropped and the same half-retained threshold applies. The review composite shows outlines; reader figures reveal them only on label hover or focus. Readers can always see the labels and leaders, which terminate at the nearest region edge.
- The evaluator judges whether an image is fit to show. It does not make the image evidence.

Annotation (`annotated-photo`, `hotspot-photo`, `annotated-illustration`) supports point pins, outlined regions (polygons or boxes in image fractions), callouts with leaders and hotspots. Each annotation binds to an entity, appears in the numbered text key, and is limited to twelve per image. Use one raster and matching numbered pins and key badges at all widths. Reader inspection connects the marker, leader, feature geometry and key; a pointer can select the nearest pin within 40 CSS pixels. Readings use the shared inspection row. Touch selection pins the reading and can bring a clipped feature into view. Pointer hover never scrolls the picture. The text alternative retains source locations.

## Colour and accessibility

The palette is eight hues in a fixed cyclic order. It was chosen by search and is enforced by the check script: every neighbouring pair in the cycle stays distinguishable under red-green colour blindness, and every value meets WCAG 2.2 AA contrast on all three paper surfaces.

<!-- generated:palette -->
| Hue | Mark | Text ink | Tint | Mark on paper-3 | Ink on paper-3 | Ink on tint | Line style | Glyph |
|---|---|---|---|---|---|---|---|---|
| blue | `#1d4ed8` | `#1e3a8a` | `#eef4ff` | 5.92 | 9.14 | 9.38 | solid | square |
| green | `#548c03` | `#345a01` | `#e8f5df` | 3.61 | 7.10 | 7.11 | 9 5 | chevron |
| violet | `#8151db` | `#603ba6` | `#f2ebff` | 4.48 | 6.93 | 6.77 | 2 6 | diamond |
| amber | `#a77f19` | `#664c0b` | `#f8efde` | 3.26 | 7.12 | 7.06 | 12 4 2 4 | frame |
| magenta | `#950e4f` | `#950e4f` | `#ffe7ef` | 7.55 | 7.55 | 7.31 | 5 3 | bar |
| orange | `#cf6f19` | `#7e410b` | `#ffebde` | 3.12 | 7.00 | 6.87 | 14 6 | hexagon |
| teal | `#1f93b8` | `#0e586f` | `#e1f4fc` | 3.13 | 7.01 | 7.01 | 1 5 | circle |
| red | `#b00d10` | `#a40b0e` | `#ffe7e2` | 6.37 | 7.04 | 6.75 | 8 3 2 3 2 3 | triangle |
<!-- /generated:palette -->

Each hue has three steps with fixed jobs:

- **Mark** fills bars, strokes lines and outlines shapes. At least 3:1 against every paper surface and against its own tint.
- **Text ink** is used when text itself is coloured, such as a family tag or a series label. At least 4.5:1.
- **Tint** fills regions and bands behind marks and text.

How colour is assigned:

- **Family identity.** The family marker, not the data, uses the family hue and glyph.
- **One series.** Use the blue accent family (mark, dark ink and tint), regardless of family.
- **Multiple categories or series.** Start at blue and follow the fixed catalog order (or the checked set below for freely positioned marks). Assign hues to entities before ordering the drawing so colour does not change with rank. Use a glyph or dash on the mark, a direct label, or an explicitly keyed spatial order to distinguish the groups without colour. A swatch reproduces the mark; don't invent a glyph just for the key. Use direct labels when they fit; otherwise put the key above the plot. Use two labelled, redundantly marked hues for signed or threshold-split data. Four series is the limit; beyond that, split into small multiples.
- **Marks that can land anywhere** (scatter, point clouds, maps). Use the checked three-hue set (blue, magenta, orange) or four-hue set (blue, green, magenta, teal), each with a different marker shape.
- **Magnitude.** One hue, light to dark. Never a rainbow. The heatmap ramp has five nearly even OKLab lightness steps; the validator checks their order, spacing and printed-value contrast.
- **Right and wrong.** Never signalled by hue. Use an icon and a word. Red is a family colour here, not an error colour.
- **Text.** Body labels, axis text and values use the neutral inks. Colour sits on the mark next to the text.

Accessibility rules that apply to every kind (WCAG 2.2 AA is the minimum):

- Text contrast at least 4.5:1; marks, lines that carry meaning and focus rings at least 3:1. Grid lines are decorative and never carry meaning.
- No meaning by colour alone. Match the non-colour encoding to the mark: use shape or dash where it is visible on the mark, direct names or an ordered key for bars and stacked rectangles, and exact values in the alternative.
- Every visual has a text alternative of equal content: a value table, a relation list, ordered steps or a description.
- Every interaction works by keyboard with a visible focus ring, and targets are at least 24 by 24 CSS pixels. 3D views have keyboard camera controls and a "reset view" control.
- Motion stops under reduced-motion and is never needed to understand the content.
- Layout reflows at 320 CSS pixels wide, and forced-colours mode keeps marks visible through line style and glyph.

Not in v1: a dark theme. The host product is light only. The token structure allows a second set of steps later.

The catalog atlas uses these tokens and includes static text alternatives; browser checks do not substitute for an accessibility review of every specimen.

## A2UI

- One A2UI component per kind, named `Va` plus the kind in Pascal case (`VaGroupedBar`, `VaAnnotatedPhoto`). Specific components are easier to validate and to review than one component with a mode switch.
- Assign `media` if the kind requires `image.display`, otherwise `spatial` if it requires `render.webgl`, otherwise `core`. Enforce all other capabilities at compile time. The host sends only components from catalogs the client advertises.
- Each component takes `revision` (the compiled visual it must match), `spec` (the compiled, source-bound data for that kind) and `alt` (the text alternative). Raster images are referenced by asset id and served by the host.
- Layout around a visual uses the A2UI basic components: `Column`, `Text`, `Button`, `Tabs`, `Slider`.
- The host authors every A2UI message. A2UI written by a model is never processed.

This replaces today's single `VisualAid` component, which carries only a revision and receives its content through a side channel.

## Kind modules

The registry loads `src/catalog/kinds/<family-id>/<kind-id>.mjs` by catalog ID; no import list to maintain. Keep kind tests under `tests/catalog/<family-id>/`. `discover()` distinguishes a missing module (`built: false`) from a present module with pending conformance or capabilities.

### Exports

| Export | Signature and responsibilities |
|---|---|
| `id` | String: the catalog kind ID. |
| `schema` | JSON Schema for the contents of `proposal.fields`, not the envelope. Use `object(properties, required?)`, `list(itemSchema, min, max, unique = true)` and `identifier` from `../../contracts.mjs`. The offline validator accepts closed typed records (`additionalProperties: false`), homogeneous arrays, strings, numbers, integers, booleans and null. It supports `required`, `minItems`/`maxItems`, `uniqueItems`, `pattern`, `minLength`/`maxLength`, `minimum`/`maximum`, scalar `enum`/`const`, and `title`/`description`. No `$ref` or extra keywords. The only union is the disjoint string/object `oneOf` used by the staged-scene relation list (legacy edge IDs and annotation records). |
| `compile(fields, ctx)` | Synchronous and pure. Returns `{ spec, alt, diagnostics }`. `spec` is a plain JSON object, not markup. `alt` is a nonempty array of blocks: `paragraph(text)`, `items(strings, ordered = true)` or `table(headers, rows)` (equal-width rows of strings). Include all readable facts, units and relationships, not a summary. `diagnostics` is normally `[]`; nonfatal entries have `{ code, path, severity: 'warning' \| 'info', message, repair }`. For invalid combinations call `requireAt(test, path, message, { code, repair })` from `contracts.mjs`, pointing to the failing input with a JSON Pointer such as `/fields/datasets/1`. |
| `render(spec, { family, hue, tokens, raster })` | Returns static inner HTML or SVG generated from **compiled** data. The registry wraps it in the family tag, caption and text disclosure. `escape(value)` from `../../drawing.mjs` escapes text and quoted attributes. No writer markup, code, URLs, inline events or A2UI. Use `raster(assetId)` for an admitted local raster, not a URL from the proposal. |
| `fallback(fields, spec, targetId)` | Required when the declared fallback names another kind. Return that kind's `fields` using the **same brief**. Use the target's schema, not new facts or a second proposal. It may return `null` if an input cannot be adapted; examples must compile to their declared fallback. Omit this export when the fallback is `words`, which displays the bound alternative. |
| `mount(root, spec, runtime)` | Required for `render.interact`, optional otherwise. Export a self-contained `function mount` (the standalone atlas can embed it). Attach scoped listeners to the already-rendered root and return a cleanup that restores the complete static view. Use native controls, visible focus, 24×24 CSS pixel targets or larger, and respect reduced motion. |
| `styles` | Optional trusted CSS string, scoped under `[data-va-kind="your-id"]`. `kindStyles()` collects these styles for a host or the atlas. Use only the catalog variables for paint; `currentColor` is useful for forced colours. Do not fetch resources or load fonts. |
| `examples` | Array with at least one `{ level: 'introductory', writerPrompt, brief, proposal }` and one with `level: 'advanced'`. `brief` is a complete v2 brief; put any local v2 asset admissions in optional `example.assets`. Prompts give the source passage, level and learner objective; keep any fixture-only prose out of proposals. Examples feed the atlas and can be reused in notebook assets. |

### Evidence and assets

`ctx.task` exposes `{ id, need, dataset, asset, keep }`. Use `ctx.claim(id, path)` for claim text, `ctx.entity(id, path)` for `{ id, label, description }`, `ctx.relation(id, path)` for the relation plus `{ text, fromEntity, toEntity }`, and `ctx.dataset(id, path)` for a v2 dataset plus `title` and rows with an `object` (resolved entity or `null`). These lookups record bindings and reject unchecked factual evidence. Use checked evidence for values, units, category names and notes; the registry checks the task's `keep` obligations and primary dataset.

The trusted host may also pass `options.evidence` (or `example.evidence` in fixtures). This is not a v2 brief extension or a proposal field. Each collection is optional:

- `textTables: [{ id, claim, headers, rows }]`: `claim` is the title claim; headers and every cell are claim IDs. Rows are rectangular, 1–32 by 1–8. `ctx.textTable(id, path)` resolves `{ id, title, headers, rows }`, with literal code substituted for cells registered in `code`. To fall back to a text table, a source kind binds the same table ID before emitting the adapter fields; do not pass invented cell strings. For an existing alternative assembled from several evidence lookups, both kinds can also bind the same supporting text table from the host.
- `matrices: [{ id, claim, rowLabels, columnLabels, unit, values }]`: title and axis labels are claim IDs; unit and row-major values are host-admitted data covered by the title claim's checked sources. Axes are distinct within each dimension, 1–64 positions per axis and at most 1024 cells; finite values have magnitude at most one million and at most six decimals. `ctx.matrix(id, path)` returns `{ id, title, rowLabels, columnLabels, unit, values }` with labels resolved. Use the same matrix ID in an exact-value fallback and show all cells in the alternative. The ordinary v2 dataset limit of 16 rows is unchanged.
- `code: { [claimId]: literalLine }`: keep the brief's normal, plain-text claim for the line, with its checked source and model-input decision. The host may attach one literal line per claim (up to 600 characters, tabs and indentation allowed). `ctx.code(id, path)` verifies and binds the claim, then returns the literal or the existing claim text. `ctx.codeEntity(entityId, path)` binds an entity and uses `ctx.code` for its label. Always emit code via `escape`, a text node or `textContent` and preserve whitespace (`<code>` with `white-space: pre-wrap`, for instance). Never execute, parse as markup or grant a new evidence binding based on its syntax. Writers send IDs, not code lines.

`ctx.asset(id, path, { kind?, basis?, adapt? })` returns `{ id, kind, basis, provenance }` (no pixels). It finds legacy local admissions or the evaluated lane appropriate to the kind. Local adaptation requires permission and exact `{ sha256, width, height }`. If unavailable the lookup returns `null`, so compile the claim-based alternative even if no image can be selected. An evaluation is not a factual binding; additionally bind claims for the description and parts.

Pass v2 asset inputs and `{ evaluated: handle }` inputs together in `options.assets` (`example.assets` for fixtures). A handle is the original successful `acquireSourcedPhoto` or `acquireGeneratedImage` result; arbitrary metadata, copied handles and failed verdicts are not admissions. The two evaluated lanes may share a logical ID for a source-to-generated fallback; the selected result refers to only one raster per ID. `host.compileImage(proposal, clearedRequest, adapters)` handles search, evaluation, storage and generation asynchronously, then selects with the same compiler as `compile`. No adapter work occurs in synchronous `compile`. `rasterSource(result, id)` resolves only assets bound by the successful result; A2UI serves these out of band.

### Worked example: bar to exact values

`quantity/bar.mjs` declares `schema = object({ dataset: identifier })`. The writer sends only references and choices:

```json
{"version":1,"task":"bar-introductory","kind":"bar","caption":"caption","fields":{"dataset":"minutes"}}
```

`compile` gets `ctx.dataset('minutes', '/fields/dataset')`, checks that its x axis is categorical, and derives bar geometry and a row for each exact value. `render` draws bars from a common zero baseline, retaining the direct names and figures. `fallback({ dataset })` returns `{ datasets: [dataset] }` for `value-table`. No fallback gets to introduce evidence. The registry keeps the original source alternative and bindings even if the new form is simpler, and adds any credit and annotation locations for the selected image form. If a capability is absent, diagnostics name each visited fallback edge and any missing module. An unbuilt **requested** kind cannot be validated, so it returns `unbuilt-kind` rather than inventing a visual or prose.

### Show the relation

On kinds whose discovery entry advertises `relations`, send up to five optional annotation records in `fields.relations`. Their `type` chooses a closed record; discovery’s `relationTypes` lists each type’s required keys, optional keys and accepted operators. `staged-scene` already has a required `relations` array: keep existing string IDs for part-to-part relationships and add annotation objects to that same array. Other kinds without advertised relations keep their existing contracts.

`from`, `to`, `series` and `otherSeries` are **one-based source positions**, not sorted rank or a rendered coordinate. `series` defaults to 1; `otherSeries` defaults to `series`. For functions, choose a curve as the series and a checkpoint's x as the row; VisualAid evaluates the checked formula at that x, rather than calculating slopes from rounded table values. `coordinate-plane` uses point order, `cell-grid` counts active cells per row, and `value-table` takes dataset order (column order for admitted matrices or text tables). `flow`, `ordered-list`, `cycle` and `staged-scene` use stage order. Sequence comparisons require literal numeric item values or labels. `label` is an optional checked claim ID, never author text. It names a mark; it does not prove a new proposition about the endpoints.

| Type | What it shows | Required fields besides `type` |
|---|---|---|
| `difference` | Signed change in the displayed unit (percentage points for percentages) | `from`, `to`, `value` (to − from) |
| `comparison` | Equality or order between two checked amounts | `from`, `to`, `operator` (`equal`, `unequal`, `less`, `greater`) |
| `ratio` | Factor relative to the named nonzero base | `from`, `to`, `value` (to ÷ from) |
| `increment` | Same numerical change between every adjacent pair in a run | `from`, `to` (inclusive), `value` (change per row) |
| `slope` | Secant and its rise/run legs on spatial or XY plots | `from`, `to`, `value` (rise ÷ run) |
| `landmark` | Named point or endpoint-inclusive span | `from`, `label`; optional `to` |
| `reference` | Reference line or band | `claim`, `value`; optional `high`. The claim contains just the numeric literal, or exactly the JSON pair `[low, high]` for a band. |
| `exclude` | Ruled-out rows and the numeric rule used to remove them | `from`, `to` (inclusive), `operator` (`lt`, `lte`, `gt`, `gte`), checked literal `claim`, `value`. All and only the excluded rows must satisfy the test. |
| `group` | Total and optionally its division into equal units | `from`, `to` (inclusive), `value` (sum), optional integer `size` that exactly divides each part, up to 64 total visible units. |
| `cause` | Directed transition and its checked cause/trigger | `from`, `to`, `relation` (existing directed stage-edge ID, including the cycle restart). |
| `derivation` | Two source operands producing the bound headline | `from`, `to`, `operator` (`sum`, `difference`, `product`, `quotient`), `value`. Difference means from − to here; products and quotients need a dimensionless measure. Neither operand is the headline. |
| `paired-scale` | Aligned original and logarithmic views, not an ambiguous dual axis | `otherSeries`, `operator` (`log2`, `ln`, `log10`). Requires matching numeric x rows and a dimensionless transformed series. Use `value-table` when the two datasets have different y units. |

For example, a five-minute gap from the first bar to the second:

```json
{"dataset":"minutes","relations":[{"type":"difference","from":1,"to":2,"value":5}]}
```

The compiler checks numeric assertions against bound operands (allowing floating-point roundoff), units, range membership and causal endpoints, and reports the failing relation field. A `slope` certifies a secant, **not** a tangent, derivative, limit or continuous monotonicity; a reference claim establishes a numeric level, **not** that it is a theoretical asymptote. The renderer attaches relations to plotted coordinates, cells, parts or transitions, not a separate inspection card. A protected label area may explain a bracket when no legal inline position fits. Use the neutral relation token (ink-2), solid round-capped 1.5 CSS px strokes, a paper-backed Inter Tight label and a heavier solid stroke for emphasis. Terminal ticks touch their operands; a ring may instead encircle a crowded operand. A label more than 24 CSS pixels from its mark needs a leader, and plot labels stay above the x-axis title. On pointer inspection, the painted datum and the four-pixel halo around a point take precedence over a relation stroke. Keep labels clear of data, name the operands rather than exposing source ordinals alone, and retain each relation in the equivalent text. The figure’s inspector handles relation and data readings in one row. Fallbacks carry verified readings without trying to replay the original geometry or introducing evidence. These are focal marks, not a way to attach arbitrary prose or to rescue a kind that does not answer the task.

### Host and mount

`createCatalogHost(brief, { capabilities, reducedMotion, assets, evidence })` lives at `@visualaid/core/catalog`. `host.discover()` reports every kind with `built`, `available`, `missing`, `reason`, `schema`, `useWhen`, `notWhen` (with a recommended kind) and `mustShow`. Its `plan` describes how to choose a visibly different view and self-check it against the compiled text alternative; `discover(options)` is the brief-independent variant. The proposal version is 1, the brief version is 2. `host.compile(proposal)` (or `compile(brief, proposal, options)`) yields a frozen host-only result; check `ok` and `diagnostics`. On success it has `requestedKind`, `kind`, `caption`, `spec`, `alt`, `bindings`, `refs`, `media` and `revision`. Invalid host inputs throw. Give writers discovery and cleared evidence, not compiled data, rasters or HTML.

Use `render(result)` on a successful result from this registry. Load the catalog `tokens.css`, `frame.css` and `kindStyles()`. Use `mount(root, result, { computeLive, reducedMotion })` where the live registry is present. For a separate browser, bundle the trusted kind functions and `createMountRuntime` from `@visualaid/core/catalog/runtime`; `mountPolicy(result)` provides the declared and required capability lists. The atlas embeds `browserMountSource(kind)` and the expression compiler modules as trusted code; use `scriptJSON` for inline data. Host-authored A2UI transport is separate from the DOM contract and checks its sealed payload.

Composite kinds use `lib/probe/inner.mjs` to bind a one-level child with `bindView(recipe, ctx, path)`, render with `renderView(child, options)`, and call `runtime.mountKind(child.kind, childRoot, child.spec)` after inserting the child markup. Dispose of the child before replacing it or clearing the parent. `bindView` validates the named schema, rebases bindings to the parent, and records capabilities. For an expression child, preserve `child.replay` in each slider grid panel. The mount dispatcher reuses those exact recipes to recompile against the source values already bound for each setting. `runtime.recompile(replay)` is also available to a trusted mount; it cannot discover new source values, run arbitrary code or compile a new proposal.

Language and Image can opt into direct inspection with `data-va-direct` on the inspection wrapper. Use `inspectPart({ key, name, hue, rows, group? })` for DOM/MathML marks, and add `key` to SVG datum records. `data-va-link="key"` routes another hit surface (a leader, region, or text key entry) to the same record, or to the first visible match of a group. The frame supplies the DOM focus ring on `[data-va-focused]`; use `[data-va-linked]` for secondary visual feedback. The inspector appends the dock inside the inspection wrapper. Keep native controls out of the dock's resting area; do not allocate a second lane or mount inspection on a whole image with no separately addressable features. Keyboard inspection remains one stop per wrapper; native controls such as disclosures and sliders remain separate stops.

For `compute.live`, the host supplies `computeLive(input, context)` as a trusted mount callback. A kind calls `runtime.computeLive(input, context)` only from a learner event; it gets bounded JSON synchronously or a promise of bounded JSON. Render its strings via text nodes, validate the returned data shape, handle failure/stale responses and clean up on unmount. Without the callback the learner gets the complete static render. The learner's input is not source evidence or author data.

Use `drawing.mjs` for `linearScale`, `zeroDomain`, `axis`, `directLabels`, `legend`, `seriesHues`, `marker`, `lineStyle` and `formatValue`. Direct-label placement takes measured or conservative box dimensions in a shared coordinate space and returns `placed` and `omitted`; explain omissions in a visible key. Use at most four directly labelled series; `seriesHues(hue.id, count, { scatter: true })` uses the checked all-pairs sets rather than unrestricted hues. Read `tokens.mjs` for the token names; never define new colours. Inspect at 320 CSS pixels, in forced colours and with the keyboard.

#### Optional inspection for SVG marks

Quantity plots use the shared `lib/inspect.mjs` engine. To adopt it, put `data-va-inspection` on the chart wrapper and use `inspectionPlot({ axis, crosshair, together })` on the SVG. `axis` is `xy` for nearest in two dimensions, `x` or `y` for dominant-axis selection. `crosshair` is an optional `[left, bottom, top?]` in SVG coordinates. `together` adds peer values at the same x when there are at most four series at that x. Label obstacles use `data-va-axis-label`, `.q-axis-title`, or the shared `.va-axis` text.

Stamp each **real SVG geometry element** with `datum(trustedShape, { x, y, series, name, hue, rows, order?, hit? })`. `x,y` is the anchor in the owning SVG’s viewBox (bar end for bars); the element itself supplies the ring geometry. Use a stable numeric `series`, a descriptive `name`, a catalog hue ID, and `rows: [[label, value, unit?], ...]` with the x and y readings first for crosshairs. `order` can override x for a categorical chart; `hit: [left, top, right, bottom]` is an optional explicit bar band or cell. It wins over the proximity search within the datum’s hit area. Otherwise the engine uses a 40 CSS-pixel radius with the current screen transform. Identical points have a deterministic pointer tie-break; arrow traversal retains all records. Responsive layouts can share one wrapper if the records are emitted in the same order in each layout.

Re-export `mount` from the engine; the browser bundle can serialize that function unchanged. It adds one chart focus stop and a status lane, supports hover, tap/click to pin, arrow keys, Home/End and Escape, and removes all enhancement on cleanup. The tooltip tests eight nearby anchors in screen space, and picks the nearest one clear of marks, text, keys, controls and the pointer. Renderer-owned `data-va-inspect-obstacle` identifies additional protected geometry; lines and polylines are tested by segment. The status row carries the complete reading and its series or part swatch. If no candidate is clear and within 120 CSS pixels, it is the only reading. At rest the full-width band inside the frame padding reserves one line. If the complete reading fits onscreen in flow, the band wraps downward below the drawing. Otherwise place the same opaque panel at the visible frame edge farther from the part's full box, switching edges if needed to clear the ring. If the visible frame slice is too short, try the same viewport edge outside the frame's vertical bounds. On near ties keep the current legal edge. In a short slice the panel may narrow to clear the mark horizontally; if neither edge can clear the ring, prefer leaving the mark’s centre visible. The panel never participates in pointer hit testing and does not change the reserved height. A tap or keyboard selection may reveal a clipped mark; hover does not scroll. Records whose content is already visible on the part or in its key use `readoutOnly: true`: highlight both surfaces without repeating them in a tooltip. Rings use the catalog accent blue at 2 CSS pixels with a paper gap; edges keep their direction, colour and dash pattern. Directional arrows move along the visual rows and columns where the renderer declares cells. Crosshairs use unlabelled guides so the printed axes stay readable; exact values are in the reading. The shipped frame stylesheet resolves local Inter Tight and Source Serif 4 variable fonts relative to itself. Standalone examples embed those same faces so `file://` remains usable; see `src/catalog/fonts/OFL.txt`. Keep the projected chart complete without interactive controls, and always include the source-bound text alternative. Use real browser geometry at target widths rather than assuming viewBox units are CSS pixels.

Run `node --test tests/catalog/*.test.mjs` (also run your family's tests) and `node scripts/catalog-check.mjs`. The shared conformance test covers schema validity, deterministic compilation/rendering, nonempty text alternatives, token use and the first declared fallback from the same example. Use `compileFallback(brief, proposal, options)` to force that first edge in tests, even for static kinds. Coordinate dependencies with the target builder if its entrypoint or compatible fields are not present yet; a words result does not count as a passing conformance check for a named target. Generate the standalone page with `node examples/catalog-atlas/build.mjs`, then open `examples/catalog-atlas/index.html` offline.

#### Process and Structure diagrams

These families opt into the same inspector with `data-va-inspect-lane`. An SVG datum can supply a stable `key` and `route: [[x,y], ...]` so the pointer can follow a real stroke, including gaps in a dashed wire. A DOM layout can use `data-va-plot="dom"` and stamp its real cells or blocks instead; its outline uses the actual element box. `data-va-link="key"` associates a visible label or key entry with the same datum without adding another tab stop. Place names on the corresponding edge or message when they fit, on paper-backed labels. When a numbered key is needed, put the same numbers on the diagram. The readout is independent of the active datum. For a reduced browser bundle that mounts `sequence-strip`, `staged-scene`, or `state-machine`, include the trusted `flow` mount entry: these controllers reuse that entry to attach inspection, separate from their stage controls.

`sequence-strip` accepts optional `values`: one checked claim ID per item, in the original order. A `staged-scene` part can specify `firstStage`, a one-based position in `order.sequence` (default 1). Its layout coordinates stay fixed, but its shape, label, key entry and connected routes are absent until the relevant stage; a route appears when both endpoints are visible. A focus set can name only currently visible parts. Introducing a part is a stage change even when focus is unchanged. The initial still and text alternative preserve the sequence of reveals; the canal-lock profile keeps all channels visible from stage one. The canal-lock profile of `staged-scene` binds three named channels (`lower`, `chamber`, `upper`), a `boat`, and two gates (`lowerGate`, `upperGate`). Its checked stage sequence must be approach, filling, then exit; the drawing is a schematic, not a scale model. `split-diagram` discloses when a leader identifies a narrow slice that has been widened for visibility; exact sizes remain in the key and alternative. `comparison-matrix` uses comparable, zero-based in-cell bars for numerical datasets; source prose in a text table is not parsed into invented numbers.

## Scene vocabularies

The model and system schema accepts named primitives (`box`, `cylinder`, `extrusion`, `sphere`, `cone`, `bevelled-block`), built-in parts (`tank`, `pump`, `valve`, `pipe-run`, `wire`, `motor`, `gear`, `shaft`, `piston`, `coil`, `board`, `chip`, `battery`, `lens`, `cell`, `membrane`, `breaker`, `terminal`, `socket`, `leaf-tissue`, `palisade`), and the profiled forms `lathe` (`ring`, `cup`, `spool`, `flange`) and `extrude` (`chamfer`, `bracket`, `hex`, `plate`). Shapes bind to lesson entities. Conduit routes choose `pipe` or `wire` and bind a relation. No mesh, markup or executable state is authored.

Schematic symbol profiles cover convex and concave lenses, mirror, prism, tube, light ray, eye, sensor, tank, pipe, valve, wire, cell, lamp, resistor, building, road, river, tree and contour. Network schematics have a separate terminal-aware vocabulary: cell, resistor, lamp, switch, fuse, breaker, earth and junction.

Exploded view remains a capability-free axial diagram. With `render.interact` it can optionally mount the assembly navigator and separation slider; this enhancement does not require `render.webgl`. The static diagram and notes are complete without it. Host reduced-motion settings suppress movement effects in scene mounts without removing manual controls.

Space and Scene use an opt-in part inspector. Render a stable numbered key when a label cannot fit beside its mark, and attach the same key ID to the SVG mark, badge and key row. Scene symbols can group several SVG shapes into one part, but routes remain separate records. On canvas/WebGL, project anchors from the same camera as the pixels and update them after orbit, isolation and state changes. The controls use Shift + arrows for orbit so the plain arrow keys can inspect parts. Geometrically coincident checkpoints can share one marker and report every matching parameter value. Function and parametric tracers project onto a segment of the rendered curve; numeric readings interpolate within that segment only. Shift + Left/Right steps along the selected curve. No interpolation joins disconnected runs.

The inspector tries a legal overlay position next to the focused part before using the shared readout row. WebGL scene solids highlight the visible projected silhouette, derived from the same depth map used for hit testing. Conduits use the projected path, and point samples use a point ring. Give stroke hits priority over enclosing fills so rays and arrows can be inspected independently. Surface readouts are at sampled coordinates, not a fresh expression evaluation at every pixel.

## Guided explainers

`@visualaid/core/catalog/explainer` composes two to nine source-bound steps under one v2 brief. Call `createExplainerHost(brief, options).discover()` for the closed proposal schema, existing kinds, and trusted stage IDs. A proposal contains `version`, `task`, `steps`, shared `parameters`, and `models` (a map from required model roles to checked claim IDs). Each step supplies an ID, title and prompt claim IDs, a list of prose claim IDs, and `{ claim, target }` links. A linked term must occur literally once in that step’s prose. Each step chooses **one** of `{ kind, caption, fields }` (compiled through `createCatalogHost`) and `{ stage, parameters }` (a trusted built-in stage with known data, controls and addressable parts). Writers never provide formulas, executable hooks, markup, or A2UI. Model claims are bounded JSON literals for trusted, fixed algorithms; normal source checking applies. The composition must satisfy the brief’s keep obligations across its steps.

`renderExplainer(result)` produces the static reading with every figure’s initial text alternative. `createExplainerSurface(result, { advertisedCatalogs })` prepares sealed host-authored A2UI for the guided component; existing kinds travel as separately sealed child slots in their normal catalogs. The guided `alt` contains the complete starting reading and figure alternatives; the live text alternatives are regenerated from the same data as the stages. Load the catalog and guided CSS. The example build uses the exported browser asset with the existing pinned v0.16.0 A2UI client. Stage parameter values persist within an open composition; they are not saved, sent to writers or written into the proposal. Learners may focus, hover or pin a linked term or figure key. When interaction is unavailable, figures remain at their starting values; a words-only policy shows the corresponding text. Reduced motion leaves deterministic manual stepping available.

Open the standalone examples under `examples/catalog-explainers/`, or regenerate them with `node examples/catalog-explainers/build.mjs` using the existing local client and bundler.

## Adapting to the learner

A place in a notebook where a visual can appear is a **slot**. The writer may author up to three alternates for a slot, each a different kind answering the same question from the same evidence, for example a function plot, a value table and a worked solution. The host picks one at reading time using `learner.modality`, and the learner can switch between them. Learner data stays in the host: it is never written into author records and never sent to the writer.

## Notebook assets

"Enough assets" means every kind in this catalog appears at least once in a real notebook, across subjects and levels, with the prompt that produced it. Each asset is one folder:

| File | Content |
|---|---|
| `prompt.md` | The writer-facing prompt: passage, learner level, objective |
| `brief.json` | The host brief: claims, evidence, datasets, assets |
| `proposal.json` | The writer's data-only proposal naming a kind |
| `a2ui.json` | The host-authored A2UI messages |
| `alt.md` | The text alternative |

Open the [eight subject notebooks](examples/notebook-atlas/subject-notebooks/index.html) from disk or serve the entire directory with a static HTTP server. Each notebook contains four introductory and four advanced figures. **Figure files** under each visual opens its prompt, host brief, proposal, wire messages and text alternative. Figures that need additional bound evidence or image records include `host-inputs.json`.

The 64 figures use 50 of the 80 catalog kinds. The [build manifest](examples/notebook-atlas/subject-notebooks/manifest.json) lists which kinds still need a subject example. Build and verify from the repository root with the [existing offline A2UI dependencies](examples/catalog-a2ui/README.md).

```sh
node examples/notebook-atlas/build-subject-notebooks.mjs
node examples/notebook-atlas/verify-subject-notebooks.mjs
# Set PLAYWRIGHT_MODULE to an installed Playwright index.mjs for the browser check.
node examples/notebook-atlas/verify-subject-notebooks.mjs --browser
```


| Notebook | Subject | Families it exercises |
|---|---|---|
| How a language model reads | Computing | Language, Structure, Probe, Quantity |
| Power in the home | Physics | Scene (3D), Process, Probe |
| Slopes and surfaces | Mathematics | Space, Language, Probe |
| Inside a leaf | Biology | Image, Scene, Process |
| A city through a century | History | Image, Process, Quantity |
| Reading a poem closely | Literature | Language, Structure |
| Prices and choices | Economics | Quantity, Space, Structure |
| Reactions and rates | Chemistry | Process, Quantity, Scene |

## Benchmark

The [subject × level corpus](benchmarks/subjects/) has twelve subjects at primary, secondary and university levels. Each cell has a `passage.md`, a complete v2 `brief.json`, and a `task.md`. The brief binds the local lesson as checked source evidence; illustrative values are identified in the passage, not treated as observations. The biology micrograph is a locally admitted, attributed crop; the writer gets its cleared ID and basis, not its pixels. No writer is given image search, image generation or evaluation capabilities.

```sh
node scripts/catalog-bench.mjs --writer claude --judge claude --concurrency 2
node scripts/catalog-bench.mjs --writer pi --only algebra/secondary --only biology/secondary
node --test tests/catalog/bench*.test.mjs
```

`--only` may be repeated. Run the writer commands only when the installed CLIs are logged in and may make service calls. Claude uses the CLI's subscription login and current default model; Pi requests `openai-codex/gpt-6.2-sol:high`. Writer adapters suppress tools and project context. The initial prompt uses the discovery plan, available kind guidance and cleared evidence. Return one to three figures, preferring a single strong answer. Each figure's plan line names the essential relation, then `→`, then its relation types (or `built-in` when the existing marks visibly suffice). Up to two repair turns address compile errors; then one self-check compares the plan line, the actual marks, the bound text alternative and `mustShow`. The optional judge sees the cleared proposal, lesson and alternative, and may only read the individual wide screenshot. See the [benchmark README](benchmarks/subjects/README.md) for the protocol, calibration and quota budget.

For new benchmark runs, two figures can use the same kind when their compiled content differs; changing only the caption does not create a distinct figure. Older checkpoints retain their original distinct-kind rule. A malformed judge reply gets one format-only retry against the same image and rubric.

Open the saved [Claude index](benchmarks/subjects/out/claude/index.html), [Claude Round 4 archive](benchmarks/subjects/out/claude-r4/index.html), [Claude Round 3 archive](benchmarks/subjects/out/claude-r3/index.html), [Claude Round 2 archive](benchmarks/subjects/out/claude-r2/index.html) or [Pi archive](benchmarks/subjects/out/pi/index.html) with `file://`. Each writer's `out` folder includes per-cell raw model text (without the CLI account/session envelope), parsed proposals, timings, diagnostics, offline pages and viewport screenshots. It also includes `scores.json`, `report.md` and a manual `review.md`. Chromium captures at 1200 and 390 CSS px with device scale 2 using local Playwright; `PLAYWRIGHT_MODULE` and `CHROMIUM_EXECUTABLE` can select preinstalled copies. The CLI never installs them. Reusing the same writer output path resumes existing checkpoints and skips completed writer work. Keep one process per writer output directory. A changed prompt fingerprint requires moving the old cell directory aside. Pass `--offline` to work from saved checkpoints without invoking a writer. With `--judge claude --offline`, replay checks the recorded prompt and PNG without replacing either; it is not a judgment of current renders. Regenerate current visual specimens separately. The default replay tests use neither a browser nor a writer.

Compile rate describes source binding, not task fit or visual quality. The report separates quota-blocked cells, compile failures and layout observations; missing proposals do not enter the compile-rate denominator. Layout checks inspect initial visible geometry, not correctness, contrast certification, or all interactive and assistive states. Read the linked screenshot reviews for examples that compiled but were poor answers. The archived Round 2 writer run resumed after a subscription quota reset and reached all 36 cells. If a run receives a quota error, it starts no new model calls; work already in flight may finish. Rerunning after reset resumes unfinished cells without replacing successful outputs.

## Build order

1. **Tokens.** Put the palette into the v2 theme model (eight hues, three steps each) and extend the theme validator to check marks at 3:1 and the cycle under colour-blindness simulation.
2. **Atlas from the library.** Regenerate the notebook atlas by calling the library, so it shows what the library can produce.
3. **Static families.** Quantity, Structure, Process and Language kinds. These need only SVG.
4. **Images.** Region, callout and hotspot annotation; the search adapter; live and authored generation.
5. **Space and Probe.** The expression evaluator, function plots, sliders and playback.
6. **3D.** The `spatial` catalog.
7. **Notebook assets and A2UI catalogs**, then wiring into the host product.

## Decided

- **Catalog id.** The catalog is addressed under the project's GitHub repository, `https://github.com/lpbangun/VisualAid/catalogs/core/v1`.
- **No human inspection of generated images.** The image evaluator replaces it.

## Open decisions

- **3D renderer and expression evaluator.** The current implementations are local closed-geometry and closed-expression renderers; no network dependency is needed.
- **Dark theme.** Out of scope until the host product has one.
