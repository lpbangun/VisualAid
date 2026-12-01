## Round 4 manual review

The baseline [Round 3 outputs](../claude-r3/) are unchanged. The full 36-cell run used the Claude subscription writer and judge, concurrency 2 and a 180-second timeout on each call. The run completed all writers with no quota errors. It exited 1: one chemistry/university slot failed compilation (duplicate kind after repair) and two judge replies used invalid suggested kind IDs. No threshold or grade was relaxed to accept them.

| | Round 3 | Round 4 first run | Round 4 targeted refresh |
|---|---:|---:|---:|
| Compiled slots | 72/73 (98.6%) | 38/39 (97.4%) | 38/39 (97.4%) |
| Strong / adequate / weak | 4 / 35 / 33 | 3 / 27 / 6 | 5 / 26 / 6 |
| Ungraded compiled figures | 0 | 2 | 1 |
| Passing cells | 2/36 | 2/36 | 4/36 |
| Layout flags (initial screenshots) | 10/144 | 5/76 | 5/76 |

The writers chose one figure in 33 of 36 cells. Among graded figures, weak fell from 33/72 (45.8%) to 6/37 (16.2%). That comparison is descriptive: the number of slots, writer protocol and selected kinds changed. Fewer weak figures did not automatically translate to strong answers. The passing cells are algebra/secondary, chemistry/primary, history-civics/primary and history-civics/secondary. Statistics/secondary still has an invalid judge reply on its dot strip (`box-plot` is not a catalog ID); its strong box figure alone does not pass the cell. All 36 writers ran; no cells were blocked by quota.

### Targeted refresh

The first-pass weak cases clustered mainly around missing spatial representations: four of six did not depict the spatial relation that the question requires. Three were geometry cells with kind/evidence-fit problems, not failures of a drawn numeric annotation. I left the source corpus and scoring gate unchanged. Among the usable but only adequate figures, the most common *renderer-side* problem was detached/overlong numeric labels and repeated transition strips. I moved flow and cycle causes onto existing marks, made value labels compact and added equal-unit cuts and named difference rails. I rendered and judged affected saved proposals once more, also including the two missing verdicts. This did not ask the writer to generate different proposals. Unselected verdicts replay against their original PNG and capture alternative, so the aggregate is not a fresh visual judgment of every kind on the final code.

```sh
node scripts/catalog-bench.mjs --writer claude --judge claude --concurrency 2
node scripts/catalog-bench.mjs --writer claude --judge claude --concurrency 2 \
  --only algebra/university --only arithmetic/primary --only arithmetic/secondary \
  --only biology/university --only chemistry/primary --only computer-science/secondary \
  --only earth-science/secondary --only economics/secondary --only economics/university \
  --only history-civics/primary --only physics/primary --only physics/secondary \
  --only physics/university --only statistics/secondary
```

Both commands used local `PLAYWRIGHT_MODULE` and `TMPDIR=/dev/shm` (or a subdirectory). The first was wrapped in `timeout --kill-after=10s 1800s` and the refresh in `timeout --kill-after=10s 900s`. The refresh also exited 1, for the remaining duplicate-kind slot and an invalid suggested kind. Chemistry/primary and history-civics/primary improved from adequate to strong. The refresh resolved physics/primary as adequate. No automatic filtering, reclassification or exclusion of weak figures was used.

### Remaining weak judgments (one primary gap per figure)

| Gap | Count | Cells | Work still needed |
|---|---:|---|---|
| Actual shape, direction, boundary or stage-state not visible | 4 | biology/primary; geometry/primary, secondary, university | A seedling picture that only shows emerged parts; tiled boundaries; checked triangle/polygon construction and mapped vertex order. A statistical comparison card or node-link graph cannot supply these. The geometry/secondary writer tried `coordinate-plane` but lacked the required numeric or paired datasets. |
| Contrasting mechanisms are only said in labels | 1 | earth-science/university | Depict shear versus compression and crossing versus blocking on actual paths, not identical dashed edges into one box. |
| Missing paired denominator / base-rate mechanism | 1 | statistics/university | Link the two source populations to the flag counts, not a share bar of the flagged subset alone. |

The outstanding dot-strip reply was not counted as weak in this table because its judge output did not pass the format contract. Both replies nevertheless pointed to the same missing quartile/IQR spans. Screenshots are evidence for the judged initial wide layouts; they do not verify inferred cause, learning gains, mobile use, or all states.
