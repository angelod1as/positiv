import { redirect } from "react-router"
import { getContext } from "~/business/auth/auth.server"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { findValidInviteByToken } from "~/business/event/event-invite.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { Link } from "~/components/atoms/link/link"
import { inviteCopy } from "~/copy/events"
import { metaCopy } from "~/copy/meta"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/invite-page"

const {
  auth: { LOGIN },
  dash: {
    DASHBOARD,
    events: { EVENT_RULES },
  },
  root: { INVITE },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.dashboard.title)
}

/**
 * Public on purpose: the person arrives from a link somebody sent them, and
 * more often than not they are signed out. The token names an (event, profile)
 * pair and nothing else -- the profile is what authorizes, so a link handed to
 * the wrong person opens nothing and gives nothing away.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const token = params.token
  if (!token) return redirect(DASHBOARD)

  const { currentProfile } = await getContext(request, params)

  if (!currentProfile) {
    const destination = encodeURIComponent(INVITE(token))
    return redirect(`${LOGIN}?redirect_to=${destination}`)
  }

  const invite = await findValidInviteByToken(token)

  const refused = async (outcome: "invalid" | "wrong-person") => ({
    outcome,
    systemCopy: await loadSystemCopy(dashboardSystemCopyPage, request),
  })

  if (!invite) return refused("invalid")

  if (invite.profile_id !== currentProfile.id) return refused("wrong-person")

  return redirect(EVENT_RULES(invite.event_id))
}

const InvitePage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    dashboardSystemCopyPage,
    loaderData.systemCopy,
  )
  const wrongPerson = loaderData.outcome === "wrong-person"

  return (
    <div className="flex flex-col gap-4 my-12">
      {live}
      <h1>
        <SystemCopy
          inline
          value={
            wrongPerson ? text.inviteWrongPersonTitle : text.inviteInvalidTitle
          }
        />
      </h1>
      <SystemCopy
        value={wrongPerson ? text.inviteWrongPerson : text.inviteInvalid}
      />
      <Link to={DASHBOARD}>{inviteCopy.backToDashboard}</Link>
    </div>
  )
}

export default InvitePage
