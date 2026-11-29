# Capacitor charging

An ideal series RC circuit is connected to a constant 10 V source at time zero with the capacitor initially discharged. The time constant tau is R times C. The capacitor voltage as a function of normalized time x = t/tau is 10 times one minus exp(−x). At x = 1 the voltage is about 6.321 V; at x = 2 it is about 8.647 V and at x = 3 about 9.502 V. The difference between the source and capacitor voltages decreases by the same factor exp(−1) each time one tau passes. As the gap shrinks, the current through the resistor falls, and so does the charging slope. The voltage approaches 10 V from below; it does not reach it at any finite time in this ideal model. The tabulated voltages are rounded model values.

- 10*(1-exp(-x))
- One time constant closes about 63.2% of the remaining gap.
- The charging slope decreases as the gap shrinks.

**Capacitor charging curve** (`charging`)

| Time t/tau (1) | Capacitor voltage (V) |
|---|---|
| 0 | 0 |
| 1 | 6.321 |
| 2 | 8.647 |
| 3 | 9.502 |
| 4 | 9.817 |
| 5 | 9.933 |
