# Comparing discounts

In an illustrative shopping problem a bag has a list price of $100. One shop applies a 20% discount, then applies a second 20% discount to the price that remains. Another shop discounts the original price by 40% once. Ignore taxes and fees. The first shop subtracts $20 and leaves $80. Its second reduction is $16, because the base is now $80. Its final price is $64. The second shop subtracts $40 from the original $100 and leaves $60. The single discount gives the lower final price by $4. Multiplication makes the change of base explicit: the repeated discounts retain 0.8 × 0.8 = 0.64 of the list price, while the single discount retains 0.60. Adding the percentages incorrectly treats both as fractions of the original price.

- $100 × 0.8 = $80
- $80 × 0.8 = $64
- $100 × 0.6 = $60
- The second 20% discount subtracts $16, not $20.
- List: The original price is $100.
- After first 20%: The first reduction leaves $80.
- After second 20%: The repeated offer leaves $64.
- After single 40%: The single offer leaves $60.

**Prices under the two offers** (`prices`)

| Stage | Price ($) |
|---|---|
| List | 100 |
| After first 20% | 80 |
| After second 20% | 64 |
| After single 40% | 60 |
