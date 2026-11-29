# Writer prompt: Slopes and surfaces

**Level:** Introductory. No specialist software or external sources.

**Objective:** Move from the slope of a curve to the direction of steepest change on a surface, then trace a descent by hand.

Use the attached brief as the evidence. Propose six guided steps using the discovered composition schema. Begin with the catalog flow. Use the named stages for the live steps and list their shared parameter IDs. Refer to checked claim IDs for prose, question prompts, labels and linked terms. Target only documented figure parts. Use model claim IDs; do not copy data or supply a formula, markup, code, A2UI or a learner record.

## Source passage

**One question at three scales.** How steep is the curve here? How steep is the surface here, and in which direction? Both questions have to do with local change, but the surface needs two coordinates. These figures share the same starting point. Its x coordinate comes from the curve slice; the later views add y and show the whole bowl.

Learner action: Trace the route first. What extra information would you need to give someone directions down a bowl?

**Read a local slope.** On the slice f(x) = ½x², the tangent line just touches the curve and has slope x at that location. To the left of zero it falls as x increases; to the right it rises. The dot follows the curve, not the line. Its coordinates and the line are calculated from the same x.

Learner action: Drag the point through zero, or use the Point x slider. Where does the tangent become horizontal?

**Bring two points together.** A secant line connects two distinct points. On this quadratic its rise divided by run simplifies to x + Δx/2, even for very small gaps. At Δx = 0 the figure draws the tangent, not a division by zero. Keep the first point still to isolate the effect of shrinking the gap.

Learner action: Take Δx from 0.7 to 0. Use the arrow keys to close the gap in small increments.

**Give slope a direction.** The surface z = ½x² + y² curves more sharply in y than in x. At each point, the uphill gradient is (x, 2y). It tells you both the direction of fastest increase on the floor and the rate of change per unit distance in that direction. The solid arrow lifts that direction into the tangent plane; the dashed one shows it on the floor. Orbit the camera to separate shape from viewpoint.

Learner action: Move x or y to zero. Orbit left, orbit right, and reset the view.

**Read the same bowl from above.** Equal-height contours are slices of the surface at fixed z. The red arrow points uphill across them, perpendicular to the local contour, not along the ring. The closer adjacent heights are in space for the same height gap, the steeper the surface. Here the rings are labelled at 0.25, 1, 2 and 4.

Learner action: Move near the center, then near an outer ring. Compare the displayed height and arrow direction.

**Take a downhill step.** Gradient descent subtracts the gradient multiplied by the learning rate η. The traced path connects the exact iterates of that update, not a smoothed streamline. On this bowl, a large step can cross the valley even while lowering the height. A smaller step can stay on the same side as it closes in.

Learner action: Take several steps with η = 0.25. Reset the path and repeat with η near its maximum. Which path zigzags?
