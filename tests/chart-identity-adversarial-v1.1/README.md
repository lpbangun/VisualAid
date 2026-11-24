# Chart-identity adversarial suite v1.1

**Independent test-validity correction, not a product repair.** Coder-owned task `t_c126aa43`; original builder remains gated for Coder's inspection. Read `REPORT.md`, `ASSERTION-MATRIX.md` and `CONTRACT.md` first.

## Frozen identity

- Source parent: `9bc01e5b09bf85db029ccaf75e77e2aca5e6e101`.
- Original v1 manifest: `0fc88701e7b82bb467c0fedcfe34cf27030b0fd1bbf667f1c97e72be2e9b4bb0`.
- `preserved-v1/`: all 13 original allowlist files plus original manifest/SHA256SUMS, byte-for-byte against both Git and external frozen copy; old 4edbe31 baselines included unchanged.
- Active `cases.mjs`: byte-identical v1 inputs, all 28 cases/11 controls.
- New `manifest.json`/`SHA256SUMS`: explicit integration/download allowlist. Verify with `python3 verify-manifest.py` and `sha256sum -c SHA256SUMS` from this directory. Manifest hashes source, docs, source/package identity metadata, original kit, canonical aggregate receipts and historical parent comparison. It deliberately excludes unpacked source/package/cache/browser temporaries and intermediate runs.

## What changes

The three admitted invisible-name fixtures no longer require a font-blind Node compiler to assert browser paint blankness. Empty/ordinary-space invalid-input checks remain at compile. Live mounted author/human preview and inspect must instead truthfully identify the affected original bar ordinals, suggest actionable repair, preserve safe learner mapping and recompute on font/focus/archive transitions. A missing/inconclusive measurement must get a safe key plus honest verification-unavailable finding, not a guessed blank diagnosis. No original cases, values, strings, instruction, mapping, bidi, keyboard, geometry or lifecycle assertions were dropped.

The exact parent has **no public chart diagnostic channel**. `CONTRACT.md` proposes the minimal additive `Handle.inspect().charts` header and trust/privacy contract. Its absence is an expected baseline failure, not a reason to edit projections, stores or tests to fabricate a warning.

## Commands / receipts

`COMMANDS.sh` records executed commands for canonical receipts. Its output directories already exist: **do not overwrite/reuse them**. For a replay, choose new output/log paths. No install, source-tree build or server is required. Use an actual unpacked separately packaged artifact outside the repo, not a repo self-reference.

```sh
S=/absolute/path/to/chart-adversarial-suite-v1.1
P=/absolute/path/to/unpacked/package
PW=/absolute/path/to/already-installed/playwright/index.mjs
CH=/absolute/path/to/already-installed/chromium
# TMPDIR must point to an existing task-authorized directory.
node "$S/run.mjs" --package "$P" --playwright "$PW" --chromium "$CH" --out /new/authorized/all --group all
node "$S/run.mjs" --package "$P" --playwright "$PW" --chromium "$CH" --out /new/authorized/control --group control
node "$S/font-canvas.mjs" --package "$P" --playwright "$PW" --chromium "$CH" --out /new/authorized/font-canvas
```

Also supports unchanged `--group regression` and original selector-only adapters on `run.mjs`. No selectors were overridden here. Supplemental font theme and public inspection semantics are versioned in this kit; do not weaken them with an unreviewed builder adapter.

Exit 0 = selected behavior passes; exit 1 = behavior fails; exit 2 = infrastructure/observation compatibility needs diagnosis. A missing qualified local font-transition witness is exit 2, not an invented product defect. `COMMANDS.sh` prints each command's exit code; its shell exit is not product acceptance.

Canonical exact-parent results (`receipt-baseline/*/result.json`):

| Selection | Cases | Pass | Fail | Failed assertions | Exit |
|---|---:|---:|---:|---:|---:|
| Original cases, v1.1 all | 28 | 20 | 8 | 702 | 1 |
| Original clean controls | 11 | 11 | 0 | 0 | 0 |
| Added font/canvas/privacy | 13 | 2 | 11 | 396 | 1 |
| Unchanged v1 on same parent (`v1-parent-all/`) | 28 | 23 | 5 | 111 | 1 |

All canonical runs: zero fatal/compatibility failures, page errors, forbidden requests or incomplete journeys. Extra failures are expected missing mounted diagnostic behavior, not waived originals. Repeated assertion frequencies are not separate defect counts. All canonical aggregates were byte-identical on complete replay; see `baseline-summary.json`.

## Files / transfer

- `run.mjs`, `cases.mjs`, `measure.mjs`: successor original-case runner/data/oracle.
- `author-observation.mjs`: public mounted author-journey observations; runs original predicates on each author path too.
- `font-canvas.mjs`: 5 same-mount font cases, 6 unavailable/untrustworthy-canvas cases, 2 synthetic permission controls.
- `CONTRACT.md`, `ASSERTION-MATRIX.md`, `case-assertion-matrix.json`, original-source diffs: exact semantics and old/new changes.
- `package-source.json`, `source-verification.json`, `pack.json`: package/archive/member/font/asset identity. Local tarball `visualaid-core-1.3.0.tgz` and extracted package/source are retained research inputs outside the frozen transfer allowlist.
- `receipt-baseline/`, logs, `v1-parent-all/result.json`, preserved original baselines: aggregate-only evidence.
- `REVIEW.md`, `REPORT.md`, `build-evidence.py`: source assessment, review corrections, provenance checks.

Copy **only** manifest-listed files plus manifest/SHA256SUMS, or use `chart-adversarial-suite-v1.1.zip`. Verify hashes after copying. Keep v1 in its original repository location untouched and historical/non-gating once Coder adopts v1.1. This run makes no repository writes/commit and does not unblock or instruct the builder directly. Coder owns header adoption, integration and return to the original writer.

## Boundaries and limits

Offline Playwright/Chromium is the existing suite's explicitly scoped reproduction route, not a substitution for public-site Camofox research. Public mounts and package APIs only; no real source/private learner data, model inference inside tests, network services, installs, credentials, profile/config/skill/product/shared-worktree edits, commits or hosting. Only aggregate values leave browser observation; transient attached-name image buffers are not stored or delivered to a model. Host-only projections/DOM/AX never enter model context. A human author preview is not a safe writer projection.

The final replay pins browser TMPDIR within this evidence root. Earlier preliminary launches used the runtime's managed ephemeral TMPDIR; no durable evidence files were intentionally written there. This is a behavior/access boundary, not an OS sandbox or syscall-level no-write/no-network proof. Cross-platform fonts, near-confusables, semantic equivalence, accessibility conformance, performance on unbounded charts and whole-product acceptance remain outside these receipts.
