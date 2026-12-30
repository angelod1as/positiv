import { useEffect, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"
import { redirectWithError } from "remix-toast"
import { listInvitesForEvent } from "~/business/event/event-invites.server"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import {
  countPaidApplications,
  getProfilesWithExtraDataById,
  getRejectedEventParticipants,
} from "~/business/application/event-participants.server"
import { getAdminEventById, getEventDemographicsById } from "~/business/event/event.server"
import {
  listmonkSyncFiltersSchema,
  updateEventListmonkList,
} from "~/business/newsletter/event-listmonk-sync.server"
import { handlePaymentIntent } from "~/business/payment/payment-intents.server"
import { sendBulkPaymentOffers } from "~/business/payment/bulk-payment-offer.server"
import {
  canSeePayments,
  paymentsVisibleTo,
} from "~/business/payment/payment-visibility"
import { paymentProvider } from "~/business/payment/payment-provider.server"
import {
  getPaymentsForEvent,
  type PaymentRow,
} from "~/business/payment/payment-totals.server"
import {
  isCardPaymentsEnabled,
  isSurveyEnabled,
} from "~/business/settings/app-settings.server"
import { getSurveyResults } from "~/business/survey/survey-results.server"
import { isOnlinePaymentsEnabled } from "~/business/payment/online-payments.server"
import { AddParticipantsSection } from "~/components/organisms/add-participants-modal/add-participants-section"
import { InviteParticipantSection } from "~/components/organisms/event-invite-modal/invite-participant-section"
import { ManagePaymentModal } from "~/components/organisms/payment/manage-payment-modal"
import { countParticipants } from "~/components/organisms/tables/admin/participants-table/count-participants"
import { AdminViewEventParticipantsTable } from "~/components/organisms/tables/admin/participants-table/view-event-participants-table"
import { Buttons } from "~/components/pages/admin/events/buttons"
import { DatesAndTimes } from "~/components/pages/admin/events/dates-and-times"
import { EventAudience } from "~/components/pages/admin/events/event-audience"
import { EventHeader } from "~/components/pages/admin/events/event-header"
import { EventNumbers } from "~/components/pages/admin/events/event-numbers"
import { EventStatusForm } from "~/components/pages/admin/events/event-status-form"
import { GeneralData } from "~/components/pages/admin/events/general-data"
import { RejectedParticipantsSection } from "~/components/pages/admin/events/rejected-participants-section"
import { SurveyResultsSection } from "~/components/pages/admin/events/survey-results/survey-results-section"
import {
  buildWhatsappPaymentMessage,
  loadWhatsappPaymentMessage,
} from "~/business/payment/payment-messages.server"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "~/components/ui/tabs"
import { adminEventsCopy } from "~/copy/admin/events"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { errorsCopy } from "~/copy/errors"
import { paymentsCopy } from "~/copy/payments"
import { checkEventStatus } from "~/lib/helpers/check-event-status"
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
  root: { SURVEY },
  dash: {
    participant: { RULES },
  },
} = paths

// WEB-179: the party in the link records who opened it; the UTMs are what
// Umami counts, anonymously, as the campaign's clicks.
const rulesLinkFor = (origin: string, eventId: string) =>
  `${origin}${RULES}?${new URLSearchParams({
    festa: eventId,
    utm_source: "whatsapp",
    utm_medium: "grupo",
    utm_campaign: "regras",
  })}`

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

  if (intent === "payment-offer-bulk" && params.id) {
    if (!can(context.currentProfile, PERMISSIONS.PAYMENTS_MANAGE)) {
      return {
        success: false,
        intent,
        errors: [{ message: errorsCopy.auth.paymentsPermissionRequired }],
      }
    }

    const result = await sendBulkPaymentOffers({
      eventId: params.id,
      eventParticipantIds: formData
        .getAll("eventParticipantIds")
        .map(String),
      createdBy: context.currentProfile?.id ?? null,
    })
    if (!result.success) {
      return { success: false, intent, errors: [{ message: result.error }] }
    }

    // The deliveries carry on after the answer; only the outcome goes back.
    const { sent, skipped, failed } = result
    return { success: true, intent, bulk: { sent, skipped, failed } }
  }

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
    paidCount,
    surveyEnabled,
    surveyResults,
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
      // A count of paid people is payment data as well.
      canManagePayments ? countPaidApplications(eventId) : null,
      isSurveyEnabled(),
      getSurveyResults(eventId, currentProfile),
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
    paidCount,
    surveyEnabled,
    surveyResults,
    surveyUrl: `${origin}${SURVEY(eventId)}`,
    rulesUrl: rulesLinkFor(origin, eventId),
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
    paidCount,
    surveyEnabled,
    surveyResults,
    surveyUrl,
    rulesUrl,
  } = loaderData

  // Counted the way the applications table counts them, so the numbers on
  // top and the table under them never disagree.
  const { applications, acceptedInProcess, didNotRespond } =
    countParticipants(participants)

  const tabsCopy = adminEventsCopy.viewEvent.tabs
  const { acceptsDirectAdditions, isClosed } = checkEventStatus(
    event.event_status,
  )
  const showsAddParticipants =
    canAddParticipantsDirectly && acceptsDirectAdditions
  const showsInvites = isClosed

  const managedParticipant = participants.find(
    (participant) => participant.id === managedParticipantId,
  )
  const managedPayments = managedParticipantId
    ? (paymentsByParticipant[managedParticipantId] ?? [])
    : []

  return (
    <>
      <EventHeader event={event}>
        <EventStatusForm {...event} />
        <Buttons
          event={event}
          participants={participants}
          isListStale={isListStale}
          fetcher={fetcher}
          rulesUrl={rulesUrl}
        />
      </EventHeader>

      <EventNumbers
        applications={applications.total}
        acceptedInProcess={acceptedInProcess.total}
        didNotRespond={didNotRespond}
        paid={paidCount}
        capacity={event.total_spots}
      />

      <Tabs defaultValue="applications">
        <TabsList aria-label={tabsCopy.label}>
          <TabsTrigger value="applications">
            {tabsCopy.applications(applications.total)}
          </TabsTrigger>
          <TabsTrigger value="add-and-invite">
            {tabsCopy.addAndInvite}
          </TabsTrigger>
          <TabsTrigger value="audience">{tabsCopy.audience}</TabsTrigger>
          <TabsTrigger value="details">{tabsCopy.details}</TabsTrigger>
          <TabsTrigger value="survey">
            {adminSurveyCopy.results.tab}
          </TabsTrigger>
        </TabsList>

        {/* Kept mounted while another tab is open, so the table's search,
            filters and sorting are still there on the way back. */}
        <TabsContent
          value="applications"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <AdminViewEventParticipantsTable
            participants={participants}
            eventId={event.id}
            showPayments={canManagePayments}
            onParticipantSaved={() => setIsListStale(true)}
            onManagePayment={setManagedParticipantId}
            bulkPaymentOffer={
              canManagePayments && paymentsEnabled
                ? {
                    disabledReason: event.ticket_price
                      ? null
                      : paymentsCopy.bulk.noTicketPrice,
                  }
                : undefined
            }
          />
          <RejectedParticipantsSection participants={rejectedParticipants} />
        </TabsContent>

        <TabsContent value="add-and-invite">
          {showsAddParticipants || showsInvites ? (
            <div className="flex flex-wrap items-center gap-2">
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
            </div>
          ) : (
            <p className="text-muted-foreground">
              {adminEventsCopy.viewEvent.addAndInviteUnavailable}
            </p>
          )}
        </TabsContent>

        <TabsContent value="audience">
          <EventAudience
            eventId={event.id}
            eventStatus={event.event_status}
            demographics={demographics ?? null}
          />
        </TabsContent>

        <TabsContent value="details">
          <GeneralData {...event} />
          <DatesAndTimes {...event} />
        </TabsContent>

        <TabsContent value="survey">
          {surveyResults && (
            <SurveyResultsSection
              eventId={event.id}
              surveyUrl={surveyUrl}
              surveyEnabled={surveyEnabled}
              results={surveyResults}
            />
          )}
        </TabsContent>
      </Tabs>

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
    </>
  )
}

export default AdminViewEventPage
