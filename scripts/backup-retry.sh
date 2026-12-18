#!/usr/bin/env bash
# Runs a command, and runs it again when it fails. The nightly backup reaches
# the VPS over SSH from a GitHub runner, and twice in December (WEB-152) the
# connection simply timed out and the next night was fine. A few spaced retries
# absorb that without anyone being told.
#
# Usage: backup-retry.sh <command> [args...]
#
# BACKUP_RETRY_DELAYS        seconds to wait before each retry (default "30 60 120")
# BACKUP_LAST_ERROR_FILE     where the last failed attempt's stderr is kept so the
#                            alert can quote it; removed when the command works
set -u

delays="${BACKUP_RETRY_DELAYS:-30 60 120}"
error_file="${BACKUP_LAST_ERROR_FILE:-${RUNNER_TEMP:-/tmp}/backup-last-error.txt}"

attempt=1
status=0

for delay in $delays ""; do
  # Overwritten on each attempt: the alert wants the last error, not the first.
  "$@" 2>"$error_file"
  status=$?
  cat "$error_file" >&2

  if [ "$status" -eq 0 ]; then
    rm -f "$error_file"
    exit 0
  fi

  [ -z "$delay" ] && break

  echo "Attempt $attempt failed with exit code $status; retrying in ${delay}s" >&2
  sleep "$delay"
  attempt=$((attempt + 1))
done

echo "Gave up after $attempt attempts" >&2
exit "$status"
