# Subject × level visual quality benchmark

Each of the 36 cells contains a passage, a learner task and a checked v2 brief. The writer proposes two or three data-only catalog figures. The compiler checks evidence and capabilities; Claude then judges the rendered figure, not just the proposal. A cell passes only when every slot compiles, every figure is at least adequate and at least one is strong.

## Run with a Claude subscription

Use Node 18+, a current **locally installed** Claude CLI logged in with `claude auth login`, and existing local Playwright and Chromium. No API key is needed or used. By default Playwright is read from `$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs`; set `PLAYWRIGHT_MODULE` or `CHROMIUM_EXECUTABLE` to point at existing copies. Nothing installs a browser or fetches browser assets. Only the explicit live Claude command contacts the model service.

```sh
# From the repository root. Use one process at a time for this output directory.
node scripts/catalog-bench.mjs --writer claude --judge claude --concurrency 2

# Include calibration against the 98 unchanged Round 2 screenshots:
node scripts/catalog-bench.mjs --writer claude --judge claude --calibrate --concurrency 2

# For a small trial or targeted resume, add --only (repeatable):
node scripts/catalog-bench.mjs --writer claude --judge claude --only physics/primary --concurrency 2

# Replay without Claude calls:
node scripts/catalog-bench.mjs --writer claude --judge claude --calibrate --concurrency 2 --offline
```

Open `out/claude/index.html` using `file://`. `report.md` summarises the run; `scores.json` contains each figure's six rubric scores, verdict, reason and optional alternative kind. Judging is based on the initial state at 1200 CSS pixels. The 390 px captures and browser layout observations are separate checks, not grading of mobile, keyboard, or the other interactive states.

### Checkpoints and quota

- `run.json` stores the writer's raw model text, compiled proposal histories, optional compiler repairs, and one self-check turn per cell. The initial response includes a one-line goal for each proposal outside the catalog envelope. Self-check sees the compiled text alternative and `mustShow`, not the screenshot; a rejected revision does not overwrite an already compiling proposal.
- `capture.json`, `index.html`, and `screenshots/` save the offline render. Both widths are captured at device scale 2. The judge gets the cleared lesson, proposal and alt, and the path of a temporary copy of the wide PNG. `Read` is its only enabled tool, with permission for that file. Only cleared, locally admitted media may be included in judge pixels.
- Per-figure `judge-claude-*.json` files cache raw response and wall time; the key includes the prompt and exact PNG bytes. Invalid or stale outputs are not scored. `--judge claude --offline` recompiles the recorded proposals and replays verdicts against the original PNGs, without overwriting the run. It still requires an exact prompt and PNG match. It does not judge the current renderer. For current offline specimens without modifying the archive, run `node examples/catalog-benchmark/build.mjs`.
- `out/claude-r2/` is the preserved prior run. Calibration reads its original PNGs, proposals and manual weak list; its new cache is kept under `out/claude/calibration-r2/`. Comparing different R3 proposals to the archived list by slot would not measure agreement.
- A CLI call is hard-timed at 180 seconds. A subscription quota error stops new writer **and** judge calls; existing calls may finish. Inspect the pending lists in `report.md`, wait until quota resets, and repeat the command. A changed writer prompt fingerprint requires moving that cell's old output directory aside before a fresh run.

Budget at least 72 writer calls (one initial and one self-check per cell), up to 72 additional compiler repairs, and around 72–108 figure judgments. Calibration adds 98 judgments. On a cold cache at concurrency 2, even 10–30 seconds per call implies roughly 12–60 minutes depending on repairs and calibration; provider delays and subscription limits can stretch this across quota windows. Cached replay makes no subscription calls. The benchmark does not promise a quota allowance or reproduce the service's default model across dates.

### Images

The one step that would require another provider is **new image generation**. This matrix does not perform it: there is no generator or image-search adapter enabled. The biology micrograph is a checked, attributed raster already in the corpus, with local display, adaptation and model-ingestion decisions. Claude can judge it but does not create its pixels. To study generated images separately, a host must supply an image generator and evaluator and admit the resulting raster through the catalog's image contract; never treat those pixels as factual evidence.

### Local checks

```sh
node --test tests/catalog/bench*.test.mjs
BENCH_BROWSER=1 node --test tests/catalog/bench*.test.mjs
node examples/catalog-benchmark/build.mjs
```
