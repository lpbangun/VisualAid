# Benchmark rendering regression specimens

Run `node examples/catalog-benchmark/build.mjs` to re-render selected **Round 2** proposals with the current library. These are visual regression specimens, not new writer answers or examples of uniformly strong teaching. PNGs are Playwright figure captures at 1200 and 390 CSS px, device scale 2. Both widths were reviewed.

| Specimen | Defect seen before | Result and remaining limits |
|---|---|---|
| Rounding scatter | Blue squares and magenta bars hid one another at repeated/close values. | Short leaders tie separated glyphs to exact positions. A dense cloud can still require its data table. |
| Rounding playback | Zero disappeared in one frame; equal errors got different vertical positions. | Identical numeric axes now align, including zero in both frames. Connecting the discrete cases is still a poor writer choice. |
| Discount bars | “After second 20%” clipped and collided with adjacent rows on the phone. | Category rows now reserve height for word wrapping. The bars still do not show the new discount base explicitly. |
| Insertion stages | A one-row sequence sat in a tall blank canvas. | The artwork bounds determine vertical height; direct labels survive on mobile. The original proposal still does not show the shifting array. |
| Seed stages | A route ran across text and the two lines in the seed label touched. | Labels paint above connectors and remain legible; narrow shapes still need a part key. A route still crosses the seed shape and the key uses part order, not stage order. |
| Fibonacci slope | Multiple exact ties rendered on top of each other and six leader lines converged at one mark. | Identical trajectories render once, with the exact before/after pairs listed visibly below. A grouped comparison better identifies each argument. |
| Triangle schematic | Right-angle doglegs turned hypotenuses into something other than triangles. | Undirected links draw straight. Point labels remain offset and the area derivation is in the notes. |
| Tax functions | Generic intercept labels drew attention away from the curves on mobile. | Mobile omits intercept words for multi-curve plots; marks and the formula key remain. This proposal still does not bracket the buyer/seller wedge. |
| Tax lines | Two traces were labelled “Supply”. | Exact name when it fits; distinctive keyed glyph otherwise. Tax incidence still requires comparing the marked prices. |
| Charging stat | A bare “1” could not be interpreted as one time constant from the card. | The source time-axis basis appears next to the reading. A stat card does not show the asymptote or later intervals. |
| Spinner split | Bare 3 looked like a size in the smallest slice. | Key indices are prefixed with `#` and explained; bigger labels fit on the phone without overlap. The brief's plural unit renders as “1 wedges”. |
| Leaf photo | Reference specimen for an already admitted raster. | Credits and pins render offline and reflow. The author put a point on one guard cell rather than outlining the pair. |
