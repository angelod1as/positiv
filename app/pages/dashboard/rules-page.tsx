import { recordRulesVisit } from "~/business/application/record-rules-visit.server"
import { getUserContext } from "~/business/auth/auth.server"
import { loadRules } from "~/business/cms/load-rules.server"
import { rulesSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { RulesAndAgreements } from "~/components/pages/rules/rules-and-agreements"
import { metaCopy } from "~/copy/meta"
import { createMetaArray } from "~/lib/helpers/meta"
import { zod } from "~/lib/helpers/zod"
import { logger } from "~/lib/logger/logger.server"
import type { Route } from "./+types/rules-page"

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.rules.title)
}

const partyId = zod.string().uuid()

// WEB-179: the link the team pastes in a party's WhatsApp group names the
// party, so the first visit of one of its participants is recorded. The private
// guard has already sent anyone signed out through the login with this link as
// the way back. A visit that cannot be recorded still shows the Rules.
async function recordVisitFromLink(request: Request, params: Route.LoaderArgs["params"]) {
  const festa = partyId.safeParse(new URL(request.url).searchParams.get("festa"))
  if (!festa.success) return

  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile) return

  try {
    await recordRulesVisit({
      profileId: currentProfile.id,
      eventId: festa.data,
    })
  } catch (error) {
    logger.error("Failed to record the rules visit", { error })
  }
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const [rules, systemCopy] = await Promise.all([
    loadRules(),
    loadSystemCopy(rulesSystemCopyPage, request),
    recordVisitFromLink(request, params),
  ])
  return { rules, systemCopy }
}

const RulesPage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    rulesSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <>
      {live}
      <RulesAndAgreements rules={loaderData.rules} text={text} />
    </>
  )
}

export default RulesPage
