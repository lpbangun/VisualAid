# Three-cell backup benchmark

On December 2, 2026, the benchmark retried the three cells that failed compilation in Round 4b. The Sol backup produced three figures and six screenshots. All three figures compiled, and a fresh Sol High reviewer graded each wide screenshot. The quality gate requires at least one strong figure per cell. None of the three cells passed it.

| Cell | Sol High writer | Blind Sol High review |
|---|---|---|
| [Arithmetic, university](out/sol-backup-three/arithmetic/university/index.html) | Dot strip compiled on the first turn. | **Adequate.** The two negative and two positive errors visibly cancel. The arrows and ×−1 callout are ambiguous. |
| [Computer science, primary](out/sol-backup-three/computer-science/primary/index.html) | Dot strip compiled on the first turn. | **Adequate.** The bracket and 8 < 12 show which cards can be ruled out. Crossing leaders and extra labels make the figure harder to read. |
| [Geometry, university](out/sol-backup-three/geometry/university/index.html) | Plan map compiled after one repair. | **Weak.** Two vertex callouts point to edges. The learner cannot trace the change in orientation reliably. |

The writer and reviewer used GPT-6.2 Sol at high effort through Codex. Each review used a fresh session with the original learner task, source passage, rubric and a neutral PNG attachment. The writer's proposal, alternative text, self-check and model identity were withheld. Only the initial wide view received a model grade. Offline replay matched all three saved verdicts. [Detailed scores and screenshots](out/sol-backup-three/report.md)

## HY4 through OpenCode Go

The installed OpenCode CLI resolved `opencode-go/hy4` with high reasoning and answered a short arithmetic question. The benchmark adapter also returned the requested JSON for a short prompt. Each full initial lesson prompt was about 78–79 kB. All three attempts reached the original three-minute CLI deadline before returning a proposal. An additional arithmetic attempt with an eight-minute allowance ended with an empty model response. These attempts produced no HY4 screenshots or judgments. The provider did not report a quota error. [HY4 attempt report](out/hy4-sol-three/report.md)

The maintained adapter now allows eight minutes per OpenCode or Codex call and uses a fixed OpenCode session title to avoid a separate model-generated title. A rate limit pauses the affected subscription. Calls on the other subscription can still grade completed figures. No Claude or Pi CLI ran for this comparison.

## December 3 follow-up

| Lesson | Original unattended | Reviewed example | Fresh unattended writer |
|---|---|---|---|
| Arithmetic, university | Adequate | Strong | Weak |
| Computer science, primary | Adequate | Strong | Adequate |
| Geometry, university | Weak | Strong | Strong |

The [three revised examples](out/reviewed-three/index.html) use structured evidence from the original passages. Each received a fresh Sol High screenshot review. The arithmetic figure labels the two signed totals beside their error distributions. The card game highlights the three remaining cards, then the target. The geometry figure binds the vertices to their coordinates and draws each polygon in its stated traversal order.

For the [unattended rerun](out/sol-revised-briefs-three/report.md), the Sol High writer received the revised evidence briefs and current catalog. It had no access to the example proposals, screenshots or verdicts. All three new proposals compiled on the first turn. Geometry earned strong. Arithmetic introduced a misleading callout for a positive error. The cards figure reverted to a dot strip with crossing leaders. One of the three cells passed. These are the same three lesson tasks and provide no estimate of performance on unseen subjects.

The reviewed figures replay locally with `node benchmarks/subjects/out/reviewed-three/build.mjs`. To replay the unattended run against its saved pixels and supplied briefs, run from the repository root:

```sh
node scripts/catalog-bench.mjs --writer codex --judge codex --offline \
  --only arithmetic/university --only computer-science/primary --only geometry/university \
  --briefs benchmarks/subjects/out/reviewed-three --out benchmarks/subjects/out/sol-revised-briefs-three
```
