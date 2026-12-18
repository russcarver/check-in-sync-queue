#!/usr/bin/env bash
# SessionStart hook (matcher: compact): after a compaction, re-inject the uncommitted files into context.
# Compaction summarises file contents away, so Claude would otherwise have to re-read them before editing.
# Output is capped so the reload cannot refill the context window.

max_files=15
max_lines_per_file=250
max_total_chars=60000

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

changed=()
deleted=()
while IFS= read -r line; do
  status="${line:0:2}"
  path="${line:3}"
  path="${path##* -> }"
  path="${path%\"}"
  path="${path#\"}"

  case "$path" in
    # CLAUDE.md and rules are reloaded by Claude Code itself after compaction; the rest is noise.
    package-lock.json | www/* | node_modules/* | CLAUDE.md | .claude/rules/*) continue ;;
  esac

  if [ -f "$path" ]; then
    changed+=("$path")
  elif [[ "$status" == *D* ]]; then
    deleted+=("$path")
  fi
done < <(git status --porcelain --untracked-files=all)

if [ "${#changed[@]}" -eq 0 ] && [ "${#deleted[@]}" -eq 0 ]; then
  exit 0
fi

# Newest first, so the files being worked on survive the caps. (bash 3.2 on macOS has no mapfile.)
if [ "${#changed[@]}" -gt 1 ]; then
  sorted=()
  while IFS= read -r path; do
    sorted+=("$path")
  done < <(ls -t -- "${changed[@]}")
  changed=("${sorted[@]}")
fi

context="Session was compacted. These files have uncommitted changes; their current contents are reloaded below.
"

total=0
shown=0
for path in "${changed[@]}"; do
  # Skip binary files.
  if ! grep -Iq . "$path" 2>/dev/null; then
    continue
  fi
  if [ "$shown" -ge "$max_files" ] || [ "$total" -ge "$max_total_chars" ]; then
    context+="
(Further changed files omitted; use git status and Read for the rest.)"
    break
  fi

  lines="$(wc -l < "$path" | tr -d ' ')"
  body="$(head -n "$max_lines_per_file" "$path")"
  context+="
=== $path ($lines lines) ===
$body"
  if [ "$lines" -gt "$max_lines_per_file" ]; then
    context+="
... truncated after $max_lines_per_file lines; Read the file for the rest."
  fi
  context+="
"
  total=$((total + ${#body}))
  shown=$((shown + 1))
done

if [ "${#deleted[@]}" -gt 0 ]; then
  context+="
Deleted (uncommitted): ${deleted[*]}
"
fi

jq -n --arg context "$context" \
  '{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $context}}'
