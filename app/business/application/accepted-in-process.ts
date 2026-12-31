import type {
  ParticipantApplicationStatus,
  ParticipantAttendanceStatus,
  ProfileApprovedToAttendStatus,
} from "~types/database/entities.types"

// Who counts as accepted in the process: the event page's applications table
// counts them, and the paid count on the same page is taken among them, so
// the two cannot disagree about who is in.
export const ACCEPTED_APPLICATION_STATUSES = [
  "sent_payment_data",
  "paid",
  "sent_rules",
  "talking",
  "finalised",
] as const satisfies ParticipantApplicationStatus[]

export const ACCEPTED_ATTENDANCE_STATUSES = [
  "attended",
  "pending",
] as const satisfies ParticipantAttendanceStatus[]

export const ACCEPTED_APPROVED_TO_ATTEND_STATUSES = [
  "approved",
  "approved_with_reservations",
  "pending",
] as const satisfies ProfileApprovedToAttendStatus[]
