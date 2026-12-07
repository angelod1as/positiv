import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react"
import type { LikertSubmission as LikertSubmissionData } from "~/business/profile/likert-submissions.server"
import { Link } from "~/components/atoms/link/link"
import { LikertAnsweredGrid } from "~/components/molecules/likert-answered-grid/likert-answered-grid"
import { LikertAnsweredStatement } from "~/components/molecules/likert-answered-statement/likert-answered-statement"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import paths from "~/lib/paths"

const {
  admin: {
    ADMIN_VIEW_PARTICIPANT,
    ADMIN_VIEW_LIKERT_SUBMISSION,
    events: { ADMIN_EVENT_VIEW_PARTICIPANT },
  },
} = paths

const copy = adminParticipantsCopy.likertSubmission

type LikertSubmissionProps = {
  profileId: string
  name: string
  eventId: string | null
  submission: LikertSubmissionData
  newerId: string | null
  olderId: string | null
}

export const LikertSubmission = ({
  profileId,
  name,
  eventId,
  submission,
  newerId,
  olderId,
}: LikertSubmissionProps) => {
  const backHref = eventId
    ? ADMIN_EVENT_VIEW_PARTICIPANT(eventId, profileId)
    : ADMIN_VIEW_PARTICIPANT(profileId)

  return (
    <div className="space-y-6">
      <Link to={backHref} className="inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        {eventId ? copy.backToParticipant : copy.backToProfile}
      </Link>

      <div className="space-y-1">
        <h2>{copy.title(name)}</h2>
        <p className="text-sm text-muted-foreground">
          {copy.submittedAt(
            formatDateTime(submission.submittedAt.toISOString()).full ?? "",
          )}
        </p>
      </div>

      <nav className="flex justify-between gap-4 text-sm">
        {olderId ? (
          <Link
            to={ADMIN_VIEW_LIKERT_SUBMISSION(profileId, olderId, eventId)}
            className="inline-flex items-center gap-1"
          >
            <ChevronLeft className="size-4" aria-hidden />
            {copy.older}
          </Link>
        ) : (
          <span />
        )}
        {newerId && (
          <Link
            to={ADMIN_VIEW_LIKERT_SUBMISSION(profileId, newerId, eventId)}
            className="inline-flex items-center gap-1"
          >
            {copy.newer}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </nav>

      <LikertAnsweredGrid>
        {submission.answers.map((answer, index) => (
          <LikertAnsweredStatement
            key={answer.statementKey}
            number={index + 1}
            statementText={answer.statementText}
            answer={answer.answer}
            comment={answer.comment}
            commentLabel={copy.comment}
          />
        ))}
      </LikertAnsweredGrid>
    </div>
  )
}
