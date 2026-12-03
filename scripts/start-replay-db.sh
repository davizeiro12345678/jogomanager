#!/usr/bin/env bash
# Disposable CI database only. Keep the pinned CLI and image version.
# A registry EOF gets one retry on the same registry. Rate limits use official mirrors.
set -uo pipefail
log=$(mktemp) || exit
trap 'rm -f -- "$log"' EXIT
status=1
registry_eof='failed to do request: (Get|Head) "https://([^/"]+)/v2/[^"]+": (unexpected )?EOF$'
for registry in ghcr.io public.ecr.aws docker.io; do
  for attempt in 1 2; do
    echo "Starting local database using $registry"
    if SUPABASE_INTERNAL_IMAGE_REGISTRY="$registry" supabase db start 2>&1 | tee "$log"; then
      # db reset must resolve the same cached image as the successful start.
      if [[ -n "${GITHUB_ENV:-}" ]]; then
        echo "SUPABASE_INTERNAL_IMAGE_REGISTRY=$registry" >> "$GITHUB_ENV" || exit
      fi
      exit 0
    else
      status=$?
    fi

    # Ignore the CLI's generic footer, then classify the terminal error.
    # Earlier Docker messages can precede a later database or health failure.
    failure=$(sed '/^[[:space:]]*$/d; /^Try rerunning the command with --debug to troubleshoot the error\.$/d' "$log" | tail -n 1)
    if [[ "$failure" != 'failed to pull docker image:'* ]]; then
      exit "$status"
    fi
    if grep -Eiq 'toomanyrequests|rate.?limit|Data limit exceeded|429 Too Many Requests' <<< "$failure"; then
      echo "Registry rate limit; trying the next official mirror."
      break
    fi
    if [[ "$attempt" == 1 && "$failure" =~ $registry_eof && "${BASH_REMATCH[2]}" == "$registry" ]]; then
      echo "Registry connection closed during image pull; retrying $registry once."
      sleep 4
      continue
    fi
    exit "$status"
  done
done
exit "$status"
