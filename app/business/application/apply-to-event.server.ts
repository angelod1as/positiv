import { applySchema } from "composable-functions"
import { sql } from "kysely"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { systemCopyText } from "~/business/cms/system-copy"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"
import { participantCopy } from "~/copy/participant"
import { dateToString } from "~/lib/helpers/date-to-string"
import { applyToEventInputSchema } from "./application-schemas"
import { userContextSchema } from "../auth/auth-schemas"
import { findValidInvite, markInviteUsed } from "../event/event-invite.server"
import { sendApplicationMail } from "./send-application-mail.server"
import { db } from "~/lib/supabase/db.server"
import { logger } from "~/lib/logger/logger.server"
import { POST_PAYMENT_STATUSES } from "~/business/payment/post-payment-statuses"
import type { ParticipantApplicationStatus } from "~types/database/entities.types"

class RegistrationClosedError extends Error {}

const applicationText = async (
  key: keyof typeof dashboardSystemCopyPage.fields,
) => systemCopyText((await loadPublishedSystemCopy(dashboardSystemCopyPage))[key])

export const applyToEvent = applySchema(
  applyToEventInputSchema,
  userContextSchema,
)(async (allValues, context) => {
  const { currentProfile } = context
  const { eventId, applicationDate, skipEmail, ...values } = allValues

  if (!currentProfile || !eventId) {
    throw new Error(await applicationText("applicationFailed"))
  }

  const profileId = currentProfile.id

  // Fetch full event once for both status check and email sending
  const event = await db
    .selectFrom("events")
    .selectAll()
    .where("id", "=", eventId)
    .executeTakeFirst()

  if (!event) {
    throw new Error(await applicationText("eventNotFound"))
  }

  if (
    event.event_status !== "Registration Open" &&
    event.event_status !== "Registration Closed"
  ) {
    throw new Error(await applicationText("notAccepting"))
  }

  const appliesAsStaff = can(currentProfile, PERMISSIONS.EVENTS_APPLY_AS_STAFF)

  // A closed event still lets in staff, who are outside the limit that closed
  // it, and whoever holds an invite for it. The invite is read against the
  // signed-in profile, so the link is worthless to anybody else who is handed
  // it.
  const needsInvite =
    event.event_status === "Registration Closed" && !appliesAsStaff

  const application = {
    application_date: dateToString(applicationDate),
    // The schema strips any key it does not declare, so this is the answers
    // and nothing a request added -- and a field added to it is written too.
    ...values,
    is_user_applied: true,
    cancellation_date: null,
    cancellation_reason: null,
    ...(appliesAsStaff && {
      spot_type: "staff" as const,
      // Staff is in the party without money, so the application is paid from
      // the start (WEB-187).
      application_status: "paid" as const,
    }),
  }

  // A re-apply moves a staff application to paid too, but never back from
  // past the payment, like the paid webhook.
  const reapplication = appliesAsStaff
    ? {
        ...application,
        application_status: sql<ParticipantApplicationStatus>`case
          when event_participants.application_status in (${sql.join(POST_PAYMENT_STATUSES)})
          then event_participants.application_status
          else 'paid'::application_status_enum
        end`,
      }
    : application

  // The invite is read locked, and the application and the stamp on the
  // invite are written in the same transaction: an admin revoking the invite
  // meanwhile either lands first and is seen, or waits until this is in.
  await db.transaction().execute(async (trx) => {
    const invite = needsInvite
      ? await findValidInvite(eventId, profileId, trx)
      : undefined

    if (needsInvite && !invite) {
      throw new RegistrationClosedError(
        await applicationText("registrationClosed"),
      )
    }

    // profile_id is the signed-in profile's, never anything the request sent.
    await trx
      .insertInto("event_participants")
      .values({ ...application, event_id: eventId, profile_id: profileId })
      .onConflict((oc) =>
        oc.columns(["event_id", "profile_id"]).doUpdateSet(reapplication),
      )
      .execute()

    if (invite) await markInviteUsed(eventId, profileId, trx)
  }).catch((error) => {
    // A closed door is the person's to know about. Anything else -- a lock
    // timeout, a dropped connection, a failed commit -- is not, and reaches
    // them as the generic failure while the log keeps the cause.
    if (error instanceof RegistrationClosedError) throw error
    logger.error("Could not write the application", { eventId, error })
    throw new Error(participantCopy.application.upsertFailed)
  })

  let emailSent = false

  if (currentProfile.email && !skipEmail) {
    const emailResult = await sendApplicationMail({ profile: currentProfile, event })
    emailSent = emailResult.emailSent
  }

  return { emailSent }
})
