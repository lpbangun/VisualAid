# Frozen independent chart-identity suite v1

Owner: Coder; research author: CodeResearcher; native card `t_f7dc48d5`. This is an acceptance-test deliverable, **not a product repair or final product acceptance**. It runs against a supplied unpacked `@visualaid/core` package via `@visualaid/core/explainer/v2`, its exported browser assets, and public host/mount/save/reopen methods. No dependency install, build, product-tree edits, private store access, or runtime monkeypatch is needed.

## Run: exact frozen baseline

Prerequisites already present for this receipt: Node v26.8.2, Playwright module and Chromium 149.0.7827.55 at the paths below. A different host must supply its own already-installed paths; **do not auto-install**. The package directory is an unpacked actual npm tarball, not a live source tree. Its 34 file members were individually SHA-256 compared to the Coder-verified frozen export of commit `4edbe318a238d19a7647f34054a9009fc73fd5b0`. See `baseline-package.json`.

Exact command executed for the frozen all-group output (exit **1**):

```sh
S=/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/chart-adversarial-suite
node "$S/run.mjs" \
  --package "$S/baseline-input/package" \
  --playwright '/home/logani/projects/Absolute Learning/node_modules/playwright/index.mjs' \
  --chromium /home/logani/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell \
  --out "$S/frozen-baseline/all" --group all
```

For a repeat, replace `--out` with a **new nonexistent directory**; the runner deliberately refuses to overwrite evidence. The executed companion commands used exactly the same options except:

| Group | `--out` suffix under `$S` | Exit |
|---|---|---:|
| `control` | `frozen-baseline/control` | 0 |
| `regression` | `frozen-baseline/regression` | 1 |
| `all` repeated | `frozen-baseline/repeat` | 1 |

`all` and `repeat` result files are byte-identical. The baseline package extraction is research-only input, not part of the suite commit. If it must be recreated, verify the tarball SHA-256 in `baseline-package.json`, make a new isolated directory, and extract `package/` there using ordinary `tar -xzf`. Original tarball: `/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/goldfish-4edbe31/independent/proof/visualaid-core-1.3.0.tgz`.

## Run: another supplied artifact

```sh
node /absolute/path/to/chart-adversarial-suite/run.mjs \
  --package /absolute/path/to/unpacked/package \
  --playwright /absolute/path/to/existing/playwright/index.mjs \
  --chromium /absolute/path/to/existing/chromium \
  --out /absolute/path/to/new-isolated-output --group all
```

All option arguments are explicit pairs. `--chromium` may be omitted only when the existing Playwright browser cache is intentionally selected. The output contains a caller-owned public-import bridge, a symlink to the supplied package, a generic empty mounting page and `result.json`. No host projection/archive/learner-state/DOM/AX/image snapshot is serialized to output. The in-memory CAS store is authored by the test host and used only through the public persistence protocol.

Exit **0**: all selected assertions passed. Exit **1**: behavioral assertions failed. Exit **2**: runner/fixture compatibility or infrastructure issue, including an unrecognized instruction relation. A new markup/API failure must be diagnosed before calling it a product regression. Results are aggregate booleans/counts plus fixture IDs, widths and artifact/environment metadata, never rendered text or pixels. Native select Home/End, Tab reachability and rail ArrowRight are exercised; Tab order is not fixed to an immediate next element.

## Behavioral contract, not a prescribed fix

- Preserve the exact source strings, bar order, y values and units. Name/codepoint normalization is a **comparison probe**, never a mutation of author input.
- A consistent, visible name channel may pass if names are distinguishable and fit; an explicit stable-ID channel may pass instead. IDs need not be boxed, digits or positioned to the left of names. They must be distinguishable, nonblank, stable across focus/save/reopen, and map one-to-one to immediate raw names and values. The test's default adapter observes the current package's markup; it does not require its `data-category-mode` decision.
- Equivalent NFC/NFD, NBSP and ignorable variants may get useful targeted author diagnostics **or** a safe stable mapping. Cross-script pairs may likewise be diagnosed or mapped; **universal script-spoof detection is not required**. The font-local equality/zero-ink tests qualify their font with painted X and distinct A/B controls and corroborate pair dimensions with actual SVG boxes.
- Blank names require a targeted author-facing diagnostic even when the ordinal key is usable. U+2800, U+200B and U+2063 are distinct tests. Empty and ordinary-space names are explicitly invalid-input diagnostic controls. A stable ordinal key preserving an invisible raw string is **not data loss**.
- A visible key, exact-values table, zero-baseline geometry, focused binding, readable nonoverlapping identifiers and instructions referring to the actual channel are checked. Both initial overview and nondefault focus are saved/read back/remounted through the public API. Each visual fixture is measured at 320, 390 and 1280 CSS px, plus resize-away/return at each starting width.
- Valid controls must remain accepted: ordinary varied labels, literal numeric distinctions, accents, Han, Arabic, Hebrew, Cyrillic, Indic and legitimate Persian joiners. Blanket non-Latin/Unicode/numeric rejection fails controls.

## Coverage and implementation adapters

`cases.mjs`: 28 independently authored wire fixtures; `--group control` selects 11 clean valid inputs; `--group regression` selects 17 adversarial/long/dense/diagnostic inputs, including regression cases already repaired on this baseline. Do not interpret every regression input as an expected present failure. `measure.mjs`: browser-local observation and predicates. `run.mjs`: public-package lifecycle and execution.

Default selectors observe v2's SVG bar primitives, key/table, entity/focus attributes and native select. A `--selectors /absolute/path/to/adapter.json` object may override **only existing selector string keys** declared in `measure.mjs`; no replacement predicates/code are loaded. Record/hash an approved adapter next to its results. Attribute semantics (`data-entity`, `data-focused`), public lifecycle and SVG geometry are the v1 observation contract. A materially different representation needs an independently reviewed versioned adapter/suite, not a builder weakening this file. This suite is not a generic arbitrary chart-library test.

Instruction checking is a bounded English relation/channel check, **not universal semantic truth adjudication**. Font-local canvas equality is not a screenshot of the actual SVG, not a UTS#39 detector, and not a platform-independent confusable corpus. Fixed fonts/browser/layout measurements, `document.fonts.ready`, double animation frames, reduced motion and deviceScaleFactor 1 make this receipt reproducible on this host. No full accessibility, contrast/occlusion, screen-reader, cross-OS/font, zoom/user-styles or learner-comprehension claim follows. Native rail scrolling is checked only when content actually overflows. No universal all-category identity guarantee follows from 28 cases.

## Freeze/integration instructions for the separate sole writer

1. Read `REPORT.md`, `baseline-summary.json` and `REVIEW.md`. Verify `python3 verify-manifest.py` and `sha256sum -c SHA256SUMS` from this directory.
2. Copy **only the relative paths enumerated in `manifest.json`, plus `manifest.json` and `SHA256SUMS`**, byte-for-byte into the chosen repository test/evidence directory. They are the frozen kit. Do **not** copy `baseline-input/`, calibration directories, non-frozen `baseline-*` run directories, mounting pages or symlinked packages. The optional downloadable ZIP contains only this allowlist.
3. Commit those exact files alone after the active scene writer is finished, as arranged on `t_27fffd6a`. This research run neither commits nor writes to that worktree. Do not edit product code, rewrite tests or regenerate the baseline as part of this suite-only commit.
4. Re-run against a fresh supplied packaged product artifact with `--group all` and a new output directory, capturing its exit code. Keep frozen baseline receipts unchanged. For the repair, require controls as well as adversarial cases to pass and independently check for fixture-string special-casing. Coder owns any authority/acceptance decision.
5. A genuine test-validity or newly adopted contract conflict requires an independently versioned suite and explicit Coder decision; preserve v1 as historical evidence. Do not waive failures by deleting cases, changing author strings or making the renderer return a successful test result.

## Boundaries

Browser contexts are offline, page routes admit only local file/data requests, service workers are blocked, and Chromium background networking/crash reporting are disabled. Recorded page-error and non-file/data request counts are zero. This is not an OS-level network sandbox audit. There is no model call inside the suite. No screenshots, DOM/AX snapshots or raw raster buffers were sent to a model or stored as evidence. No restricted sources, photos, real learner data, credentials, installations, public hosting or external services were used. Product/config/profile/skill writes and builder handoff access were excluded.
