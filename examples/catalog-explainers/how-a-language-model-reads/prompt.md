# Writer prompt: How a language model reads

**Level:** Introductory. No specialist software or external sources.

**Objective:** Follow one sentence from its first piece of text to the next word the model draws.

Use the attached brief as evidence. Propose seven steps. Start with the catalog flow, then choose the named live stages. Each step teaches one idea in everyday language, says what to look at, and invites one concrete change. Supply only checked claim IDs, documented figure targets, and shared parameter IDs; reference the model data by its claim IDs. Do not supply code, markup, A2UI, or learner records.

## Source passage

**What comes next?.** Say “the cat sat…” aloud. You probably have a few ideas for the next word. Our tiny model makes a guess too: it will split the sentence, look back, and draw one word from several possibilities.

Try: Think of two ways the sentence could continue. Follow the same sentence through the three boxes.

**Find the token boundaries.** A model cuts the sentence into token pieces before numbering them. Look for “the” twice: both copies get the same number. Spaces have their own number here. A real tokenizer can also split a word into smaller parts.

Try: Try “the dog ran!” Watch what happens to “ran” and the exclamation mark.

**Find a word’s neighbours.** On this 36-word map, “cat” sits near other animals. A word is a dot with two coordinates, and shorter links mean closer neighbours. We arranged these groups by hand; real models learn more than two coordinates.

Try: Find “fern”, then drag the ring toward the animals. Watch the three nearest words and their distances change.

**Aim attention at a token.** Tap a word and watch the arcs bend back to earlier words. A thick arc means more attention. Words to the right get no arc: when predicting text, the model can’t look ahead. Each head is a different way of spreading the same amount of attention.

Try: Pick the first word, then the last. Switch from Layer 1 / Head 1 to Layer 2 / Head 2. Which arcs get thicker?

**Change the next-word odds.** The model scores possible next words. Raise the temperature and watch the longest bars lose some of their lead. Top-k draws a harder line: if you keep two, all but the two highest scores are out.

Try: Set top-k to 2. Can you bring the excluded choices back just by raising temperature?

**Draw one word at a time.** Press Draw and a word joins the sentence. The star marks the word that came out; the longest bar doesn’t always win. Now the model has a longer sentence, so it works out new odds for the next draw.

Try: Draw three words. Compare the bars and the star on each draw. Reset to see whether the same settings replay the same words.

**See where the draw landed.** Imagine placing all the odds end to end on a strip. A word with a bigger chance takes up a bigger slice. The model drops a pointer onto the strip and picks whichever slice it hits.

Try: Use Earlier draw and Later draw to compare your samples. Look for a pointer that missed the biggest slice.
