#!/usr/bin/env bash
# Waits for the Coolify deployment `deploy-app` started, and checks it built
# this commit. Run by the `smoke` job and, when Coolify cannot be reached from
# that runner, again by `smoke-retry` on a fresh one.
#
# Exit codes: 0 finished this commit, 1 failed or never finished, 3 Coolify
# unreachable from this runner (WEB-181).
#
# Needs COOLIFY_URL, COOLIFY_DEPLOY_TOKEN, DEPLOYMENT_UUID and GITHUB_SHA.
set -e

COOLIFY_URL=${COOLIFY_URL%/}

# On 2026-12-24, 12-28 and 12-30 a runner timed out connecting to Coolify on
# every call for 28 minutes while the deployment finished in four. Another
# call from the same runner never helped. Six in a row (about four minutes)
# is taken as "this runner cannot reach it", which a fresh runner may. Only
# a failure to connect (curl's 000) counts: a 502 or 504 from a proxy means
# something answered, and keeps the plain wait.
unreachable_after=6
failures=0

# A clock, not a count of attempts: an API that times out on every
# call makes each attempt 40 seconds instead of 20. Twenty-eight
# minutes plus one last attempt stays inside the step's 32, so the
# error below always prints.
attempt=0

# So the next failure says which runner address could not get through. The
# lookup is a third-party service, used for this one log line and nowhere else.
report_unreachable() {
  echo "runner address: $(curl -sS --max-time 5 https://api.ipify.org 2>/dev/null || echo unknown)"
  echo "::warning::Coolify unreachable from this runner: $1"
}

while [ "$SECONDS" -lt 1680 ]; do
  attempt=$((attempt + 1))

  # The HTTP code comes last, on its own line. A network failure
  # leaves none, and reads as 000.
  response=$(printf 'header = "Authorization: Bearer %s"\n' "$COOLIFY_DEPLOY_TOKEN" |
    curl -sS --max-time 20 -K - -w '\n%{http_code}' \
      "$COOLIFY_URL/api/v1/deployments/$DEPLOYMENT_UUID") || response=$'\n000'

  code=${response##*$'\n'}
  body=${response%$'\n'*}

  if [ "$code" = "000" ]; then
    failures=$((failures + 1))
  else
    failures=0
  fi

  # A refusal never turns into an answer, so it fails now rather than
  # holding the production group for 28 minutes. Anything else that
  # is not a 200 (a 5xx, a 429, the network) is retried like a
  # deployment still running.
  case "$code" in
    401 | 403 | 404)
      echo "::error::Coolify answered $code for deployment $DEPLOYMENT_UUID; check COOLIFY_URL and that the token has the read ability"
      exit 1
      ;;
    200) ;;
    *) body="{\"status\":\"HTTP $code\"}" ;;
  esac

  status=$(jq -r '.status // "unknown"' <<< "$body")
  commit=$(jq -r '.commit // ""' <<< "$body")

  case "$status" in
    finished)
      if [ "$commit" != "$GITHUB_SHA" ]; then
        echo "::error::Coolify finished deploying $commit, not $GITHUB_SHA"
        exit 1
      fi

      echo "deployment of $GITHUB_SHA finished on attempt $attempt"
      exit 0
      ;;
    failed | cancelled-by-user)
      echo "::error::Coolify deployment $DEPLOYMENT_UUID ended $status; the previous app is still serving"
      exit 1
      ;;
  esac

  echo "attempt $attempt: $status"

  if [ "$failures" -ge "$unreachable_after" ]; then
    report_unreachable "$failures connection failures in a row"
    exit 3
  fi

  sleep 20
done

echo "::error::Coolify deployment $DEPLOYMENT_UUID did not finish in 28 minutes"
exit 1
