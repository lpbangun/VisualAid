# Independent suite validity review and calibration record

Research card `t_f7dc48d5`; reviewers are not product-acceptance owners. Both reviews used source plus aggregate boolean/count outputs only. No rendered DOM/AX/screenshot/projection/raster was supplied, no product edits or browser runs by reviewers, no builder handoff was read.

## Independent source/aggregate review 1

Native child `sa-0-53c70b7e`, model reported `gpt-6.1-sol`, reviewed pre-freeze `cases.mjs`, `measure.mjs`, `run.mjs` and calibration aggregates. It corroborated the font-local A/o collisions, U+2800 zero-ink visual/diagnostic failure and U+200B/U+2063 diagnostic-only failures. It flagged implementation-coupled boxes/ID placement, absent generated-ID ink qualification, overly weak keyword instructions/diagnostics, missing empty/space negative cases, programmatic rather than native stage selection, and an unresolved tight-row containment result. It recommended not freezing that draft unchanged.

Changes before freeze:

- Removed badge border/digit-only/ID-left-of-name requirements; IDs may be any distinguishable nonblank tokens mapped consistently to the key. Added ink checks for generated IDs too.
- Instruction gate now checks bounded English reference relations and measured channel, plus numeric-ordinal/order consistency where the instruction claims numbering. Unrecognized relation is explicit compatibility exit 2, not silent proof of incorrect prose. General natural-language validity remains unproven.
- Diagnostics must target affected claim0/entity0 or relevant dataset rows, with code/message/repair. Explicit empty/space-only negative fixtures exercise error handling; genuine multilingual/joiner/numeric inputs must still compile.
- Added native select Home/End and Tab/rail ArrowRight; focus and public save/readback/remount are checked for both overview and nondefault focus.
- Isolated selector-only override data from predicates. No renderer/state monkeypatch or private store write.
- Independently discriminated the long-label containment observation: 320px failures had one horizontal 1–4px inline-fragment overhang, zero vertical overflow, no large overflow, no invisible parts. This was within key padding, not misbinding. Final association checks vertical row and overall key bounds. The literal-two fixture passes unchanged.

A separate first calibration had only 60 save/readback failures across 10 controls: the test compared JSON serialization order while the public helper canonically sorts keys. Value/state equality now uses canonical structural comparison; the ordinary controls pass without changing product or inputs. These are disclosed fixture corrections, not suppressed product failures.

## Independent source/aggregate review 2

Native fresh child `sa-0-abb7ecfa`, model reported `gpt-6.1-sol`, reviewed the corrected source and baseline-all/control aggregates. Verdict: **no fatal fixture false-positive established for the frozen-package run**; 28 cases / 23 pass / 5 fail / exit 1; 11 controls / 11 pass / exit 0; expected failure classification corroborated. All three invisible-name failures had zero diagnostics, so they were not a matcher rejecting an existing warning.

Remaining cautions it identified: font-local canvas ≠ exact SVG pixel rendering; bounded English instructions ≠ independent linguistic adjudication; adapter's SVG/key/table/attribute assumptions limit arbitrary implementation portability; future diagnostic paths may need independent adapter review.

After review 2, only observation-adapter portability/order checks were refined before final runs: bar/zero/select selectors became overrideable, the control no longer depends on one literal label, Tab checks reachability through the finite DOM focusable set instead of requiring immediate next focus, and actual left-to-right mark order/numbering claims are checked. The actual final complete all-group run and repeat have **identical bytes**, with the same five substantive case failures and all 11 controls green. No final product acceptance is implied by either review.

## Parent verification

Parent independently compared all 34 tarball member hashes with the exact frozen candidate, ran source syntax checks, executed final all/control/regression/repeat commands, programmatically reconciled case/observation/assertion totals and safety/preservation counts, and checked result equality. `baseline-summary.json` is the computed compact receipt. Manifest verification is separate, not a reviewer's unsupported upload/write claim.

No reviewer chain or further product fixes were launched. Child-reported costs were 0/included; total parent inference accounting was unavailable. A continuation-tool attempt was unsupported in this managed session, so the second check was a new independent leaf, not an assumed continuation.
