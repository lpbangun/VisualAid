# Graph review

The screenshots in `screenshots/` cover both levels of all 35 Quantity, Space and function, and Probe kinds. They were captured offline in Chromium at 1200 and 390 CSS px, device scale 2. I reviewed the complete set on contact sheets and inspected selected PNGs individually at full size. The images show the initial mounted state, not an exhaustive record of interactive states.

| Visible defect | Revision |
| --- | --- |
| Grouped bars had floating glyphs above every value; long measure titles clipped on mobile. | Removed glyphs from the bars, kept series order and the legend, and gave the axis heading wrap space. |
| Box and dot strips used numbered keys for ordinary row names. | Put wrapping names beside their rows. Rebalanced the slope chart to fit direct endpoint labels on mobile. |
| The divided bar repeated its legend glyphs and the unit grid huddled at the left at desktop width. | Labelled segments directly where there was room and centered and enlarged the grid. |
| The function tracer looked detached from the curve; feature and series labels competed at the origin and end of the plot. | Used evaluated samples and plot-space clipping, deduplicated coincident feature labels, added collision obstacles, and removed the second series key. |
| The circular contour was visibly faceted. The y-axis title was far from the square plot, and short leaders could read as minus signs. | Used a finer display grid on continuity-checked windows and repositioned the title and leaders. |
| The surface had visible facets and very little spatial context; parameter sliders looked like defaults. | Added vertex lighting, a full axis box, a two-density canvas, and eased camera controls. Restyled probe sliders and raised the live values in the hierarchy. |

Remaining visual work includes sparse advanced examples, dense labels that still fall into visible overflow notes, and older encodings with axis headings above the plot instead of directly on their axes. Contours and surfaces are sampled approximations. The curve sampler has a finite error and subdivision budget; it does not guarantee arbitrary zoom or discovery of every mathematical feature. Photos and scene-specific models are outside this worktree's renderer scope.
