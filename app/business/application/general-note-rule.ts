import type { ProfileApprovedToAttendStatus } from "~types/database/entities.types"

const STATUSES_THAT_NEED_A_NOTE: ProfileApprovedToAttendStatus[] = [
  "approved_with_reservations",
  "rejected",
]

/**
 * Whoever evaluates someone as "approved with reservations" or "rejected" owes
 * the team the reason, in the profile's general note.
 */
export function lacksRequiredGeneralNote({
  status,
  note,
}: {
  status: ProfileApprovedToAttendStatus
  note: string | null | undefined
}): boolean {
  return STATUSES_THAT_NEED_A_NOTE.includes(status) && !note?.trim()
}
