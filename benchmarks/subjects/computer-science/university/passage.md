# Shared subproblems in Fibonacci

Define F(0) = 0 and F(1) = 1. For n at least two, define F(n) = F(n−1) + F(n−2). In naive recursion F(5) asks for F(4) and F(3); F(4) also asks for F(3), plus F(2). Each call of F(3) asks for F(2) and F(1). Each call of F(2) asks for F(1) and F(0). In the complete naive expansion from F(5), there is one call each for F(5) and F(4), two for F(3), three for F(2), five for F(1), and three for F(0). These are theoretical counts, not performance measurements. With memoization, exactly one result is computed per distinct argument, assuming even base results are cached. Later calls can still occur, but they read those stored results instead of recursively computing them again. Distinguish attempted calls from computations that miss the cache.

- F(0): Base value 0.
- F(1): Base value 1.
- F(2): Needs F(1) and F(0).
- F(3): Needs F(2) and F(1).
- F(4): Needs F(3) and F(2).
- F(5): Needs F(4) and F(3).
- F(5) calls F(4).
- F(5) calls F(3).
- F(4) also calls F(3).
- F(4) calls F(2).
- F(3) calls F(2).
- F(3) calls F(1).
- F(2) calls F(1).
- F(2) calls F(0).

**Naive recursive computations** (`naive`)

| Argument | Count (computations) |
|---|---|
| F(0) | 3 |
| F(1) | 5 |
| F(2) | 3 |
| F(3) | 2 |
| F(4) | 1 |
| F(5) | 1 |

**Memoized computations, not calls** (`cached`)

| Argument | Count (computations) |
|---|---|
| F(0) | 1 |
| F(1) | 1 |
| F(2) | 1 |
| F(3) | 1 |
| F(4) | 1 |
| F(5) | 1 |
