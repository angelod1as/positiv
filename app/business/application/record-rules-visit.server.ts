import { sql } from "kysely"
import { db } from "~/lib/supabase/db.server"

// WEB-179: the party's rules link marks that its participant opened the Rules.
// Only the first visit counts, so a later one never moves the date. Someone
// with no standing application to that party gets nothing written.
export const recordRulesVisit = async ({
  profileId,
  eventId,
}: {
  profileId: string
  eventId: string
}): Promise<void> => {
  await db
    .updateTable("event_participants")
    .set({ rules_visited_at: sql<string>`now()` })
    .where("profile_id", "=", profileId)
    .where("event_id", "=", eventId)
    .where("is_user_applied", "=", true)
    .where("rules_visited_at", "is", null)
    .execute()
}
