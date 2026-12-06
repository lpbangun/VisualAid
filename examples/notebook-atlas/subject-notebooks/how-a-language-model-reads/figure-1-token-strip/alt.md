Recheck the list.

␠ = space; \u{…} = Unicode code point. Positions count code points from 0; end positions are exclusive.

| Piece | Text | Type | Positions |
| --- | --- | --- | --- |
| 1 | Re | Word piece | 0–2 |
| 2 | check | Word piece | 2–7 |
| 3 | ␠the | Word piece | 7–11 |
| 4 | ␠list | Word piece | 11–16 |
| 5 | . | Punctuation | 16–17 |

- Word piece — A token can cover part of a word or include a leading space.
- Punctuation — This tokenizer gives the period its own token.
