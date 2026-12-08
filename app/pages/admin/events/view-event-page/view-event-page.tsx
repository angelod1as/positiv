import { useEffect, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"
import { redirectWithError } from "remix-toast"
import { listInvitesForEvent } from "~/business/event/event-invites.server"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { getProfilesWithExtraDataById, getRejectedEventParticipants } from "~/business/application/event-participants.server"
import { getAdminEventById, getEventDemographicsById } from "~/business/event/event.server"
import {
  listmonkSyncFiltersSchema,
  updateEventListmonkList,
} from "~/business/newsletter/event-listmonk-sync.server"
import { handlePaymentIntent } from "~/business/payment/payment-intents.server"
import {
  canSeePayments,
  paymentsVisibleTo,
} from "~/business/payment/payment-visibility"
import { paymentProvider } from "~/business/payment/payment-provider.server"
import {
  getPaymentsForEvent,
  type PaymentRow,
} from "~/business/payment/payment-totals.server"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import { isOnlinePaymentsEnabled } from "~/business/payment/online-payments.server"
import { AddParticipantsSection } from "~/components/organisms/add-participants-modal/add-participants-section"
import { InviteParticipantSection } from "~/components/organisms/event-invite-modal/invite-participant-section"
import { ManagePaymentModal } from "~/components/organisms/payment/manage-payment-modal"
import { AdminViewEventParticipantsTable } from "~/components/organisms/tables/admin/participants-table/view-event-participants-table"
import { Buttons } from "~/components/pages/admin/events/buttons"
import { DatesAndTimes } from "~/components/pages/admin/events/dates-and-times"
import { DemographicsData } from "~/components/pages/admin/events/demographics"
import { EventStatusForm } from "~/components/pages/admin/events/event-status-form"
import { GeneralData } from "~/components/pages/admin/events/general-data"
import { RejectedParticipantsSection } from "~/components/pages/admin/events/rejected-participants-section"
import {
  buildWhatsappPaymentMessage,
  loadWhatsappPaymentMessage,
} from "~/business/payment/payment-messages.server"
import { adminEventsCopy } from "~/copy/admin/events"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { appOrigin } from "~/lib/helpers/app-origin"
import { logger } from "~/lib/logger/logger.server"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import paths from "~/lib/paths"
import type { ComposableFetcherData } from "~types/database/entities.types"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import type { Route } from "./+types/view-event-page"
import { sendToast } from "./send-toast"
import { readFormData } from "~/lib/request/read-form-data.server"

const {
  admin: { ADMIN_DASHBOARD },
} = paths

/** ACTION */
export async function action({ request, params }: Route.ActionArgs) {
  assertUuidParams(params.id)

  const context = await getAdminContext(request, params)

  const formData = await readFormData(request)
  const intent = String(formData.get("intent") ?? "")

  const paymentResult = await handlePaymentIntent(
    intent,
    formData,
    context.currentProfile,
  )
  if (paymentResult) return paymentResult

  if (intent === "sync-listmonk-list") {
    const eventId = params.id
    if (!eventId) {
      return {
        success: false,
        errors: [{ message: "Event ID not found" }],
        intent,
      }
    }

    const approvalStatuses = formData.getAll("approvalStatuses")
    const applicationStatuses = formData.getAll("applicationStatuses")
    const attendanceStatuses = formData.getAll("attendanceStatuses")

    const filtersValidation = listmonkSyncFiltersSchema.safeParse({
      approvalStatuses,
      applicationStatuses,
      attendanceStatuses,
    })

    if (!filtersValidation.success) {
      return {
        success: false,
        errors: filtersValidation.error.issues.map((e) => ({
          message: e.message,
        })),
        intent,
      }
    }

    const filters = filtersValidation.data
    const result = await updateEventListmonkList(eventId, filters)
    return { ...result, intent }
  }

  return {
    success: false,
    errors: [{ message: "Unknown intent" }],
    intent,
  }
}

async function loadParticipants(eventId: string) {
  const result = await getProfilesWithExtraDataById({ eventId })

  if (!result.success) {
    throw new Error(adminEventsCopy.viewEvent.loadParticipantsFailed)
  }

  return result.data
}

const noPayments: Record<string, PaymentRow[]> = {}

/** LOADER */
export const handle: AdminHandle<Route.ComponentProps["loaderData"]> = {
  trail: (data) =>
    data?.event ? adminTrail.event(data.event) : adminTrail.section("events"),
}

export function meta({ loaderData }: Route.MetaArgs) {
  return adminMeta(handle.trail(loaderData))
}

export async function loader({ request, params }: Route.LoaderArgs) {
  assertUuidParams(params.id)

  const { currentProfile } = await getAdminContext(request, params)

  const eventId = params.id
  if (!eventId) {
    throw await redirectWithError(
      ADMIN_DASHBOARD,
      adminEventsCopy.eventNotFound,
    )
  }
  const result = await getAdminEventById({ eventId })
  if (!result.success) {
    throw await redirectWithError(
      ADMIN_DASHBOARD,
      adminEventsCopy.eventNotFound,
    )
  }
  const event = result.data

  const demographics =
    event.event_status === "Completed"
      ? await getEventDemographicsById({ eventId })
      : undefined

  const canManagePayments = canSeePayments(currentProfile)
  const onlinePaymentsEnabled =
    canManagePayments && (await isOnlinePaymentsEnabled())

  const [
    allParticipants,
    rejectedParticipants,
    paymentsByParticipant,
    cardPaymentsEnabled,
    invites,
    whatsappMessageTemplate,
  ] =
    await Promise.all([
      loadParticipants(eventId),
      getRejectedEventParticipants(eventId).catch((error) => {
        logger.error("Failed to fetch rejected participants", { error })
        return []
      }),
      canManagePayments ? getPaymentsForEvent(eventId) : noPayments,
      isCardPaymentsEnabled(),
      listInvitesForEvent(eventId),
      loadWhatsappPaymentMessage(),
    ])

  // The same origin the link email builds from, so the two channels cannot
  // hand the participant different urls for one charge.
  const origin = appOrigin(null)

  const participants = paymentsVisibleTo(currentProfile, allParticipants)

  const whatsappMessageByParticipant = Object.fromEntries(
    (canManagePayments ? participants : []).map((participant) => [
      participant.id,
      buildWhatsappPaymentMessage({
        template: whatsappMessageTemplate,
        active:
          (paymentsByParticipant[participant.id] ?? []).find(
            (payment) => payment.id === participant.active_payment_id,
          ) ?? null,
        participantName:
          participant.social_name || participant.full_name || "",
        eventTitle: event.title ?? "",
        appOrigin: origin,
        cardPaymentsEnabled,
      }),
    ]),
  )

  return {
    event,
    participants,
    rejectedParticipants,
    paymentsByParticipant,
    paymentsEnabled: onlinePaymentsEnabled,
    appOrigin: origin,
    whatsappMessageByParticipant,
    providerName: paymentProvider().name,
    invites,
    demographics: demographics?.success ? demographics.data : undefined,
    canManagePayments,
    canAddParticipantsDirectly: can(
      currentProfile,
      PERMISSIONS.PARTICIPANTS_ADD_DIRECTLY,
    ),
  }
}

const AdminViewEventPage = ({ loaderData }: Route.ComponentProps) => {
  const fetcher = useFetcher<ComposableFetcherData>()
  const revalidator = useRevalidator()
  const [isListStale, setIsListStale] = useState(false)
  const [managedParticipantId, setManagedParticipantId] = useState<
    string | null
  >(null)

  useEffect(() => {
    sendToast(fetcher.data)

    if (!fetcher.data) return

    if (fetcher.data.intent === "sync-listmonk-list" && fetcher.data.success) {
      setIsListStale(false)
    }
  }, [fetcher.data])

  const {
    event,
    participants,
    rejectedParticipants,
    paymentsByParticipant,
    paymentsEnabled,
    appOrigin: origin,
    whatsappMessageByParticipant,
    providerName,
    demographics,
    invites,
    canAddParticipantsDirectly,
    canManagePayments,
  } = loaderData

  const { title, emoji, time_event_start } = event

  const managedParticipant = participants.find(
    (participant) => participant.id === managedParticipantId,
  )
  const managedPayments = managedParticipantId
    ? (paymentsByParticipant[managedParticipantId] ?? [])
    : []

  return (
    <>
      <h1>
        {emoji} {title}
      </h1>
      <Buttons
        event={event}
        participants={participants}
        isListStale={isListStale}
        fetcher={fetcher}
      />

      <p className="font-bold">
        {adminEventsCopy.viewEvent.date(
          formatDateTime(time_event_start, "long").full,
        )}
      </p>

      <EventStatusForm {...event} />

      {demographics && (
        <DemographicsData demographics={demographics} eventId={event.id} />
      )}

      <div>
        <AdminViewEventParticipantsTable
          participants={participants}
          eventId={event.id}
          showPayments={canManagePayments}
          onParticipantSaved={() => setIsListStale(true)}
          onManagePayment={setManagedParticipantId}
        />
        <RejectedParticipantsSection participants={rejectedParticipants} />
      </div>

      {canManagePayments && managedParticipant && (
        <ManagePaymentModal
          open
          onOpenChange={(open) => !open && setManagedParticipantId(null)}
          eventParticipantId={managedParticipant.id}
          participantName={
            managedParticipant.social_name || managedParticipant.full_name || ""
          }
          payments={managedPayments}
          totals={managedParticipant}
          active={
            managedPayments.find(
              (payment) => payment.id === managedParticipant.active_payment_id,
            ) ?? null
          }
          paymentsEnabled={paymentsEnabled}
          appOrigin={origin}
          whatsappMessage={
            whatsappMessageByParticipant[managedParticipant.id] ?? null
          }
          providerName={providerName}
          cpfExempt={managedParticipant.cpf_exempt === true}
          spotType={managedParticipant.spot_type}
          ticketPrice={event.ticket_price}
        />
      )}

      <AddParticipantsSection
        eventId={event.id}
        eventStatus={event.event_status}
        canAdd={canAddParticipantsDirectly}
        onAdded={() => {
          setIsListStale(true)
          void revalidator.revalidate()
        }}
      />

      <InviteParticipantSection
        eventId={event.id}
        eventStatus={event.event_status}
        invites={invites}
        participants={participants.map((participant) => ({
          id: participant.id,
          full_name: participant.full_name,
          social_name: participant.social_name,
        }))}
      />

      <GeneralData {...event} />
      <DatesAndTimes {...event} />
    </>
  )
}

export default AdminViewEventPage
