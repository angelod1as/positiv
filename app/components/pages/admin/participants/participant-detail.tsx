import { useState } from "react"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import type { ParticipantPayments } from "~/business/payment/payment-totals.server"
import type { LikertSubmissionSummary } from "~/business/profile/participant-likert.server"
import { ApprovalStatusDropdown } from "~/components/molecules/approval-status-dropdown/approval-status-dropdown"
import { Button } from "~/components/atoms/button/button"
import { Copy } from "~/components/atoms/copy/copy"
import { ManagePaymentModal } from "~/components/organisms/payment/manage-payment-modal"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import { paymentsCopy } from "~/copy/payments"
import { Card, CardContent } from "~/components/ui/card"
import { getAge } from "~/lib/helpers/get-age"
import type {
  EventParticipantWithEvent,
  ParticipantEventHistoryData,
  ProfileGlobal,
} from "~types/database/entities.types"
import { AdminNotesBox } from "./admin-notes-box"
import { BasicData } from "./basic-data"
import { FinancialSummary } from "./financial-summary"
import { ParticipantEventHistory } from "./participant-event-history"
import { ParticipantLikert } from "./participant-likert"
import { ParticipantVsEventData } from "./participant-vs-event-data"

type ParticipantDetailProps = {
  profile: ProfileWithExtraData | ProfileGlobal
  fullHistory: ParticipantEventHistoryData[]
  currentEvent?: {
    data: EventParticipantWithEvent
    eventId: string
  }
  payments?: ParticipantPayments
  paymentsEnabled?: boolean
  appOrigin?: string
  /**
   * The copy-paste WhatsApp message for the active charge, interpolated on the
   * server from the CMS template, or null when there is none.
   */
  whatsappMessage?: string | null
  providerName?: string
  likert?: LikertSubmissionSummary[] | null
  /** True only for a person with payments.manage. */
  showPayments?: boolean
}

export const ParticipantDetail = ({
  profile,
  fullHistory,
  currentEvent,
  payments,
  paymentsEnabled = false,
  appOrigin = "",
  whatsappMessage = null,
  providerName = "",
  likert,
  showPayments = false,
}: ParticipantDetailProps) => {
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const name = profile.social_name || profile.full_name
  // ProfileWithExtraData has profile_id from event_participants join (id is overwritten)
  // ProfileGlobal has id directly from profiles table
  const profileId =
    "profile_id" in profile && profile.profile_id
      ? profile.profile_id
      : profile.id

  return (
    <>
      <div className="flex">
        <div className="space-y-1">
          <h2>
            {adminParticipantsCopy.detail.nameAndAge(
              name,
              getAge(profile.date_of_birth),
            )}
          </h2>
          {currentEvent && (
            <p>
              <Copy inline>
                {adminParticipantsCopy.detail.inEvent(
                  currentEvent.data.event_emoji,
                  currentEvent.data.event_title,
                )}
              </Copy>
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ApprovalStatusDropdown
              value={profile.approved_to_attend ?? "pending"}
              profileId={profileId}
            />
            {showPayments && currentEvent && payments && (
              <Button
                variant="outline"
                onClick={() => setIsPaymentModalOpen(true)}
              >
                {paymentsCopy.manage.trigger}
              </Button>
            )}
          </div>
        </div>
      </div>

      {currentEvent ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <Card className="lg:col-span-3 py-4">
            <CardContent>
              <ParticipantVsEventData
                eventParticipant={currentEvent.data}
                showPayment={showPayments}
              />
            </CardContent>
          </Card>
          <div className="lg:col-span-2 space-y-4">
            <AdminNotesBox
              profileId={profileId}
              flag={profile.flag ?? "none"}
              flagNotes={profile.flag_notes}
              generalNotes={profile.general_notes}
              isVeteran={profile.is_veteran ?? false}
            approvedToAttend={profile.approved_to_attend}
            />
            <Card className="py-4">
              <CardContent>
                <BasicData profile={profile} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <BasicData profile={profile} />
          <AdminNotesBox
            profileId={profileId}
            flag={profile.flag ?? "none"}
            flagNotes={profile.flag_notes}
            generalNotes={profile.general_notes}
            isVeteran={profile.is_veteran ?? false}
            approvedToAttend={profile.approved_to_attend}
          />
        </div>
      )}
      {likert !== undefined && (
        <ParticipantLikert
          likert={likert}
          profileId={profileId}
          eventId={currentEvent?.eventId}
        />
      )}
      {fullHistory.length > 0 && (
        <>
          <ParticipantEventHistory
            participantHistory={fullHistory}
            showPayments={showPayments}
          />
          {showPayments && (
            <FinancialSummary participantHistory={fullHistory} />
          )}
        </>
      )}

      {showPayments && currentEvent && payments && isPaymentModalOpen && (
        <ManagePaymentModal
          open
          onOpenChange={setIsPaymentModalOpen}
          eventParticipantId={currentEvent.data.id}
          participantName={name ?? ""}
          payments={payments.payments}
          totals={payments.totals}
          active={payments.active}
          paymentsEnabled={paymentsEnabled}
          appOrigin={appOrigin}
          whatsappMessage={whatsappMessage}
          providerName={providerName}
          cpfExempt={profile.cpf_exempt === true}
          spotType={currentEvent.data.spot_type}
          ticketPrice={currentEvent.data.event_ticket_price}
        />
      )}
    </>
  )
}
