# Signed rounding error

An illustrative ledger contains the amounts 2.45, 2.55, 3.45, and 3.55 dollars, written exactly as decimals. Round each to the nearest tenth. Under ties-to-even, when both tenths are equally near, choose the tenth whose final digit is even. Under ties-up, choose the higher tenth at every tie. Define signed error as rounded amount minus exact amount, not its absolute size. Under ties-to-even, the two amounts ending in 45 go down and the two ending in 55 go up. The signed errors cancel and their sum is zero. Under ties-up every error is positive, and the sum is 0.20 dollars. Both methods have the same absolute error on every entry, 0.05 dollars. Zero total on this constructed set is not a promise that ties-to-even cancels bias on every dataset.

- Ties-to-even signed total: $0.00.
- Ties-up signed total: $0.20.

**Ties-to-even** (`even`)

| Exact amount ($) | Signed error ($) |
|---|---|
| 2.45 | -0.05 |
| 2.55 | 0.05 |
| 3.45 | -0.05 |
| 3.55 | 0.05 |

**Ties-up** (`higher`)

| Exact amount ($) | Signed error ($) |
|---|---|
| 2.45 | 0.05 |
| 2.55 | 0.05 |
| 3.45 | 0.05 |
| 3.55 | 0.05 |
