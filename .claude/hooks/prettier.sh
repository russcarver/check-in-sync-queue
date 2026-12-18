#!/usr/bin/env bash
# PostToolUse hook (Edit|Write): format the edited file with the project's Prettier config.
# Files outside the project and files Prettier cannot parse by extension are left alone. A syntax error
# makes Prettier exit non-zero, which feeds the message back to Claude.

file="$(jq -r '.tool_response.filePath // .tool_input.file_path // empty')"
project_dir="${CLAUDE_PROJECT_DIR:-$PWD}"

case "$file" in
  "$project_dir"/*) ;;
  *) exit 0 ;;
esac

[ -f "$file" ] || exit 0

cd "$project_dir" || exit 0
exec ./node_modules/.bin/prettier --write --ignore-unknown --log-level warn "$file"
