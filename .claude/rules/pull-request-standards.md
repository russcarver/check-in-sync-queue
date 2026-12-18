# Pull Request Descriptions

* Every pull request Claude opens must add a detailed write-up, so a reviewer can see what changed, why, how the
  solution was reached and how it was verified without reconstructing it from the diff.
* These rules take precedence over the shorter PR body suggested by skills such as
  `superpowers:finishing-a-development-branch`.
* Pass the body with `gh pr create --body-file <file>` or on stdin (`--body-file - <<'EOF'`), never inside `$(...)`.
* Report only what actually happened. Do not invent alternatives, test runs or measurements to fill a section. If
  something was not done, say so and why.

## Record the Reasoning While Working

* Conversations can be summarized before the PR is opened, so write decisions down as they are made: in the spec or
  plan under `docs/` for feature work, or in a short notes list kept during the task for small fixes.
* Record each approach considered, why it was chosen or rejected, and the commands run with their key results.

## Required Sections

Add these sections after **Description** and before **Checklists**:

1. **What Changed**: the user-visible behavior and the files or areas touched, grouped by purpose rather than listed
   file by file.
2. **How I Got Here**: the problem as understood, the key findings from the code or docs, and the reasoning that led to
   the chosen design. Link the `docs/` spec and plan when they exist.
3. **Alternatives Considered**: each discarded approach with a one- or two-line reason. Write "None. The approach was
   dictated by …" when there was only one reasonable option.
4. **Diagrams**: include Mermaid diagrams (in fenced `mermaid` blocks, which GitHub renders) when they make the change
   easier to follow, such as component or service relationships, data flow, navigation or routing changes, and state
   machines. Keep each one small and focused. Skip this section for changes with no structure worth drawing.
5. **Testing**: the unit tests added or changed and what they prove, and the commands run (`npm run test`,
   `npm run build`) with pass/fail counts.
9. **Risks and Follow-ups**: known limitations, open questions and work deliberately left out.

## Scaling to the Change

* Small fixes (see "Feature Workflow" in `CLAUDE.md`) may keep each section to a sentence or two and omit Diagrams, but
  must still include Testing and any section where the answer is not "not applicable".
