import { Search } from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { Input } from "~/components/ui/input"
import { adminTablesCopy } from "~/copy/admin/tables"
import { paymentStatusFilterValue } from "~/lib/helpers/payment-status"
import {
  participantApplicationStatusPropMap,
  paymentStatusPropMap,
} from "~/lib/helpers/propMaps"
import paths from "~/lib/paths"
import { formatDateTime } from "~/lib/helpers/format-date-time"

const {
  admin: {
    events: { ADMIN_EVENT_VIEW_PARTICIPANT },
  },
} = paths

const tableCopy = adminTablesCopy.eventParticipants
const veteranCopy = adminTablesCopy.columns.veteran

type ParticipantCardsProps = {
  participants: ProfileWithExtraData[]
  eventId: string
  /** False for a person without payments.manage: no payment line at all. */
  showPayments: boolean
}

// The social name, else the first word of the full name, as the table shows it.
const displayName = ({ social_name, full_name }: ProfileWithExtraData) =>
  social_name || full_name?.trim().split(/\s+/)[0] || "-"

const normalise = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

/**
 * The applications on a phone: one card per person, read-only, a tap opens
 * the person inside the event. Editing stays on the table, on a computer.
 */
export function ParticipantCards({
  participants,
  eventId,
  showPayments,
}: ParticipantCardsProps) {
  const [search, setSearch] = useState("")

  // A card opens a person: an application with no profile behind it has
  // nothing to open, as the grid's own eye button shows nothing for it.
  const sorted = useMemo(
    () =>
      participants
        .filter(
          (participant): participant is ProfileWithExtraData & {
            profile_id: string
          } => Boolean(participant.profile_id),
        )
        .sort(
          (a, b) =>
            (b.attended_events_count ?? 0) - (a.attended_events_count ?? 0) ||
            displayName(a).localeCompare(displayName(b), "pt-BR"),
        ),
    [participants],
  )

  const query = normalise(search.trim())
  const visible = query
    ? sorted.filter((participant) =>
        normalise(
          `${participant.social_name ?? ""} ${participant.full_name ?? ""}`,
        ).includes(query),
      )
    : sorted

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder={tableCopy.cards.searchPlaceholder}
          aria-label={tableCopy.cards.searchAriaLabel}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="pl-9"
        />
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tableCopy.emptyMessage}</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((participant) => {
            const details = [
              participantApplicationStatusPropMap(
                participant.application_status,
              ),
              participant.did_not_respond
                ? tableCopy.cards.didNotRespond
                : null,
              participant.rules_visited_at
                ? tableCopy.cards.rulesVisited(
                    formatDateTime(participant.rules_visited_at, "numeric")
                      .full ?? "",
                  )
                : null,
              showPayments
                ? paymentStatusPropMap(paymentStatusFilterValue(participant))
                : null,
              tableCopy.cards.eventsCount(
                participant.attended_events_count ?? 0,
              ),
            ].filter(Boolean)

            return (
              <li key={participant.id}>
                <Link
                  to={ADMIN_EVENT_VIEW_PARTICIPANT(
                    eventId,
                    participant.profile_id,
                  )}
                  className="flex min-h-11 flex-col gap-1.5 rounded-lg border p-3 hover:bg-muted"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold">
                      {displayName(participant)}
                    </span>
                    <span className="shrink-0 rounded border px-2 py-0.5 text-xs">
                      {participant.is_veteran
                        ? veteranCopy.veteran
                        : veteranCopy.rookie}
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {details.join(" · ")}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
