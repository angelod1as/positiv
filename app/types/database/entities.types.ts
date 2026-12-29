import { z } from "zod"

import type { Selectable } from "kysely"
import { currentProfileSchema } from "~/business/auth/auth-schemas"
import type {
  GENDERS,
  ORIENTATIONS,
  PRONOUNS,
  RACE_COLOR,
} from "~/lib/constants/constants"
import type { Database } from "./database.types"
import type { Database as KyselyDatabase } from "./kysely.types"

// General Fetcher data from Composables
export type ComposableFetcherData =
  | {
      success: boolean
      intent: string
      errors?: Record<"_global", string[]>
    }
  | undefined

/** Extension of User with more data, so, called Profile */
const _profileWithRoles = currentProfileSchema.nullable()
export type ProfileWithRoles = z.infer<typeof _profileWithRoles>

export type Profile = Database["public"]["Tables"]["profiles"]["Row"]

export type ParticipantApplicationStatus =
  Database["public"]["Enums"]["application_status_enum"]
export type ParticipantAttendanceStatus =
  Database["public"]["Enums"]["attendance_status_enum"]
export type ProfileApprovedToAttendStatus =
  Database["public"]["Enums"]["approved_to_attend_enum"]
export type ProfileFlagStatus = Database["public"]["Enums"]["profile_flag_enum"]

/** Event Type */
export type EventType = Database["public"]["Enums"]["event_type_enum"]

/** Events information */
export type Event = Omit<
  Database["public"]["Tables"]["events"]["Row"],
  "event_status"
> & {
  event_status: EventStatus
  is_applied?: boolean
  is_invited?: boolean
  // Both read from event_participant_payments for the profile being served,
  // so the dashboard says the same thing about the money as the admin grid.
  active_payment_id?: string | null
  has_paid?: boolean
}

/** Participant information */
export type Participant = Profile &
  Database["public"]["Tables"]["event_participants"]["Row"]

/** Event Status */
export type EventStatus = Database["public"]["Enums"]["event_status"]


const participantApplicationStatus = [
  "pending",
  "talking",
  "sent_payment_data",
  "paid",
  "sent_rules",
  "think_better",
  "finalised",
  // WEB-178: no_response is still in the database enum until no row uses it,
  // but did not respond is the did_not_respond tick now, never a status.
] as const satisfies ParticipantApplicationStatus[]

export const participantApplicationStatusEnum = z.enum(
  participantApplicationStatus,
)

const participantAttendanceStatus = [
  "pending",
  "attended",
  "not-attended",
  "skipped",
  "withdrew",
  "not-selected",
] as const satisfies ParticipantAttendanceStatus[]

const profileApprovedToAttendStatus = [
  "pending",
  "approved",
  "approved_with_reservations",
  "rejected",
] as const satisfies ProfileApprovedToAttendStatus[]

const profileFlagStatus = [
  "none",
  "yellow",
  "red",
  "gray",
] as const satisfies ProfileFlagStatus[]

export const participantAttendanceStatusEnum = z.enum(
  participantAttendanceStatus,
)
export const profileApprovedToAttendStatusEnum = z.enum(
  profileApprovedToAttendStatus,
)
export const profileFlagStatusEnum = z.enum(profileFlagStatus)

export type Genders = (typeof GENDERS)[number]
export type Orientations = (typeof ORIENTATIONS)[number]
export type Pronouns = (typeof PRONOUNS)[number]
export type RaceColor = (typeof RACE_COLOR)[number]

/////
// Kysely helpers
/////

export type EventParticipant = Selectable<KyselyDatabase["event_participants"]>

/**
 * What `event_participant_payments` reports for one participant. Every query
 * that joins the view returns these, in cents, and they are the only place the
 * application reads money from.
 */
export type ParticipantPaymentTotals = {
  paid_gross: number
  net: number
  refunded: number
  payment_status: Database["public"]["Enums"]["payment_status"] | null
  active_payment_id: string | null
}

export type ParticipantVsEvent = EventParticipant &
  ParticipantPaymentTotals & {
    event_title: Event["title"]
    event_emoji: Event["emoji"]
    is_veteran: Profile["is_veteran"]
    approved_to_attend: Profile["approved_to_attend"]
  }

/**
 * Participant event history with event timing and pricing info
 * Used for displaying historical event participation with financial data
 */
export type ParticipantEventHistoryData = ParticipantVsEvent & {
  time_event_start: string
  ticket_price: number | null
}

/**
 * Event participant with basic event info (title, emoji)
 * No profile fields - just event_participants table + event display info
 */
export type EventParticipantWithEvent = EventParticipant &
  ParticipantPaymentTotals & {
    event_title: Event["title"]
    event_emoji: Event["emoji"]
    event_ticket_price: Event["ticket_price"]
  }

/**
 * Global profile with aggregated event data (no event scope)
 * Note: attended_events_count uses COALESCE(0) in query so effectively never null,
 * but Kysely's type inference keeps it nullable. Safe to use ?? 0 if needed.
 */
export type ProfileGlobal = Profile & {
  attended_events_count: number | null
  last_attended_events_count: number | null
  last_attended_event_title: string | null
  last_attended_event_date: string | null
  last_attended_event_id: string | null
}

/** Filters and pagination for getAllProfiles query */
export type GetAllProfilesFilters = {
  gender?: string[]
  orientation?: string[]
  is_veteran?: boolean
  flag?: ProfileFlagStatus[]
  where_lives?: string
  approved_to_attend?: ProfileApprovedToAttendStatus[]
  limit?: number
  offset?: number
}
