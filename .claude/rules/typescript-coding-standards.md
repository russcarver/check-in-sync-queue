---
paths:
  - "src/**/*.ts"
---

# Coding Standards & Style Guide for TypeScript files

## Linting & Formatting

* If a rule conflicts with Prettier, follow the tool config and call out the conflict.
* Use Prettier for formatting.
    - The Prettier rules can be found in `.prettierrc` (ignores are in `.prettierignore`).
    - TypeScript strict mode is on (`tsconfig.json`), plus `noUnusedLocals`, `noUnusedParameters`,
      `noImplicitReturns`, `noPropertyAccessFromIndexSignature` and `verbatimModuleSyntax`.

## Types

* Everything must be typed: function signatures (including return values and anonymous inner functions), parameters,
  variables, and anything else.
* Use the union operator for multiple allowed types.
* Do not use `null`: use a union with `undefined` (i.e., `string | undefined`). Use `undefined` for a value that is
  not needed yet, or to release a value for garbage collection.
* Do not use `any`, `{}`, `Function`, `object`, `Object`, or wrapper types such as `Number`, `String` or `Boolean`.
  `any` is allowed in spec files only.
* Avoid using `unknown` unless absolutely necessary. A catch variable may be `unknown` (`catch (error: unknown)`).
* Do not use type assertions (`value as Type`, `<Type>value`, `as const`) or non-null assertions (`value!`) (ESLint
  `@typescript-eslint/consistent-type-assertions` set to `never`, and `no-non-null-assertion`). Narrow unknown data
  with a type guard (`isFoo(value: unknown): value is Foo`) that checks the shape you rely on.
* Interface properties should be optional instead of having a union with `undefined`.
* Prefer interfaces over classes and type aliases for models and API results (`consistent-type-definitions`).
* All data from API endpoints must be in a parseable format (preferably JSON) and stored in a corresponding
  interface. Property names are camelCase, do not start with a number, and contain only letters and numbers.
* Interfaces, types and models go in `*.models.ts` files. Enums go in `*.enums.ts` files. Constants go in
  `*.constants.ts` files. These suffixes are ignored by ESLint.

### Good Example - Proper typing

```typescript
import { Component } from '@angular/core';
import { IonContent } from '@ionic/angular/ion-content';
import type { Question } from '../shared/trivia.models';

@Component({
  imports: [IonContent],
  selector: 'app-question-list',
  styleUrl: './question-list.scss',
  templateUrl: './question-list.html'
})
export class QuestionListPage {
  private readonly categoryCounts: Map<string, number> = new Map<string, number>();

  private countByCategory(questions: Question[]): Map<string, number> {
    this.categoryCounts.clear();
    for (const question of questions) {
      this.categoryCounts.set(question.category, (this.categoryCounts.get(question.category) ?? 0) + 1);
    }
    return this.categoryCounts;
  }
}
```

### Bad Example - Using no data types

```typescript
private
getAverage(d)
{
  let value;
  const items = d.items?.filter(item => item.score && item.status === 4)
  const sum = items?.map(item => item.score).reduce((sum, current) => sum + current, 0) ?? 0;

  if (items && items.length > 0) {
    value = (sum / items.length).toFixed(1);
  }

  return value;
}
```

## Best Practices

- Use imperative mood for commit messages and function names.
- Use single-quoted strings (Prettier). Semicolons are required and there are no trailing commas.
- Prefer `??` over `||` when checking for null or undefined (`prefer-nullish-coalescing`).
- Prefer the Elvis operator (`?.`) over `&&` chains (`prefer-optional-chain`). A value whose type already excludes
  what you would check for needs no check.
- Conditions must be real booleans. Do not use truthy or falsy checks on strings, numbers or nullable objects
  (`if (name)`, `if (!items)`), and do not use `!!` (`strict-boolean-expressions`). Compare explicitly
  (`name !== undefined`, `items.length > 0`) or use the helpers in `src/app/shared/utils/existence-utils.ts`.
    - Prefer a helper over an inline check, and import it instead of writing `if (x)`, `if (!x)` or `!!x`. The helpers
      are `isDefined`, `isDefinedNotNull`, `isUndefined`, `isUndefinedOrNull`, `isEmpty`, `isUndefinedOrNullOrEmpty`
      and `isDefinedNotNullNotEmpty`. Check the file for new ones before writing your own.
    - `??` and `?.` are explicit null/undefined checks. Prefer them over a helper inside a ternary that picks a value.
- Use `const` unless the variable is reassigned (`prefer-const`). Never use `var` (`no-var`).
- One variable declaration per line unless destructuring is clearer (`one-var`).
- Use `camelCase` for variables, parameters, function names and object properties. Use `PascalCase` for class, type,
  interface and enum names, and `StrictPascalCase` for enum members. Constants use `UPPER_SNAKE_CASE`
  (`naming-convention`). Do not start names with an underscore (`no-underscore-dangle`); use the `private` modifier.
- Prefix boolean variables and properties with `is` or `has` (e.g. `isSelected`, `hasRowsSubmitted`).
- Alphabetize object keys, interface members, enum values and named imports (`sort-keys`, `sort-imports`,
  `member-ordering`). Sort imports by package name (Prettier `organize-imports` plugin).
- Import anything that is only used as a type with `import type { X }` or an inline `type` modifier
  (`import { Component, type OnInit } from '@angular/core'`). `tsconfig.json` sets `verbatimModuleSyntax`, so a plain
  import of an interface, type alias or other type-only export fails the build with `TS1484`. This applies to Angular
  interfaces such as `OnInit` and `WritableSignal`, Ionic lifecycle interfaces such as `ViewWillEnter`, and your own
  models. No ESLint rule enforces it, so the compiler is the only check.
- Use `readonly` for class fields, interface properties and injected dependencies that never change (`prefer-readonly`).
  View model interface properties are the exception (see `angular-coding-standards.md`).
- Prefer `async`/`await` over promise chains (`promise/prefer-await-to-then`). Handle promises (`no-floating-promises`,
  `no-misused-promises`).
- No empty `catch` blocks; handle or rethrow. Wrap code that can throw an error that needs handling in `try`/`catch`.
- All control blocks must use braces (`curly`). Every `switch` must have a `default` case (`default-case`).
- Prefer arrow functions for anonymous functions and callbacks (`prefer-arrow-functions`, `prefer-arrow-callback`).
- For methods in classes, use a method signature (`functionName(param: Type): ReturnType`) instead of an arrow
  function property (`functionName = (param: Type): ReturnType =>`) (`method-signature-style`).
- Every method, getter/setter, constructor and property needs an explicit access modifier (`private`, `protected` or
  `public`; `explicit-member-accessibility`). Use `private` or `protected` when a member is not used outside its class.
  Class variables and methods are `private` unless the template or another component uses them.
- Constructor parameters must be `private` unless used in the template. Keep constructors nearly empty because
  constructor code is not unit-testable. Prefer `inject()` (see `angular-coding-standards.md`).
- Prefer a Type, Enum or Interface for function parameters that are not primitives.
- Keep functions to 100 lines or less (`max-lines-per-function`) and a cyclomatic complexity of 10 or less
  (`complexity`). Break logical chunks out into new methods or functions.
- Do not use magic numbers (`no-magic-numbers` ignores -1, 0, 1, 2, array indexes and enum values).
- Static values must come from `*.constants.ts`, `*.enums.ts`, or `*.models.ts` files (no hardcoded magic values).
- Do not use `console.log` or other console functions except `console.warn` and `console.error` (`no-console`).
- `setTimeout` must use the minimum delay (start by testing 50ms) and have a comment explaining why it is needed.
  Avoid it wherever possible.
- Add a JSDoc comment to any new or modified public methods/functions describing their purpose. Include `@param` and
  `@returns` tags for each parameter and return value, with their types (`jsdoc/require-jsdoc`, public only).
  Angular and Ionic lifecycle methods (`ngOnInit`, `ionViewWillEnter` and the rest) do not get JSDoc (see
  `logging-standards.md`).
- Use `//` comments that start with a capital letter followed by a space (`capitalized-comments`, `spaced-comment`).
  Multi-line comments use the starred-block style.
- Add a blank line above any top-level methods/functions inside classes, above the JSDoc comment if there is one.
- Use `===` and `!==` (`eqeqeq`). Use `Error` objects for thrown values (`only-throw-error`).
