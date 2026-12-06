Advanced learner. Use a worked shape example, not a specific model configuration: 16 tokens, embedding width 512 and one attention head of width 64. Trace where the token-by-token matrix is formed and where values enter.

Source: Input sequence: 16 tokens × 512 embedding features. Query projection: XWq. Each token produces one 64-feature query. Key projection: XWk. Each token produces one 64-feature key. Value projection: XWv. These vectors carry the content to be mixed. Attention weights: Compute QKᵀ / √64, mask future positions, then apply row-wise softmax. Values, unchanged: The value matrix does not go through softmax. Weighted output: Multiply weights by V. Each token gets a weighted sum of value vectors. X · 16 × 512 X · 16 × 512 X · 16 × 512 Q · 16 × 64 K · 16 × 64 V · 16 × 64 Weights · 16 × 16 V · 16 × 64

Propose kind “block-diagram” using only bindings from this brief.
