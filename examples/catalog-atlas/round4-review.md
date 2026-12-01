# Round 4 relation specimens

Open [the checked relation atlas](relations.html) offline. It has two source-bound specimens per supported kind; the full atlas links to it. Keeping this as a separate page also preserves the Round 3 specimen order and browser replay paths.

## What I looked at

I opened the Absolute Learning `views-v2/chosen.html` reference and the frozen notebook's drawing-time bars, ramp and sampled temperatures in local Chromium. The useful constraints were the flat bordered canvas, short paper-backed callouts, direct mark names, and no hovering required to get the intended comparison.

I captured the introductory specimen of all 24 relation-enabled kinds at 1200 and 390 CSS px, DPR 2, with a real pointer on the relation. I compared both sets as contact sheets with the image reader. The capture script probes painted SVG paths or the associated labels and checks that an actual relation is selected before saving. The individual full-resolution PNGs are in [screenshots/relations](screenshots/relations/).

| First-pass defect visible in the captures | Change in the final captures |
|---|---|
| Causal sentences took the entire middle column on phones; “Return”, “Surface water” and “Approach” broke one or two letters at a time. Flow and cycle repeated a transition already shown on the diagram. | Flow and ordered steps highlight the existing transition; a short cycle highlights the existing arc. Staged scenes keep a transition strip with bounded columns on mobile. |
| The bar gap had a value but the two categories were only identifiable on hover. | The rail names its endpoints, aligned with the bracket on the chart's scale. The number line now names both ends too. |
| Grouped units were only mentioned in a footer. | Equal-unit cuts are drawn on the segmented bar when the group verifies a unit size; the relation track also shows the checked grouped amounts. |
| Some readings showed raw floating-point tails or “1 siblings”/“1 points”. | Stable value formatting, specific singulars, and explicitly approximate repeating slope readings; compact labels get a second placement attempt. |
| The stat proof was a baseline comparison repeated as a formula. | The fixture now has two checked constituent rows that actually add to the headline, separate from the headline row. |

The final sheets show the numeric marks and note on the chart without changing data positions. Some lanes still repeat endpoints for clarity and some kinds (including dot-strip, lookup, sequence-strip and staged-scene) use inline relation tracks rather than drawing a second line across the primary marks. The dot-strip captures show the relation track selected, not a retest of every individual dot. The comparison rails do not show a full leader to every bar end; dense/unusually long labels can still need a key. Long cycle labels still have narrow wraps. I did not certify arbitrary writer figures or all stage states as print-ready. The advanced specimens were compiled and rendered in tests, not independently reviewed in screenshots at both widths.

## Reproduce offline

```sh
node examples/catalog-atlas/build.mjs
node examples/catalog-atlas/build.mjs --relations
PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node examples/catalog-atlas/capture-relations.mjs
node examples/catalog-a2ui/build.mjs
node examples/catalog-explainers/build.mjs
PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" node examples/catalog-benchmark/build.mjs
```

See the [benchmark report](../../benchmarks/subjects/out/claude/report.md) for separately judged writer submissions, not these authored conformance specimens.
