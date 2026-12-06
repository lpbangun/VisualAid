Schematic three-dimensional arrangement. Geometry is in diagram units, with the third coordinate vertical.

| Part | Arrangement and role | Geometry |
| --- | --- | --- |
| Backplate | A backplate supports the devices in the simplified board. | board; centre (0, 0, 0.04); size 5.95 × 4.4 × 0.2 |
| Incoming supply | The incoming supply can still be live even when the main switch is off. | terminal; centre (-1.72, 1.66, 0.35); size 0.68 × 0.6 × 0.47 |
| Main switch | The main switch interrupts the supply to both branch breakers. | breaker; centre (0, 0.47, 0.49); size 1.21 × 1.22 × 0.7 |
| Lighting breaker | The lighting breaker can trip without interrupting the socket branch. | breaker; centre (-1.56, -1.29, 0.47); size 0.98 × 1.32 × 0.66 |
| Socket breaker | The socket branch has a separate breaker. | breaker; centre (1.56, -1.29, 0.47); size 0.98 × 1.32 × 0.66 |

- Incoming supply → Main switch: The incoming supply reaches the input side of the main switch. (wire)
- Main switch → Lighting breaker: The main switch supplies the lighting circuit when the lighting breaker is closed. (wire)
- Main switch → Socket breaker: The main switch supplies the socket circuit when the socket breaker is closed. (wire)

| State | What changes | Parts and connections |
| --- | --- | --- |
| Both on | Both branches are energized. The bands trace supply paths, not electron drift. | Active parts: Incoming supply; Main switch; Lighting breaker; Socket breaker. Live: Incoming supply → Main switch; Main switch → Lighting breaker; Main switch → Socket breaker. Inactive: None. Moves or carries flow: Main switch; Lighting breaker; Socket breaker. |
| Lighting tripped | The lighting path opens; sockets still have a live path. | Active parts: Incoming supply; Main switch; Socket breaker. Live: Incoming supply → Main switch; Main switch → Socket breaker. Inactive: Main switch → Lighting breaker. Moves or carries flow: Main switch; Socket breaker. |
| Main off | Neither branch has a live path; the incoming side can still be live. | Active parts: Incoming supply. Live: Incoming supply → Main switch. Inactive: Main switch → Lighting breaker; Main switch → Socket breaker. |
