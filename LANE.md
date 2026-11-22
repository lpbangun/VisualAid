# Passing-lane composition, v1

## Typed host handoff

Pass a JSON object to `node src/lane-cli.mjs compose INTENT.json OUT_DIR` or call `composeLane(input)` from `src/lane-compose.mjs`. The CLI copies the exact input bytes, writes an artifact and route receipt, and feeds the checked artifact into the same offline renderer as `review`. It rejects malformed/unsupported input with exit 2 (no files written); operational errors exit 1. Always use a dedicated output directory. No network or authored code runs.

| Field | v1 contract |
| --- | --- |
| `version` | `1` |
| `objective` | `predict-passing-lane`, `state-passing-lane-rule`, or `inspect-match-footage` |
| `evidence` | `{ "kind": "unknown" }` or `{ "kind": "demonstrated", "skill": "marker-overlap-v1", "exampleId": "prior-drill-08" }`. The latter is a host assertion on a different example, not verified competence or mastery. Unknown does not place a learner at any level. |
| `facts` | `{ "rule": "marker-overlap-v1" }`, with `scenario` additionally required only for prediction. `scenario` contains `id`, plus `passer`, `receiver`, `defender` as integer `[x,y]` pairs on a 240×140 grid (16-unit insets, distinct passer/receiver centres). IDs are 1–60 lowercase ASCII letters, digits or hyphens, starting with a letter or digit. |
| `constraints` | `{ "offline": true, "allowDiagram": true, "reveal": "after-prediction-or-skip" }`; diagram permission can be `false`. |

The deterministic surrogate selects the route and block order. It does not supply text, compute the assessment verdict or change host facts. Core code binds host facts and a trusted worked example at distinct positions to allowlisted `support` and `prediction` blocks. Before rendering it checks the exact shapes, evidence/constraint policy, field values and receipt; other fields and block kinds are not accepted. `state-passing-lane-rule` uses a single words-only `rule` block. Footage needs real evidence, so the result is a `no-fit` block with no visual or attempt, not a simulation of footage. Prediction with diagrams forbidden is also no fit for this catalog. Fixture variants in [`examples/lane`](examples/lane) exercise composition and constraints, not language understanding.

## Mechanics and learner state

The toy rule is overlap of a radius-8 defender marker with the **finite segment** joining the passer and receiver centres (touching counts). The trusted SVG and the accessible table use identical coordinates. Only the worked example's result is precomputed. The assessed verdict isn't serialized; the trusted browser script evaluates the displayed marker positions after an explicit reveal or skip. Draft, submitted prediction and explanation-only skip are distinct local states, not grades. A trimmed, nonempty reason is required for prediction, but its raw text is retained without evaluation. Opening optional support records that it was opened, not read or understood.

Browser state stores the host evidence basis, originating route, support opened, learner action, choice, reason and layout preference. The key hashes rule version, scenario ID and each player position in a fixed order. Editing assessed facts or introducing a different rule version cannot replay an old answer. Unsupported rules are rejected in v1. Layout order and evidence are not part of the attempt key. This is a browser-profile demo, not a multi-learner record or an answer-security boundary (anyone can apply the disclosed rule to the facts).

## Same artifact, different layout wiring

The offline review uses trusted native HTML/SVG/CSS. The generated `*.a2ui.json` files for the visual cases are **A2UI v0.8 message-shaped mapping specimens**, not A2UI integration. Each contains `surfaceUpdate` for the ordered `Column` and child IDs, `dataModelUpdate` for bound spatial facts/rule/attempt key/support offer, and `beginRendering` referencing the root and a logical local custom catalog ID. The comparator in `src/lane-a2ui.mjs` checks the local subset: message lifecycle and shared surface/root, child order and references, typed model entries, binding paths and exact round-trip facts, rule, attempt identity and optional-offer flag. Tests deliberately break order and attempt binding. This does not certify official schema conformance or runtime behavior.

| Concern | Trusted offline review | A2UI seam for the same composition |
| --- | --- | --- |
| Intent, evidence, validation | `composeLane`, `checkLaneArtifact`, route receipt | Reuse upstream unchanged; messages are downstream of the checked artifact. |
| Block order and layout | `artifact.blocks` → trusted review grid (`src/lane-view.mjs`, `browser/lane.css`) | `Column.children.explicitList` preserves order; a real A2UI client would own its layout/binding execution. This payload does not implement the review grid or panel swap in a framework. |
| Facts and interaction | Trusted SVG/table, rule evaluator, controls and session state | `LanePrediction` and `LaneSupport` are **proposed** custom catalog components. A client must implement the equivalent display, keyboard/forms, reveal gating, reason capture and storage; reuse `lane-rule.js`, the same positions/rule, support flag, and `attemptKey`. The framework doesn't decide correctness or learner level. |

**Real A2UI render: not run.** No already-approved local A2UI renderer was identified; none was installed or retrieved. The browser check renders only the VisualAid artifact. Live authoring, host compatibility, framework comparisons in use, learner gains and full accessibility review remain untested.
