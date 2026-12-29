import type { Kysely } from "kysely"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import type { Database } from "~types/database/kysely.types"
import type { ProfileApprovedToAttendStatus } from "~types/database/entities.types"
import { lacksRequiredGeneralNote } from "./general-note-rule"

/**
 * Throws when a change to the evaluation or to the general note would leave a
 * profile "approved with reservations" or "rejected" with no note. Changes that
 * touch neither leave profiles already evaluated as they are.
 */
export async function assertGeneralNoteKept(
  executor: Kysely<Database>,
  profileId: string,
  change: {
    approved_to_attend?: ProfileApprovedToAttendStatus
    general_notes?: string | null
  },
): Promise<void> {
  if (
    change.approved_to_attend === undefined &&
    change.general_notes === undefined
  ) {
    return
  }

  const current = await executor
    .selectFrom("profiles")
    .select(["approved_to_attend", "general_notes"])
    .where("id", "=", profileId)
    // Held until the caller's write, so two admins cannot each pass the check
    .forUpdate()
    .executeTakeFirst()

  const status = change.approved_to_attend ?? current?.approved_to_attend
  const note =
    change.general_notes !== undefined
      ? change.general_notes
      : current?.general_notes

  // No profile: nothing to check, the caller's write reports the missing row
  if (status && lacksRequiredGeneralNote({ status, note })) {
    throw new Error(adminParticipantsCopy.adminNotes.generalNoteRequired)
  }
}
