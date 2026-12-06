1. Tokenize — Map the text to an ordered sequence of token IDs. The IDs stand for text pieces in order.
2. Read in context — Build a representation for each position from the tokens it can attend to. The final position supplies the context for scoring.
3. Score candidates — Turn the final position’s scores into next-token probabilities. The selection rule uses the score distribution.
4. Append a token — Choose one candidate and add it to the context for the next prediction.
