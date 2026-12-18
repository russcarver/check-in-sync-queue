---
paths:
  - "src/**/*.ts"
---

# Core Development Principles

* These rules apply to all code in this repo.

## General Best Practices

- Use 2 spaces for indentation; use spaces, not tabs (Prettier).
- Files end with a newline, use UTF-8 and LF line endings, and have no trailing whitespace.
- Keep lines <= 120 characters in length. Wrap lines so that 120 characters is not exceeded.
  - When wrapping lines, operators should appear at the end of the line (except for ternary operators)
  - Wrapped lines should be indented to line up vertically with the most logical part of the previous line.
    - Align conditions vertically after indentation
- Add a single space on both sides of operators and after commas on the same line.
- Use `===` / `!==` unless comparing different types is required.
- No commented-out code or dead code.
- Do not commit unused variables, imports, methods, etc.
- Avoid single-letter or unclear variable & parameter names. Names must be at least two characters, except
  `i`, `j`, `k`, `e`, `x`, `y` and `T`. Do not use abbreviations that need to be guessed.
- Abstract duplicated logic when the copies belong to the same problem. Be DRY and encourage reuse.
- Do not hardcode static values, including route paths. Use variables, enums, or constants files.
- Use the TypeScript path shortcuts configured in `tsconfig.json` (`app/*`, `assets/*`, `src/*`) for imports.
- Prefer a template string over string concatenation.
- Conditions with several parts must be trivial and must not rely on evaluation order for correct business logic.
  Order them so the result fails fast, from the cheapest check to the most expensive.
- Ternary expressions should fit on one line. If they cannot, refactor.
