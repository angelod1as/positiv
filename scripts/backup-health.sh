#!/usr/bin/env bash
# Decides whether the nightly database backup deserves a message to a human.
# Reads the JSON that `gh api repos/:owner/:repo/actions/workflows/<file>/runs`
# returns on stdin and prints the alert text, or nothing when all is well.
#
# A single failed night is not worth a message (WEB-152: both failures were a
# connection timeout, and the next night worked). A backup that keeps failing is,
# and so is one that stops running, which no failure alert can see.
#
# Usage: backup-health.sh streak|stale < runs.json
#
#   streak  The run in progress has failed. Input is the completed runs before
#           it, newest first. Alerts when the one just before also failed.
#           Cancelled runs are skipped: they say nothing about the backup.
#           Reads FAILED_STEP, LAST_ERROR and RUN_URL for the message.
#   stale   Input is the most recent successful run. Alerts when it is older
#           than STALE_AFTER_HOURS (default 36) or does not exist.
#           Reads RUN_URL for the message.
#
# NOW (epoch seconds) overrides the clock, for tests.
set -euo pipefail

mode="${1:-}"
now="${NOW:-$(date +%s)}"

# Silence means "all is well" to the caller, so a missing or error response
# from the API must fail loudly instead of printing nothing.
input=$(cat)
if ! jq -e '.workflow_runs | type == "array"' <<<"$input" >/dev/null 2>&1; then
  echo "backup-health.sh: input is not a workflow runs response" >&2
  exit 1
fi

case "$mode" in
  streak)
    jq -r \
      --argjson now "$now" \
      --arg step "${FAILED_STEP:-unknown}" \
      --arg error "${LAST_ERROR:-no error output}" \
      --arg url "${RUN_URL:-}" '
      [.workflow_runs[] | select(.conclusion == "success" or .conclusion == "failure")] as $runs
      | ([$runs[].conclusion] | index("success")) as $first_success
      | (if $first_success == null then ($runs | length) else $first_success end) as $earlier_failures
      | if $earlier_failures < 1 then empty else
          "❌ Database backup failing: \($earlier_failures + 1) runs in a row\n\n"
          + "Failed at: \($step)\n"
          + "Error: \($error)\n"
          + (if $first_success == null
             then "Last good backup: no successful backup in the recent history\n"
             else "Last good backup: \(($now - ($runs[$first_success].updated_at | fromdateiso8601)) / 3600 | floor) hours ago\n"
             end)
          + "\nRun: \($url)"
        end' <<<"$input"
    ;;
  stale)
    jq -r \
      --argjson now "$now" \
      --argjson limit "${STALE_AFTER_HOURS:-36}" \
      --arg url "${RUN_URL:-}" '
      (.workflow_runs[0].updated_at // null) as $last
      | if $last == null then
          "⚠️ No successful database backup on record\n\nWorkflow: \($url)"
        else
          (($now - ($last | fromdateiso8601)) / 3600) as $age
          | ($age | floor) as $hours
          | if $age <= $limit then empty else
              "⚠️ No successful database backup for \($hours) hours\n\n"
              + "The nightly backup is failing or has stopped running.\n"
              + "Workflow: \($url)"
            end
        end' <<<"$input"
    ;;
  *)
    echo "usage: backup-health.sh streak|stale < runs.json" >&2
    exit 2
    ;;
esac
