# Reading enzyme saturation

A single-substrate enzyme in a classroom model follows the Michaelis–Menten equation: initial rate equals Vmax times substrate concentration divided by Km plus substrate concentration. The illustrative parameters are Vmax = 12 µmol/min and Km = 2 mmol/L. At 2 mmol/L the rate is 6 µmol/min, half of the maximum by definition under this model. Doubling substrate from 1 to 2 mmol/L increases rate from 4 to 6 µmol/min. Doubling from 4 to 8 mmol/L increases rate from 8 to 9.6 µmol/min, a smaller absolute gain even with a larger addition of substrate. At high substrate the rate tends to 12 rather than growing without bound. These are model outputs at fixed total enzyme, not measurements. A change in enzyme concentration is outside this comparison.

- 12*x/(2+x)
- At Km = 2 mmol/L the rate is Vmax/2 = 6 µmol/min.
- The rate tends to 12 µmol/min.

**Initial rate and substrate** (`rates`)

| Substrate (mmol/L) | Initial rate (µmol/min) |
|---|---|
| 0 | 0 |
| 1 | 4 |
| 2 | 6 |
| 4 | 8 |
| 8 | 9.6 |
| 10 | 10 |
| 22 | 11 |
