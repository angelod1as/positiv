#!/usr/bin/env bash
# Fetches the site until it answers 200. Run by the `smoke` job and, after an
# unreachable Coolify, by `smoke-retry`. Needs APP_URL.
set -e

for attempt in $(seq 1 30); do
  # curl writes its own 000 on a connection failure and exits
  # non-zero with it, so appending a fallback would log 000 twice
  # while somebody is reading this during an incident. Assigning on
  # failure replaces the value instead of adding to it. Only stdout
  # reaches the substitution, so -S still puts curl's reason for
  # failing in the log next to the code.
  code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$APP_URL/") || code=000

  if [ "$code" = "200" ]; then
    echo "answered 200 on attempt $attempt"
    exit 0
  fi

  echo "attempt $attempt: $code"
  sleep 20
done

echo "::error::$APP_URL never answered 200 after 12 minutes"
exit 1
