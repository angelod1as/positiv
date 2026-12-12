import { randomBytes } from "node:crypto"
import { formatSurveyInviteMail } from "~/business/email/format-survey-invite-mail.server"
import { emailLogger as logger } from "~/business/email/email-logger.server"
import { sendEmail } from "~/business/email/send-email.server"
import { isSurveyEnabled } from "~/business/settings/app-settings.server"
import { appOrigin } from "~/lib/helpers/app-origin"
import { emailLink } from "~/lib/helpers/email-link"
import paths from "~/lib/paths"
import { db } from "~/lib/supabase/db.server"

/** How long a survey link works, counted from the moment it was e-mailed. */
export const SURVEY_LINK_DAYS = 5

const DAY_MS = 24 * 60 * 60 * 1000

const newToken = () => randomBytes(24).toString("base64url")

type Recipient = {
  profileId: string
  email: string | null
  name: string
}

/**
 * E-mails the post-event survey of one event, each person with a link of
 * their own. With the survey switch on it goes to everyone whose attendance
 * is "attended", staff included, and only to those who have not received it:
 * a second call reaches only the people marked since. With the switch off it
 * goes to the admin who asked, whether they attended or not, as a test that
 * never counts as their real survey, and a second call sends the test again.
 *
 * Nothing here knows who called it, so an automatic send after the event can
 * call it the same way the admin's button does. That also means nothing here
 * checks that `requestedBy` is an admin: the caller authorises.
 */
export async function sendEventSurvey({
  eventId,
  requestedBy,
}: {
  eventId: string
  requestedBy: string
}): Promise<{ test: boolean; sent: number; failed: number }> {
  const event = await db
    .selectFrom("events")
    .select(["title", "emoji"])
    .where("id", "=", eventId)
    .executeTakeFirstOrThrow()

  const test = !(await isSurveyEnabled())
  const recipients = test
    ? await profilesById([requestedBy])
    : await attendeesStillWaiting(eventId)

  let sent = 0
  let failed = 0
  for (const recipient of recipients) {
    const outcome = await sendTo({ eventId, event, recipient, test })
    if (outcome === "sent") sent++
    if (outcome === "failed") failed++
  }

  return { test, sent, failed }
}

const profilesById = async (ids: string[]): Promise<Recipient[]> => {
  const rows = await db
    .selectFrom("profiles")
    .select(["id", "email", "social_name", "full_name"])
    .where("id", "in", ids)
    .execute()
  return rows.map(toRecipient)
}

const attendeesStillWaiting = async (eventId: string): Promise<Recipient[]> => {
  const rows = await db
    .selectFrom("event_participants as ep")
    .innerJoin("profiles as p", "p.id", "ep.profile_id")
    .select(["p.id", "p.email", "p.social_name", "p.full_name"])
    .where("ep.event_id", "=", eventId)
    .where("ep.attendance_status", "=", "attended")
    .where(({ not, exists, selectFrom }) =>
      not(
        exists(
          selectFrom("survey_invites as si")
            .select("si.id")
            .whereRef("si.event_id", "=", "ep.event_id")
            .whereRef("si.profile_id", "=", "p.id")
            .where("si.is_test", "=", false)
            .where("si.sent_at", "is not", null),
        ),
      ),
    )
    .execute()
  return rows.map(toRecipient)
}

const toRecipient = (row: {
  id: string
  email: string | null
  social_name: string | null
  full_name: string | null
}): Recipient => ({
  profileId: row.id,
  email: row.email,
  name: row.social_name || row.full_name || "",
})

async function sendTo({
  eventId,
  event,
  recipient,
  test,
}: {
  eventId: string
  event: { title: string | null; emoji: string | null }
  recipient: Recipient
  test: boolean
}): Promise<"sent" | "failed" | "skipped"> {
  if (!recipient.email) {
    logger.error("No mailbox to send a survey link to", {
      eventId,
      profileId: recipient.profileId,
    })
    return "failed"
  }

  await db
    .insertInto("survey_invites")
    .values({
      event_id: eventId,
      profile_id: recipient.profileId,
      is_test: test,
      token: newToken(),
    })
    .onConflict((oc) =>
      oc.columns(["event_id", "profile_id", "is_test"]).doNothing(),
    )
    .execute()

  const sentAt = new Date()
  const expiresAt = new Date(sentAt.getTime() + SURVEY_LINK_DAYS * DAY_MS)

  // The real survey is claimed before the e-mail goes out, so two clicks close
  // together cannot both send it; a test is meant to go again on every click.
  // The price: a process killed between the claim and the send leaves the
  // person marked as sent without an e-mail, and no later click reaches them.
  let claim = db
    .updateTable("survey_invites")
    .set({ sent_at: sentAt.toISOString(), expires_at: expiresAt.toISOString() })
    .where("event_id", "=", eventId)
    .where("profile_id", "=", recipient.profileId)
    .where("is_test", "=", test)
  if (!test) claim = claim.where("sent_at", "is", null)
  const invite = await claim
    .returning(["id", "token", "sent_at", "expires_at"])
    .executeTakeFirst()

  if (!invite) return "skipped"

  try {
    const mail = await formatSurveyInviteMail({
      displayName: recipient.name,
      eventTitle: event.title ?? "",
      eventEmoji: event.emoji,
      surveyUrl: emailLink(
        `${appOrigin(null)}${paths.root.SURVEY(invite.token)}`,
        { medium: "transactional", campaign: "survey-invite" },
      ),
      expiresAt: expiresAt.toISOString(),
    })
    const result = await sendEmail({ to: recipient.email, ...mail })
    if (result.success) return "sent"
  } catch (error) {
    logger.error("Could not build the survey e-mail", {
      eventId,
      profileId: recipient.profileId,
      error: error instanceof Error ? error.message : String(error),
    })
  }

  logger.error("Could not send the survey e-mail", {
    eventId,
    profileId: recipient.profileId,
  })
  // Not sent, so not received: the next send tries this person again. A test
  // keeps its stamp, as it is sent again on every click anyway.
  // A release that fails must not stop the send for everyone after this person.
  if (!test) {
    try {
      await db
        .updateTable("survey_invites")
        .set({ sent_at: null, expires_at: null })
        .where("id", "=", invite.id)
        .execute()
    } catch (error) {
      logger.error("Could not release an unsent survey link", {
        eventId,
        profileId: recipient.profileId,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return "failed"
}
