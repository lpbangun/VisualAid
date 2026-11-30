# One insertion into a sorted prefix

Take the illustrative list 2, 5, 7, 3. The first three entries form a sorted prefix. Save the final value 3 before moving any entries; this leaves a gap at the last position. Compare backwards from the end of the prefix. Since 7 is greater than 3, move 7 one slot right. The gap is now where 7 used to be. Since 5 is also greater than 3, move 5 one slot right. The value 2 is no greater than 3, so the scan stops and 3 fills the gap immediately after 2. The result is 2, 3, 5, 7. Under this strict greater-than rule, an equal value already in the sorted prefix would stay before the newly inserted equal value. This is one insertion step, not a trace of sorting every position from an arbitrary starting list.

- Start: 2, 5, 7, 3.
- Save 3, leaving the last position empty.
- Shift 7 one position right.
- Shift 5 one position right.
- Stop at 2 because 2 is no greater than 3.
- Fill the gap: 2, 3, 5, 7.
- Save 3: Keep the value while other entries move.
- Move 7: Move 7 into the last position.
- Move 5: Move 5 into the gap created by moving 7.
- Fill gap: Stop at 2 and fill the gap just after it.
- Saving 3 leaves room for 7.
- Moving 7 creates a gap for 5.
- Moving 5 opens the position for 3.

