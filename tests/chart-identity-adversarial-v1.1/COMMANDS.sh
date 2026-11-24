#!/usr/bin/env bash
# Exact final receipt commands. Offline; no install/build/product writes. New out paths only.
set -u
S=/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/chart-adversarial-suite-v1.1
PW='/home/logani/projects/Absolute Learning/node_modules/playwright/index.mjs'
CH=/home/logani/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell
cd "$S"
mkdir -p "$S/tmp"
export TMPDIR="$S/tmp"
# Packaging already executed separately:
# git -C /home/logani/projects/visualaid-worktrees/explainer-framework archive 9bc01e5b09bf85db029ccaf75e77e2aca5e6e101 > "$S/parent-9bc01e5.tar"
# Python tarfile.extractall(filter='data') into "$S/parent-source".
# (cd "$S/parent-source" && npm pack --offline --ignore-scripts --cache "$S/npm-cache" --pack-destination "$S" --json > "$S/pack.json")
# Python tarfile.extractall(filter='data') of visualaid-core-1.3.0.tgz into parent-package/.
for source in cases.mjs measure.mjs run.mjs author-observation.mjs font-canvas.mjs; do node --check "$source" || exit 2; done
for group in all control; do
  node "$S/run.mjs" --package "$S/parent-package/package" --playwright "$PW" --chromium "$CH" --out "$S/receipt-baseline/$group" --group "$group" > "$S/receipt-$group.log" 2>&1
  code=$?; printf '%s exit=%s\n' "$group" "$code"
done
node "$S/font-canvas.mjs" --package "$S/parent-package/package" --playwright "$PW" --chromium "$CH" --out "$S/receipt-baseline/font-canvas" > "$S/receipt-font-canvas.log" 2>&1
code=$?; printf 'font-canvas exit=%s\n' "$code"
# v1-parent-all was separately executed against this same tarball before the final replay:
# node "$S/preserved-v1/run.mjs" --package "$S/parent-package/package" --playwright "$PW" --chromium "$CH" --out "$S/v1-parent-all" --group all > "$S/v1-parent-all.log" 2>&1
# Existing frozen v1 baselines remain preserved verbatim under preserved-v1/frozen-baseline/.
