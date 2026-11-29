# Round 3: Space and Scene visual review

I reviewed the Absolute Learning `chosen.html`, the three frozen notebook chart specimens, the four requested Quantity hover examples, and the Scene and Space audit findings. I compared both atlas levels at 1200 and 390 CSS px, using Chromium at device scale 2. The source screenshots are in [screenshots/round3-spatial](screenshots/round3-spatial/). Each row below covers both `introductory` and `advanced`: the two static files are `<kind>-<level>-1200.png` and `<kind>-<level>-390.png`; the two inspection files have the same names with `-hover` before `.png`. I opened full-size samples and contact sheets of the capture set.

| Figure / screenshot prefix | What changed after the audit and first visual pass |
|---|---|
| `number-line` | Removed duplicate tracks and leaders through tick labels. Printed exact named readings in a compact key. Split interval and endpoint inspection and gave the tests separate hue/dash treatments. |
| `coordinate-plane` | Moved coordinates away from polygon edges, reserved the tick gutter, keyed crowded vertices, and matched the outline and chord to line swatches. |
| `geometry-figure` | Placed length and angle labels outside strokes where space permitted; keyed the tight brace and angle callouts. Vertices, sides and arcs read separately. |
| `function-plot` | Removed the idle tracer and clipping-prone feature labels; enlarged displayed equations. The cursor projects onto the selected rendered series and reports axis names and units. |
| `parametric-curve` | Grouped the equations, numbered the stations, and bound the final checkpoint at 2π to close the figure eight. Added continuous t/X/Y tracing along rendered segments. |
| `vector-diagram` | Offset labels from the arrow shafts, separated shared heads and keyed labels that could not safely fit. Walk 2 has its own green dashed shaft and key, distinct from Direct. |
| `vector-field` | Replaced floating scales with a scale key, added numbered landmarks and reduced the advanced phone sample density. Each displayed arrow, zero and desktop streamline has its own readout. |
| `embedding-plot` | Replaced overstretched hulls with compact enclosures. Point numbers link to names such as Cello without shifting them to a neighbouring cluster. Group enclosures and comparison arrows also inspect. |
| `contour` | Used weight and two blue tonal steps for the hill; magenta dashed negatives, neutral zero and blue positives for the saddle. A keyed scale names levels without breaking strokes. |
| `surface-3d` | Removed upper box edges and floor labels that looked like axis ticks; matched the blue height ramp to the mesh. Added projected surface-sample inspection and avoided labels in occupied surface rows. |
| `scatter-3d` | Removed the obstructive leader lines to full names and redundant drops. Added a short number key and projected nearest-marker inspection; each marker reads x, y, z and group. Reduced the initial projection scale after seeing floor ticks crop at 390. |
| `schematic-scene` | Retargeted the callouts, keyed the parts and added inspection to each route and each ray. The introductory flow begins at the vessel wall. |
| `cross-section` | Gave the measured bands distinct tints and textures. Replaced long callouts with a clean column of short leaders, with thickness in the key. |
| `exploded-view` | Replaced overlapping name boxes with numbered anchors, put the exact names in a key, and held camera framing fixed across the separation control. |
| `plan-map` | Replaced solid label boxes with small keyed circles placed clear of routes and feature boundaries. The survey path, road and creek use distinct strokes. |
| `network-schematic` | Preserved terminal symbols and gap semantics. Made components and complete wires inspectable, and replaced inline notes with an overlay readout. |
| `model-3d` | Removed large overlay boxes over the shaft and leaf cells, enlarged the model in the phone canvas and added projected inspection for parts. |
| `system-3d` | Keyed the breaker board and hydraulic assembly, gave the return block its own hue, marked inactive parts with words, and removed unrelated projected marks and arrows on isolation. |

## Limits of this review

The tests inspect datum anchors on the rendered fixtures, not every possible point on arbitrary authored geometry. Exactly coincident coordinates have one visual location; the curve reports all coincident stations together there. A surface reading is a sampled coordinate, and a model focus ring is centred at a visible projected attach point rather than tracing the entire 3D silhouette. At some orbit angles, the placement solver omits obscured labels and the key is still available. I did not exhaustively review every camera angle, forced-colour rendering, authored layout, or state transition. The static contour key distinguishes levels rather than labelling every disconnected branch in place. Independent editorial and instructional review is still needed.
