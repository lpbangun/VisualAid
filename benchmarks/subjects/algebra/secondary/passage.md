# Comparing two hire plans

Two fictional bicycle hire plans charge by distance, with no time or other fees. Plan A charges a fixed six dollars plus one dollar per kilometre. Plan B charges two dollars plus two dollars per kilometre. Assume distance can be any nonnegative real number. The fixed charges are the costs at zero kilometres, so Plan B starts below Plan A. Plan B costs one more dollar than Plan A for each additional kilometre, measured as the difference between their rates. Their costs meet at four kilometres, where each costs ten dollars. Before that distance B is cheaper; after it A is cheaper. A plot can tell this story without extrapolating to negative distances, which have no meaning for the problem. Setting the total costs equal gives the same crossing as comparing the prices in the classroom table.

- 6 + x
- 2 + 2*x
- At 4 km both plans cost $10.
- Before 4 km, B costs less.
- After 4 km, A costs less.

**Plan A** (`plan-a`)

| Distance (km) | Cost ($) |
|---|---|
| 0 | 6 |
| 2 | 8 |
| 4 | 10 |
| 6 | 12 |
| 8 | 14 |

**Plan B** (`plan-b`)

| Distance (km) | Cost ($) |
|---|---|
| 0 | 2 |
| 2 | 6 |
| 4 | 10 |
| 6 | 14 |
| 8 | 18 |
