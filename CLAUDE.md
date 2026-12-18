# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Check-In Synce Queue: A coding test from Scram Systems

## Coding Standards

### Instruction Files Reference (`.claude/rules/`)

All instruction files are authoritative and should be followed:

1. **[general-ui-coding-standards.md](.claude/rules/general-ui-coding-standards.md)**: Applies to TypeScript, HTML &
   CSS/SCSS files
1. **[typescript-coding-standards.md](.claude/rules/typescript-coding-standards.md)**: Applies to TypeScript files
1. **[clarification-standards.md](.claude/rules/clarification-standards.md)**: Applies to all tasks. Ask about
   important ambiguities before making consequential decisions
1. **[pull-request-standards.md](.claude/rules/pull-request-standards.md)**: Applies when creating a pull request.

### Before claiming a change is done

- Run `npm run test`. Run `npm run build` when you change the build, imports.

## Feature Workflow

Use the Superpowers skills (installed as a Claude Code plugin) for new features and behavior changes:

1. **Brainstorm first** (`superpowers:brainstorming`). Settle the requirement and its ambiguities before any code.
   Follow `clarification-standards.md` and ask about consequential choices (user-visible behavior, stored data,
   dependencies, security) rather than guessing.
2. **Plan** (`superpowers:writing-plans`). Write the plan with exact file paths and the verification step for each task.
   Keep the spec and plan in a file under `docs/` so the decision is recorded.
3. **Execute** (`superpowers:subagent-driven-development` or `superpowers:executing-plans`). Follow the coding and
   testing rules in `.claude/rules/`. Use test-driven development (`superpowers:test-driven-development`) for logic.
4. **Verify** (`superpowers:verification-before-completion`). Run the checks in "Before claiming a change is done"
   above and report the actual output before saying the work is complete.

Small fixes (a typo, a one-line style change, a dependency bump with no behavior change) skip steps 1 and 2. Still run
step 4.

## Commands

- `npm run build`: production build.
- `npm run test`: unit tests, single run.

## Architecture

- Use an established 3rd party library before writing your own complex code. If you add a new library, add it to
  `package.json` and run `npm install`. Add a comment in the PR description about why the library was added and what it
  is used for. When adding 3rd party libraries, check whether a dependency is actively maintained, compatible with this
  project, appropriately licensed, and widely used where that information is available. Also review its dependency
  footprint and security advisories, and report any issues.
