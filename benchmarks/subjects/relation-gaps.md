# Round 3: where the relation went missing

Source: the [Round 3 report](out/claude-r3/report.md) and each `reason` in [scores.json](out/claude-r3/scores.json). Counts assign each of the 68 weak or adequate judgments one *primary* gap (not every complaint). The four strong figures and the uncompiled physics slot are excluded. The final column names the figure routes that can address the gap, not the kind a writer necessarily chose.

| Primary gap | Count | Example cells | Kinds that need it / should be chosen |
|---|---:|---|---|
| Gap, signed change or exact comparison bracket | 8 | Secondary discounts; primary ride/snack trade-off; secondary interest; university tax wedge | bars, scatter, number-line, multi-line, value-table |
| Reference / base / landmark / middle interval | 7 | Secondary plan crossing, university Km and Vmax, RC charging and secondary quartiles | line, multi-line, function-plot, dot-strip; use box when quartiles are the answer |
| Repeated increments or an explicit aggregate | 4 | Primary tile pattern (+3 and fixed entrance), university rounding (net error) | sequence-strip, line, value-table, dot-strip; stat only with a real derivation |
| Comparison-based elimination and stop condition | 4 | Primary binary search and secondary insertion sort | sequence-strip, ordered rows with comparison, flow with cause; not a continuous trend or a stat |
| Equal units, grouping and part-to-whole denominator | 10 | Primary eighths and spinner, water molecule reaction groups, Tennessee threshold, flagged parcel denominator | part-whole, split-diagram, stacked-bar, cell-grid, flow |
| Secant, rise/run and side-specific slopes | 5 | University absolute-value cusp, secondary contour spacing and cart acceleration | function-plot, coordinate-plane, line/multi-line; show left/right secants, not a false tangent at a corner |
| Paired views or shared/no-shared correspondences | 4 | University memoization, chemistry linear vs log scale | tree vs shared graph; aligned linear/log panels instead of a dual axis |
| Directed change, causal trigger, decision or state outcome | 10 | Primary salt recovery, merging streams, council vote; secondary ratification; primary switch/lamp | staged-scene, flow, cycle, pipeline, plan-map, network-schematic |
| Spatial encoding absent (a label is not a shape) | 11 | Seedling direction, micrograph guard-cell pair, seismic paths; all six geometry figures | staged-scene or image regions; cross-section with ray paths; cell-grid, geometry-figure, coordinate-plane |
| Attachment links or contrasting spans in the actual passage | 5 | Chaser/action, two binocular attachments, narrator/Mara layers | token-strip, annotated-text, paired linked syntax views |
| **Total** | **68** | | |

## Assignment ledger

Cells are abbreviated `P` (primary), `S` (secondary), `U` (university); `/1`, `/2`, `/3` are figure slots. Each reason also mentions possible secondary issues: for example, a correct tax-wedge comparison still needs market-clearing positions, and a label can be both semantically right and physically obscured.

- **Gap:** arithmetic S/1 S/2; economics P/1 P/2 P/3 S/1 S/2 U/1.
- **Reference:** algebra S/1; biology U/1 U/2; economics U/2; physics U/1 U/2; statistics S/2.
- **Increment/aggregate:** algebra P/1 P/2; arithmetic U/1 U/2.
- **Elimination:** computer science P/1 P/2 S/1 S/2.
- **Grouping:** arithmetic P/1 P/2; chemistry S/1 S/2; history/civics U/1 U/2; statistics P/1 P/2 U/1 U/2.
- **Slope:** algebra U/1 U/2; earth science S/1 S/2; physics S/1.
- **Paired:** chemistry U/1 U/2; computer science U/1 U/2.
- **Cause/state:** chemistry P/1 P/2; earth science P/2; history/civics P/1 P/2 S/2; physics P/1 P/2. Also language/literature P/2 (wrong prediction view omits the action) and biology P/2 (order present but part changes only named in prose).
- **Spatial:** biology P/1 S/1 S/2; earth science U/1 U/2; geometry P/1 P/2 S/1 S/2 U/1 U/2.
- **Attachment:** language/literature P/1 S/1 S/2 U/1 U/2.

Several failures require **choosing a different figure**, not annotating the old one. A result tile cannot show the physical reason two tiled rectangles have different perimeter; a relation list cannot establish the orientation of a parallelogram. A checked annotation also cannot prove a new mathematical theorem or recover evidence the host did not admit.
