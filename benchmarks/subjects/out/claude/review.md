# Round 4b matrix review

Round 4 is preserved at [claude-r4](../claude-r4/report.md). This was a fresh writer and judge run on all 36 cells with concurrency 2, the existing 180-second call timeout and a 30-minute outer timeout. The run judged the renderer loaded at launch, before the final atlas placement refinements. The saved verdicts describe the saved screenshots, not a re-judgment of the final atlas. See [strong gaps](../../strong-gaps.md) for the diagnostic review of Round 4.

| | Round 4 | Round 4b |
|---|---:|---:|
| Completed writer cells | 36/36 | 36/36 |
| Compiled slots | 38/39 | 34/37 |
| Strong / adequate / weak | 5 / 26 / 6 | 4 / 22 / 8 |
| Ungraded compiled figures | 1 | 0 |
| Passing cells | 4/36 | 4/36 |
| Decided cells | 35/36 | 33/36 |

The run exited 1 for three compile failures; no quota was hit. The duplicate-kind failure in chemistry/university and invalid judge response in statistics/secondary did not recur. Chemistry/university used a paired-scale value table, while the statistics/secondary box figure was graded strong. The pass gate and rubric were unchanged. The new run did **not** increase the pass rate or achieve a university pass.

| Subject | R4 passes / 3 | R4b passes / 3 |
|---|---:|---:|
| algebra | 1 | 1 |
| arithmetic | 0 | 0 |
| biology | 0 | 0 |
| chemistry | 1 | 0 |
| computer science | 0 | 0 |
| earth science | 0 | 0 |
| economics | 0 | 0 |
| geometry | 0 | 0 |
| history and civics | 2 | 1 |
| language and literature | 0 | 0 |
| physics | 0 | 1 |
| statistics | 0 | 1 |

| Level | R4 passes / 12 | R4b passes / 12 |
|---|---:|---:|
| Primary | 2 | 0 |
| Secondary | 2 | 4 |
| University | 0 | 0 |

Relation counts, Round 4 → Round 4b: cause 10→9; comparison 13→6; difference 17→17; exclude 1→0; group 3→3; increment 2→4; landmark 22→16; paired-scale 0→1; ratio 5→7; slope 8→13. No reference or derivation was used in either final compiled set.

Remaining reasons are in [figure notes](report.md#figure-notes). In particular, choosing a spatial family did not make the right detail visible: the plan omitted the tile lattice, the triangle diagram omitted the area construction, the seedling showed not-yet-emerged parts, the insertion-sort frame did not show the moving gap, and the seismic diagram did not distinguish propagation. An economics plot named the tax wedge without clearly drawing both prices and a literature graph omitted the actual cue words. Failures in arithmetic/university (signed rows submitted as nonnegative grouping), computer-science/primary (numeric dataset sent to a categorical number-line schema), and geometry/university (route kind did not match the checked edge) are distinct from the earlier duplicate-kind failure. Remaining kind/evidence mismatches need more than style changes.
