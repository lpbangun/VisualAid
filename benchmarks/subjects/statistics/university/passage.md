# A low base rate

Consider an invented parcel screening exercise, not measured performance. Of 1000 parcels, 20 have an actual defect and 980 do not. A rule flags 18 defective parcels and misses 2, for 90% sensitivity. It correctly leaves 931 good parcels unflagged, for 95% specificity, but flags 49 good parcels. To ask whether a flagged parcel is defective, restrict the denominator to all 67 positive flags. Only 18 of these flags are true, so the conditional probability is 18/67, approximately 26.9%. The false-positive rate is only 5% of good parcels, but good parcels make up almost the entire original pool. Reversing the conditioning would instead use only genuinely defective parcels in the denominator and get 18/20. Those are answers to different questions. This example is about the effect of prevalence, not a universal quality standard for screening.

- 20 of 1000 parcels are defective.
- 18 + 49 = 67 flags
- 18/67 ≈ 26.9% of flags are true.
- True flags: 18 defective parcels are flagged.
- False flags: 49 good parcels are flagged.
- Misses: 2 defective parcels are not flagged.
- Correct clears: 931 good parcels are not flagged.

**Positive flags only** (`flags`)

| Outcome | Count (parcels) |
|---|---|
| True flags | 18 |
| False flags | 49 |

**Screening outcomes** (`all`)

| Outcome | Count (parcels) |
|---|---|
| True flags | 18 |
| False flags | 49 |
| Misses | 2 |
| Correct clears | 931 |
