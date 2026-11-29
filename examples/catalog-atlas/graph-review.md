# Graph review

## Second pass

The atlas was rebuilt and all 140 screenshots were recaptured. I opened individual files for the revised examples, including the four mobile regressions (bar label, function readout, heatmap marks, and surface height scale), but did not complete the requested 140-file individual audit.

| Kind | Change or remaining issue in this pass |
| --- | --- |
| Bar | Rounded data end only, square baseline, values on every comparison bar. North ridge now has a white-on-blue label. |
| Grouped bar | Added three districts, rounded ends, values, and a horizontal layout when columns cannot fit legible values. The mobile view is tall. |
| Stacked bar | Added four cities; rounded the end of the stack and labelled totals and parts that fit. Short segments still need the text alternative for their amounts. |
| Part of a whole | No second-pass change. The four-part water balance is still simple. |
| Line | Expanded to 16 observations; added two source-bound events and a recession band, a direct series label, and a tighter layout. The direct label is shortened at narrow widths. |
| Multiple lines | Expanded to 64 observations; added two source-bound events, a pulse window, and direct series labels on mobile. Early marks are still dense on mobile. |
| Area | Inherits the tighter XY layout, round observations, and lighter titles. Example density unchanged. |
| Slope | No kind-specific change. Could use a richer comparison. |
| Scatter | Inherits the tighter XY layout and lighter titles. Example density unchanged. |
| Histogram | Rounded tops, lighter count labels, and tighter axis layout. The advanced example already uses the maximum 16 observations of one v2 dataset. |
| Dot strip | No second-pass change. |
| Box | No second-pass change. |
| Heatmap | Even tick spacing, automatic suppression of small-cell dots, explicit texture field and forced-colour texture, labelled ramp. Desktop retains dots when cells are large enough. |
| Threshold bars | Added four monitoring sites and inherited the rounded and labelled comparison bars. |
| Banded spectrum | Inherits rounded and labelled bars; the densest bands still need a separate note at narrow widths. |
| Headline number | No second-pass change. The format deliberately foregrounds one number and its comparison. |
| Value table | Added six dilution checkpoints per run. |
| Number line | No second-pass change. |
| Coordinate plane | No second-pass change. |
| Geometry figure | No second-pass change. |
| Function plot | Precision-aware trace readout, segmented buttons, MathML, labelled intercept coordinates, and 16 source checkpoints. At narrow widths the formula list substitutes for direct series labels. |
| Parametric curve | Typeset both component functions and shortened parameter values in the detail key. Example density unchanged. |
| Vector diagram | No second-pass change. |
| Vector field | No second-pass change. |
| Embedding plot | No second-pass change. |
| Contour map | Typeset the model equation above the plot. Contour geometry and example density unchanged. |
| 3D surface | MathML, sequential height paint, labelled ramp and floor levels, and isolines on the mesh. Some floor labels can still approach axis ticks on mobile or when orbiting. |
| 3D point cloud | No kind-specific change. |
| Parameter probe | Inherits rounded, value-labelled nested bars. Example density unchanged. |
| Sampler | No second-pass change. |
| View toggle | Expanded to eight departments; the legacy bar design remains. |
| Predict, then reveal | No kind-specific change. Inherits changes to nested charts where used. |
| Playback | Inherits rounded, value-labelled nested bars. Frame content unchanged. |
| Live input | No second-pass change. A longer specimen exceeded the named token-strip fallback and was not retained. |
| Small multiples | Inherits rounded, value-labelled nested bars. Panel datasets unchanged. |

## First pass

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
