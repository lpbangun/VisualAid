# Exact old → new assertion matrix

Pinned comparison: frozen v1 at `9bc01e5b09bf85db029ccaf75e77e2aca5e6e101`, original manifest `0fc88701e7b82bb467c0fedcfe34cf27030b0fd1bbf667f1c97e72be2e9b4bb0`. `run.mjs.diff`, `measure.mjs.diff` and empty `cases.mjs.diff` are the complete changes to original executable files. `case-assertion-matrix.json` records **every original case**, old/new outcome and exact failed-check frequencies on the same packaged parent. New modules are additive.

| Assertion / input | v1 | v1.1 | Why |
|---|---|---|---|
| Empty-name and ordinary-spaces `blankAuthorDiagnostic` | Targeted useful input/compile diagnostic required before browser | **Unchanged predicate and stage for these inputs** | Deterministically invalid input, no font measurement needed |
| U+2800, U+200B, U+2063 `blankAuthorDiagnostic` | Required from Node compile/constructor diagnostic; browser cannot satisfy it | Removed **only this stage-specific demand**; mounted exact-target `mountedAuthorDiagnostic`, no false paint finding, truthful mode/key/association required according to actual font-local paint | Font-blind compilation cannot establish actual zero ink |
| Admitted font-local inputs (`rasterProbe`: above three plus Latin/Cyrillic A and o) | `compileOrUsefulDiagnostic` could stop before browser for a useful diagnostic alternative | Original `compileOrUsefulDiagnostic` retained; additional `fontDependentNamesReachMountedCheck` requires visual admission/mount for these font-dependent probes | A guessed compiler refusal must not bypass the corrected stage |
| Equivalent NFC/NFD, NBSP and embedded-ignorable cases | Original equivalent-variant diagnostic-alternative OR safe stable mapping policy | Original alternative/policy unchanged. If actually mounted and measured paint-identical, a live targeted collision finding is additionally required | Same adopted requirement for actual colliding names, not a new semantic equivalence inference |
| All other cases / noncontradicted assertions | Existing checks | **Unchanged**, with extra author-preview observations | No relaxation or case removal |
| Actual mounted zero ink | Release name/key paint predicates only; no live chart diagnostic API observed | Require exact singleton bar ordinal, useful truthful missing-ink message/author repair, actual safe key, live mode agreement | Preserve meaning repair separately from data-preserving key |
| Actual mounted equal nonempty ink | Release name/key paint predicates only | Require exact bar pair, useful truthful collision message/author repair, actual safe key, live mode agreement | Do not report geometry/normalization as paint evidence |
| No qualified blank/collision | No mounted diagnostic truth check | Reject false blank/collision/unavailable findings; keyed mode may still be conservative | U+2800 under Unifont must not be called blank |
| Rendering/canvas unavailable, throwing or untrustworthy | v1's measurement oracle can throw; no explicit product unavailable case | New fault-injection cases; separate pristine oracle preserves all original identity/value/geometry predicates, product must say verification unavailable and use safe key | Do not treat unavailable observation as measured safety |
| Font changes after mount | Resize/focus/reopen only | Full system-ui → Unifont → system-ui round trip, same public handle, overview + focus, then repeated in archive-reopened writer mount | Catch stale warnings and static code-point guesses |
| Meaningful font-transition witness | None | U+2800 must demonstrate blank→painted→blank on these installed fonts; absence is **compatibility exit 2**, not product defect | Avoid a vacuous font test or universal font assumption |
| Host-only versus model-safe preview | No added source-permission probe in this suite | Public human preview, filtered writer preview, denied/unknown synthetic source-backed canary, public inspect/state, archive-reopened writer checks | A human preview must never be assumed model safe |
| Diagnostic storage | Node diagnostics only | Live `handle.inspect().charts` proposed; original learner-state header retained; no projection/archive/private-store warning insertion | Stored assertions cannot stand in for a browser observation |

## Original measurement predicates: all retained

Each of these predicates has the same formula as v1; the only edit inside `measure.mjs` chooses a clean canvas realm **only in added hostile-canvas cases**. Normal original cases still use the document's canvas. They also run on the three author paths now, not only the released mount.

`fixtureMounted`, `markCount`, `markOrder`, `boundOrder`, `keyVisible`, `rawNamesPreserved`, `keyExactValuesAndUnit`, `keyAssociation`, `bidiIsolation`, `tableExact`, `identityChannel`, `identifiersFit`, `identifierReadable`, `visualIdentity`, `instructionRecognized`, `truthfulInstruction`, `inkMeasurementQualified` (original raster-probe inputs), `valueGeometry`, `focusBinding`, `noPageHorizontalOverflow`.

## Original runner assertions/protocol: retained

`fixtureInputValid`, `compileOrUsefulDiagnostic`, `archiveReopen`, `nativeStageSelection`, `focusRemainsOnControl`, `stageControlLabeled`, `identityStableAcrossFocus`, `publicSaveReadbackReopen`, `identityStableAfterReopen`, `nativeRailTabReachable`, `nativeRailFocusable`, `nativeRailScroll`, `noPageErrors`, `noForbiddenRequests`, and browser-journey compatibility accounting. Exact original strings/values/units/order, entity bindings, author wire, focus stages, native Home/End/Tab/ArrowRight, 320/390/1280 widths, resize-away/return, save/readback/remount, and source/archive semantics are retained. `cases.mjs` is byte-identical; all 28 original cases and 11 multilingual/ordinary controls remain.

## Additive assertions

`mountedAuthorDiagnostic`, `noFalsePaintFinding`, `runtimeObservationNotStored`, `hazardModeTruthful`, `safeKeyWhenUnverified`, `targetedKeyBinding`, `authorTruthfulAssociation`; in font/canvas cases also public admission/reopen, actual attached-name paint qualification/canvas agreement, same public-handle identity, meaningful font-transition/return witnesses. Privacy checks verify the synthetic canary is retained in host-only content and absent from each permitted model-facing surface.

The three equivalent-name cases move from pass to fail on this parent because safe numbering alone no longer substitutes for the adopted **mounted author collision warning**. This is explicit strengthened observation of the original repair goal, not removal of their safe-mapping alternative, mutation of names, or a claim of data loss. Repeated assertion counts include widths/stages/author paths and are not counts of independent defects.
