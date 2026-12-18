# check-in-sync-queue

Coding test from Scram Systems: an offline check-in queue and its sync logic, written as a TypeScript module with no
UI. A mock server replays three scripted sync runs.

## Requirements

- Node.js 26.13.1 and npm 11.20.0 (pinned in `package.json` `engines` and `.node-version`; `.npmrc` sets
  `engine-strict`, so other versions are refused).

## Scripts

| Command              | What it does                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `npm install`        | Install dependencies.                                                                       |
| `npm run build`      | Type-check `src/main.ts` and everything it imports, then bundle it with esbuild to `dist/`. |
| `npm start`          | Build, then run `dist/main.js` with Node.                                                   |
| `npm run test`       | Type-check the spec files, then run the Vitest unit tests once.                             |
| `npm run test:watch` | Run Vitest in watch mode.                                                                   |

## Project layout

- `src/main.ts`: entry point. It prints the lines the program builds with `console.log`, and holds no logic.
- `src/app/`: the program itself. Specs sit next to the code they test (`name.ts` and `name.spec.ts`).

Imports use the `src/*` and `app/*` shortcuts from `tsconfig.json`. esbuild and Vitest both resolve them, so the same
import works in the build and in the tests.

## Assumptions

1. Output goes to the console, written with `console.log`.
2. The test asks for the program to run in `/scr/main.ts`. This is read as a typo for `src/main.ts`.

## AI Tools Used

- **Claude Code** (Anthropic), with the **Superpowers** plugin (pinned in `.claude/settings.json`), used for project
  setup, planning, implementation, tests and pull request write-ups. The coding standards and workflow it follows are in
  `CLAUDE.md` and `.claude/rules/`.

## AI Suggestions Rejected or Corrected

1. **Console output.** Claude wrote program output with `process.stdout.write` so it would not break the repo's
   `no-console` rule. Russ removed that rule and had the output use `console.log` instead. The output-writer callback
   that went with it was then dropped: the program now returns its output lines and `src/main.ts` prints them.
