#!/usr/bin/env bash
# Stop hook: run unit tests, and the build in order, stopping at the first failure.
# Exit 2 blocks the stop and feeds stderr back to Claude. E2E is intentionally excluded.
#
# - Everything is skipped when no TypeScript file has changed.
# - Unit tests run only when a changed TypeScript file has a co-located spec (name.ts ->
#   name.spec.ts), or when a spec file itself changed.

payload="$(cat)"

# Avoid an endless loop: if Claude is already continuing because of this hook, let it stop.
if [ "$(printf '%s' "$payload" | jq -r '.stop_hook_active // false')" = "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

should_run_checks=false
should_run_unit_tests=false

# Staged, unstaged, untracked, deleted and renamed files all count. For a rename, use the new path.
while IFS= read -r line; do
  path="${line:3}"
  path="${path##* -> }"
  path="${path%\"}"
  path="${path#\"}"

  case "$path" in
    *.ts)
      should_run_checks=true
      if [[ "$path" == *.spec.ts ]] || [ -f "${path%.ts}.spec.ts" ]; then
        should_run_unit_tests=true
      fi
      ;;
    *.html)
      should_run_checks=true
      if [ -f "${path%.html}.spec.ts" ]; then
        should_run_unit_tests=true
      fi
      ;;
    *.css | *.scss | *.xml | *.plist)
      should_run_checks=true
      ;;
  esac
done < <(git status --porcelain --untracked-files=all)

if [ "$should_run_checks" = false ]; then
  exit 0
fi

if [ "$should_run_unit_tests" = true ]; then
  scripts+=(test)
fi

for script in "${scripts[@]}"; do
  if ! output="$(npm run "$script" 2>&1)"; then
    {
      echo "Stop hook: 'npm run $script' failed. Fix the problems below before finishing."
      printf '%s\n' "$output" | tail -n 60
    } >&2
    exit 2
  fi
done

exit 0
