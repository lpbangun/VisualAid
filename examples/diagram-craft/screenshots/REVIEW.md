# Diagram screenshot review

These are offline Chromium captures at device scale factor 2: introductory and advanced specimens at 1200 and 390 CSS pixels. The final captures were inspected on per-kind contact sheets, with individual PNGs opened at full size for closer checks. The capture script is `tests/catalog/process/review-diagrams.mjs`; pass kind IDs to select the figures to re-shoot.

| Visible defect | Revision reviewed |
| --- | --- |
| Layered diagrams: lengthy route text disappeared or clipped, the full relation cards duplicated the desktop sheet, and the attention example clipped two node descriptions. | Short checked edge labels, collision-aware caption placement, height budget for wrapped node text, and a reflowed narrow reading layout. Where a caption still cannot fit, the visual names both endpoints below the sheet. |
| State selector: prose-sized options were cut off. | The trigger and destination appear in the control, with the full trigger in the current-state note. |
| Timeline: numbered keys obscured the relationship between close events and the rail; the phone headings crowded each other. | Exact-position ticks, noncrossing leaders, directly labelled event buttons and separated headings. |
| Staged scene: a station name collapsed to a number, the canal connectors were diagonal, and the current step was only visible in the selector. | Wider supply node, orthogonal canal connectors, previous/next controls and explicit step position. |
| Sequence strip: cells lacked position labels and changing the window required opening the selector. | Monospace cells with numbered positions and previous/next controls. |
| Exploded assembly: keyed labels were separate from the drawing, and the first direct-label draft cropped the barrel. | Parts and their labels share rows, with a leader and enough vertical room for the cup profile. |
| Worked steps: slash notation flattened fractions; equation keys showed literal script notation. | Display-only MathML for supported step expressions and keys; the exact source spelling remains in the alternative. |

The 3D captures confirm an active 2× WebGL canvas and larger controls, not a new 3D renderer. Numbered leaders still have ambiguous anchors from some angles (notably the plinth in the introductory column), and many solids still use schematic geometry. These figures are not finished to the requested 3D standard. The mobile graph cards preserve the route text but are not equivalent to seeing the complete topology at a glance. This review covers the captured fixtures, not arbitrary source text or graph density.
