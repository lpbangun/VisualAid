# Writer prompt: How a language model reads

**Level:** Introductory. No specialist software or external sources.

**Objective:** Follow one sentence from the pieces a model can read to the next token it can generate.

Use the attached brief as the evidence. Propose six guided steps using the discovered composition schema. Begin with the catalog flow. Use the named stages for the live steps and list their shared parameter IDs. Refer to checked claim IDs for prose, question prompts, labels and linked terms. Target only documented figure parts. Use model claim IDs; do not copy data or supply a formula, markup, code, A2UI or a learner record.

## Source passage

**From a sentence to a guess.** A language model does not begin with a sentence as a single object. It has to split the text into pieces, give them numbers, and use earlier pieces to form a distribution for the next one. The figures use a tiny deterministic decoder, not a trained model. Keep a sentence in mind and follow it through every panel.

Learner action: Start with “the cat sat under the oak.” Which two words would you expect to land near each other?

**Find the token boundaries.** The token pieces here are runs of letters or digits, runs of whitespace, or single symbols. Words in the vocabulary get their own IDs; unknown words and symbols share ID 0. The ␣ mark makes otherwise invisible spaces visible. Real tokenizers often use subword pieces. Here spaces have their own ID, and the later stages ignore them to keep the context readable.

Learner action: Type a capital letter, a space and an unfamiliar word. Which changes the pieces and which changes the ID?

**Put each word on a map.** A vector is a list of coordinates. Our word IDs look up two coordinates exactly; the three nearest words are found by Euclidean distance. The links measure distance, not grammar. This map is hand-built. A trained model learns many more coordinates, and proximity is not a dictionary definition.

Learner action: Choose “cat,” then “oak.” Notice how the nearest words change while the map stays still.

**Aim attention at a token.** Pick a query. The attention weights distribute one unit of weight across that token and the tokens to its left. Later keys are masked. Each of the four toy heads changes the balance between vector similarity and distance in the sentence. For readability the toy has two heads per layer, all using the same input vectors. This isolates weighting; it does not model the full layer-to-layer update of a trained transformer.

Learner action: Choose the first token, then the last. Compare Layer 1 / Head 1 with Layer 2 / Head 2.

**Reshape the next-token odds.** The decoder averages the last query’s four weighted context vectors. Candidate scores are biases plus scaled dot products with that context; the retained scores become probabilities through softmax. The top-k cutoff drops all but the k highest scores. Temperature changes how sharply the surviving odds favor the leaders without changing their rank.

Learner action: Set k to 2 and move temperature from low to high. Do the dropped words come back?

**Draw, append, repeat.** One draw selects a word in proportion to its retained probability. Appending it changes the context and therefore the next distribution. The temperature and top-k settings above carry into this panel. The draw comes from a seeded generator. Resetting with the same input and controls repeats the same sequence. The model uses up to the last sixteen non-space pieces.

Learner action: Draw three tokens. Reset, set k to 1 in the previous panel, then draw again. What changes?
