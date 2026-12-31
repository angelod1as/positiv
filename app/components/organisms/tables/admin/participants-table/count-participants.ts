import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import {
  ACCEPTED_APPLICATION_STATUSES,
  ACCEPTED_APPROVED_TO_ATTEND_STATUSES,
  ACCEPTED_ATTENDANCE_STATUSES,
} from "~/business/application/accepted-in-process"
import type {
  ParticipantApplicationStatus,
  ParticipantAttendanceStatus,
  ProfileApprovedToAttendStatus,
} from "~types/database/entities.types"

const isParticipantAcceptedInProcess = (
  participant: ProfileWithExtraData,
): boolean => {
  const allowedApplicationStatuses: readonly ParticipantApplicationStatus[] =
    ACCEPTED_APPLICATION_STATUSES
  const allowedAttendanceStatuses: readonly ParticipantAttendanceStatus[] =
    ACCEPTED_ATTENDANCE_STATUSES
  const allowedApprovedToAttendStatuses: readonly ProfileApprovedToAttendStatus[] =
    ACCEPTED_APPROVED_TO_ATTEND_STATUSES

  return (
    allowedApplicationStatuses.includes(participant.application_status) &&
    allowedAttendanceStatuses.includes(participant.attendance_status) &&
    allowedApprovedToAttendStatuses.includes(participant.approved_to_attend)
  )
}

export const countParticipants = (participants: ProfileWithExtraData[]) => {
  return participants.reduce(
    (prev, curr) => {
      const { acceptedInProcess, applications } = prev
      const isAccepted = isParticipantAcceptedInProcess(curr)

      if (isAccepted) {
        acceptedInProcess.total = acceptedInProcess.total + 1
        if (curr.is_veteran) {
          acceptedInProcess.veterans = acceptedInProcess.veterans + 1
        } else {
          acceptedInProcess.rookies = acceptedInProcess.rookies + 1
        }
      }

      if (curr.is_veteran) {
        applications.veterans = applications.veterans + 1
      } else {
        applications.rookies = applications.rookies + 1
      }

      applications.total = applications.total + 1

      if (curr.did_not_respond) {
        prev.didNotRespond = prev.didNotRespond + 1
      }

      if (curr.rules_visited_at) {
        prev.rulesVisited = prev.rulesVisited + 1
      }

      return prev
    },
    {
      applications: {
        total: 0,
        veterans: 0,
        rookies: 0,
      },
      acceptedInProcess: {
        total: 0,
        veterans: 0,
        rookies: 0,
      },
      didNotRespond: 0,
      rulesVisited: 0,
    },
  )
}
