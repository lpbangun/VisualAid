# Figure review · second pass

Each lesson now has seven steps. All prose and try-it prompts were rewritten and rebound to their briefs. The navigator exposes the full step title on hover and focus; moving between steps animates the incoming figure unless motion is reduced. Range controls show ticks and units. Captures are 2× at 1200 and 390 CSS px, with selected changed states (not all defaults).

| Step | What changed | Still not satisfied with |
|---|---|---|
| Language 1 · What comes next? | Three directly labelled handoffs: split, look back, draw. | A linked roadmap, not a running prediction. |
| Language 2 · Token boundaries | Ordered ID tiles, a space glyph, and live counts for known words, spaces, and other pieces. | The toy splits whole words and symbols; it cannot demonstrate learned subwords. |
| Language 3 · Neighbours | 36 points, an equal-scale map, three hulls and marker shapes, regular-weight collision-avoiding labels, animated links and measured distances. Find a word, drag the ring, or move it with arrow keys. | The clusters are hand-built. The map is dense at phone width; crowded labels can yield to priority labels, with all words still in the table. |
| Language 4 · Attention | Query buttons on the sentence, animated weighted arcs, exact percentages and a layer/head picker. Masked tokens get no arcs. | Long inputs need horizontal scrolling, and the toy heads do not form a trainable transformer. |
| Language 5 · Odds | Live ranked probabilities, a marked cutoff and a kept count; temperature and top-k have ticks and units. | Only six candidates. Very close odds are easier to read from the numbers than the bar lengths. |
| Language 6 · Draw | An appended token and star explain each draw against the probability distribution actually used. The next leader is shown separately. | The full next distribution is in the disclosure, not a second visible chart. The generated text is intentionally crude. |
| Language 7 · Replay | Earlier/later controls replay historical distributions as slices with the original draw pointer. | Very thin slices can’t carry a legible percentage inside the strip; the word key and table retain it. |
| Slopes 1 · Start with a hill | Route boxes distinguish a line, a direction uphill and repeated downhill moves. | This is a roadmap rather than a miniature terrain. |
| Slopes 2 · Tangent | The drag point controls a drawn rise/run triangle; the graph reports rise, run and slope with units. | The parabola is fixed, so this does not teach a change of function. |
| Slopes 3 · Secant | A second dot and shrinking triangle follow the gap; at zero the tangent replaces the secant. | With a tiny nonzero gap, the two points are easier to distinguish in the readout than on the plot. |
| Slopes 4 · Gradient | Shaded mesh, lifted uphill arrow and dashed floor projection; coordinate and orbit controls. | Some angles foreshorten the uphill arrow; the floor projection remains useful. |
| Slopes 5 · Contours | Tinted rings with direct height labels and an uphill arrow that follows the point. | This fixed set of rings does not yet let the learner select an arbitrary height. |
| Slopes 6 · Descent | One step at a time traces the zigzag over the labelled rings, with step number and current height. | Near the minimum the dots crowd together. The coordinate history is in the table. |
| Slopes 7 · Two views | Surface and contour map share the same walk, rate, step and reset; orbit changes only the projection. | The phone view stacks the figures. Several late steps overlap at some camera angles. |
| Reactions 1 · Three views | The roadmap separates meeting, crossing the barrier and measuring what remains. | The overview has only the flow and linked highlight, not a live preview of the other panels. |
| Reactions 2 · Warm the box | Circles, squares and product triangles; velocity trails, success flash, live speed histogram, encounter rate and product tally. | The histogram is intentionally compact. Speeds are relative simulation units. |
| Reactions 3 · Encounters | Counts distinguish all overlaps, eligible A+B encounters and products; one-second advances allow repeatable comparisons. | Crowding and motion still make individual contacts hard to follow; the counter measures them across the run. |
| Reactions 4 · Barrier | The draggable peak and keyboard slider lower the barrier; dashed baseline and live success meter use the same chance as the boxes. | The profile illustrates a toy barrier, not the continuous energy of a real catalyst system. The box is in a separate step. |
| Reactions 5 · What’s left | A time cursor reports the amount remaining; a separately marked half-life follows the curve. | A slow half-life can be off the 40-second chart; the readout flags it. |
| Reactions 6 · Compare | The baseline keeps catalyst at zero. Both readings follow one time cursor with temperature and starting amount fixed across curves. | At zero catalyst the traces coincide by design; there is no separation to see. |
| Reactions 7 · Trial | The same catalyst setting carries back into the box. The trial shows expected chance, observed fraction and products made separately. | Short runs are noisy and the model does not implement molecular bounce or conservation of momentum. |

First-pass defects fixed before the last capture: cluster headings did not line up with their hulls; one important label was missing; the axes used different scales; speed-chart headings clipped on phones; slider labels broke in the middle of words; and tall mobile captures landed with some of the previous step still in frame. The final capture script asserts the selected step and checks the figure and prose fit in the crop.
