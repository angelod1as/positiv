import { POST_PAYMENT_STATUSES } from "~/business/payment/post-payment-statuses"
import type { Database } from "~types/database/database.types"
import type { ParticipantApplicationStatus } from "~types/database/entities.types"

type SpotType = Database["public"]["Enums"]["spot_type"]

// Spots that are in the party without money (WEB-187): staff works it, and
// social pays nothing or part. Paid means the person is in, so they count as
// paid and choosing one marks the application paid.
export const SPOTS_IN_WITHOUT_PAYMENT = [
  "staff",
  "social",
] as const satisfies SpotType[]

const isInWithoutPayment = (spotType: SpotType) =>
  (SPOTS_IN_WITHOUT_PAYMENT as readonly SpotType[]).includes(spotType)

const isPastPayment = (status: ParticipantApplicationStatus) =>
  (POST_PAYMENT_STATUSES as readonly ParticipantApplicationStatus[]).includes(
    status,
  )

// The application status once the spot is set. Only a change to a staff or
// social spot moves it, so a save that resends the same spot does not undo an
// admin's hand; and never from past the payment, like the paid webhook.
// previousSpotType is null for an application that did not exist yet.
export function applicationStatusForSpot({
  spotType,
  previousSpotType,
  applicationStatus,
}: {
  spotType: SpotType
  previousSpotType: SpotType | null
  applicationStatus: ParticipantApplicationStatus
}): ParticipantApplicationStatus {
  if (
    isInWithoutPayment(spotType) &&
    spotType !== previousSpotType &&
    !isPastPayment(applicationStatus)
  ) {
    return "paid"
  }
  return applicationStatus
}
