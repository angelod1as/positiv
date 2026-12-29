import { isNoResultError } from "~/lib/helpers/kysely-helpers.server"
import { redirectWithError } from "remix-toast"
import { getAdminContext } from "~/business/auth/admin-context.server"
import {
  getParticipantFullEventHistory,
  getProfileById,
  updateProfileAdminNotes,
  updateProfileApprovalStatus,
} from "~/business/profile/profiles.server"
import { setProfileCpfExempt } from "~/business/profile/cpf-exemption.server"
import { getParticipantLikert } from "~/business/profile/participant-likert.server"
import {
  canSeePayments,
  paymentsVisibleTo,
} from "~/business/payment/payment-visibility"
import { ParticipantDetail } from "~/components/pages/admin/participants/participant-detail"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import { logger } from "~/lib/logger/logger.server"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import paths from "~/lib/paths"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import type { Route } from "./+types/view-profile-page"
import type { ParticipantEventHistoryData } from "~types/database/entities.types"
import { readFormData } from "~/lib/request/read-form-data.server"

const {
  admin: { ADMIN_PARTICIPANTS },
} = paths

export const handle: AdminHandle<Route.ComponentProps["loaderData"]> = {
  trail: (data) =>
    data
      ? adminTrail.profile({
          name: data.profile.social_name || data.profile.full_name,
        })
      : adminTrail.section("profiles"),
}

export function meta({ loaderData }: Route.MetaArgs) {
  return adminMeta(handle.trail(loaderData))
}

export async function loader({ request, params }: Route.LoaderArgs) {
  assertUuidParams(params.profileId)

  const { currentProfile } = await getAdminContext(request, params)

  const { profileId } = params

  if (!profileId) {
    return redirectWithError(
      ADMIN_PARTICIPANTS,
      adminParticipantsCopy.viewProfile.profileNotFound,
    )
  }

  const [profileResult, historyResult, likert] = await Promise.all([
    getProfileById({ profileId }),
    getParticipantFullEventHistory({
      profileId,
      excludeEventId: undefined,
    }),
    getParticipantLikert({
      profileId,
      viewer: currentProfile,
    }),
  ])

  if (!profileResult.success) {
    if (profileResult.errors.every(isNoResultError)) {
      logger.warn("Profile not found", { profileId })
    } else {
      logger.error("Failed to fetch profile", {
        profileId,
        errors: profileResult.errors,
      })
    }
    return redirectWithError(
      ADMIN_PARTICIPANTS,
      adminParticipantsCopy.viewProfile.profileMissing,
    )
  }

  const profile = profileResult.data

  let fullHistory: ParticipantEventHistoryData[] = []
  if (historyResult.success) {
    fullHistory = paymentsVisibleTo(currentProfile, historyResult.data)
  } else {
    logger.error("Failed to fetch participant history", {
      profileId,
      errors: historyResult.errors,
    })
  }

  return {
    profile,
    fullHistory,
    likert,
    canManagePayments: canSeePayments(currentProfile),
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  assertUuidParams(params.profileId)

  await getAdminContext(request, params)

  const formData = await readFormData(request)
  const intent = formData.get("intent")

  if (intent === "update-profile-approval-status") {
    const result = await updateProfileApprovalStatus(Object.fromEntries(formData))
    return result.success
      ? { success: true }
      : {
          success: false,
          errors: result.errors.map((error) => ({ message: error.message })),
        }
  }

  if (intent === "update-profile-cpf-exempt") {
    // The profile of the page, not one the form names: the admin decided on
    // the person in front of them.
    const result = await setProfileCpfExempt({
      profileId: params.profileId,
      cpfExempt: formData.get("cpfExempt"),
    })
    // Copied out: React Router turns every Error in action data into
    // "Unexpected Server Error" in a production build.
    return result.success
      ? { success: true }
      : {
          success: false,
          errors: result.errors.map((error) => ({ message: error.message })),
        }
  }

  if (intent === "update-profile-admin-notes") {
    const result = await updateProfileAdminNotes(Object.fromEntries(formData))
    // Copied out as messages: the notes box shows them as they are.
    return result.success
      ? { success: true }
      : {
          success: false,
          errors: { _global: result.errors.map((error) => error.message) },
        }
  }

  return { success: false }
}

const ViewProfilePage = ({ loaderData }: Route.ComponentProps) => {
  const { profile, fullHistory, likert, canManagePayments } = loaderData

  if (!profile) return null

  return (
    <ParticipantDetail
      profile={profile}
      fullHistory={fullHistory}
      likert={likert}
      showPayments={canManagePayments}
    />
  )
}

export default ViewProfilePage
