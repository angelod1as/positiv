import type { ActionFunctionArgs } from "react-router"
import { redirect, useLoaderData } from "react-router"
import { redirectWithError } from "remix-toast"
import { getAdminContext } from "~/business/auth/admin-context.server"
import {
  findProfileIdForAdminLookup,
  getAllProfiles,
  updateProfileAdminNotes,
} from "~/business/profile/profiles.server"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { syncVeteransListmonkList } from "~/business/newsletter/veterans-list.server"
import { AllParticipantsTable } from "~/components/organisms/tables/admin/all-participants-table"
import { SyncVeteransListButton } from "~/components/pages/admin/participants/sync-veterans-list-button"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import { logger } from "~/lib/logger/logger.server"
import paths from "~/lib/paths"
import type { Route } from "./+types/participants-page"
import { readFormData } from "~/lib/request/read-form-data.server"

const {
  admin: { ADMIN_DASHBOARD, ADMIN_PARTICIPANTS, ADMIN_VIEW_PARTICIPANT },
} = paths

export const handle: AdminHandle = {
  trail: () => adminTrail.section("profiles"),
}

export function meta({}: Route.MetaArgs) {
  return adminMeta(handle.trail(undefined))
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getAdminContext(request, params)

  const lookup = new URL(request.url).searchParams.get("perfil")?.trim()
  if (lookup) {
    const found = await findProfileIdForAdminLookup({ query: lookup })
    if (!found.success) {
      return redirectWithError(
        ADMIN_PARTICIPANTS,
        adminParticipantsCopy.list.openProfileFailed,
      )
    }
    if (found.data) {
      return redirect(ADMIN_VIEW_PARTICIPANT(found.data))
    }
    return redirectWithError(
      ADMIN_PARTICIPANTS,
      adminParticipantsCopy.list.openProfileNotFound(lookup),
    )
  }

  const result = await getAllProfiles()
  if (!result.success) {
    return redirectWithError(
      ADMIN_DASHBOARD,
      adminParticipantsCopy.list.loadFailed,
    )
  }
  return {
    profiles: result.data,
    canManageNewsletter: can(currentProfile, PERMISSIONS.NEWSLETTER_MANAGE),
  }
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { currentProfile } = await getAdminContext(request, params)

  const formData = await readFormData(request)
  const intent = formData.get("intent")

  if (intent === "update-profile-admin-notes") {
    const result = await updateProfileAdminNotes(Object.fromEntries(formData))
    // Copied out as messages: React Router turns every Error in action data
    // into "Unexpected Server Error" in a production build.
    return result.success
      ? result
      : {
          success: false,
          errors: result.errors.map((error) => ({ message: error.message })),
        }
  }

  if (intent === "sync-veterans-list") {
    if (!can(currentProfile, PERMISSIONS.NEWSLETTER_MANAGE)) {
      return { intent, error: adminParticipantsCopy.veteransSync.forbidden }
    }
    const result = await syncVeteransListmonkList()
    if (!result.success) {
      logger.error("Failed to sync the Veterans Listmonk list", {
        errors: result.errors,
      })
      return { intent, error: adminParticipantsCopy.veteransSync.failed }
    }
    return { intent, result: result.data }
  }

  return null
}

const ParticipantsPage = () => {
  const { profiles, canManageNewsletter } = useLoaderData<typeof loader>()

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <h1 className="text-2xl font-bold">
          {adminParticipantsCopy.list.title}
        </h1>
        {canManageNewsletter && <SyncVeteransListButton />}
      </div>
      <AllParticipantsTable profiles={profiles} />
    </>
  )
}

export default ParticipantsPage
