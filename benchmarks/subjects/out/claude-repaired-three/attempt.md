# Claude format 5 targeted attempt

The benchmark ran on December 2, 2026 against a fresh copy of the original subject briefs. Only the three cells below were selected. The writer used the subscription's configured Opus alias. The screenshot judge was configured for Opus at medium effort.

| Cell | Writer | Compile and visual quality |
|---|---|---|
| [Arithmetic · university](arithmetic/university/index.html) | HTTP 429 on the first request | No proposal or screenshot |
| Computer science · primary | Unattempted after the quota response | Pending |
| Geometry · university | Unattempted after the quota response | Pending |

The CLI reported zero input and output tokens for the rejected request and supplied no reset time or Retry-After in its retained metadata. There was one writer request and zero judge requests. The benchmark exited 1. No cell completed and there is no compile rate or visual quality decision.

The [runner report](report.md), [scores](scores.json) and [call receipt](calls.jsonl) describe this attempt. The [Round 4b archive](../claude/index.html) is separate. All 250 archived files had identical SHA-256 checksums before and after the attempt.

## Resume after the quota resets

Run from the repository root with the configured Opus writer.

```sh
node scripts/catalog-bench.mjs --writer claude --judge claude \
  --judge-model opus --judge-effort medium --concurrency 1 \
  --only arithmetic/university --only computer-science/primary --only geometry/university \
  --out benchmarks/subjects/out/claude-repaired-three
```

The checkout supplies the briefs. The command writes checkpoints, screenshots and judgments only in the named output directory. The original Round 4b run remains in `benchmarks/subjects/out/claude`. Add `--offline` to replay the named checkpoint without service calls.
