import { useCallback } from "react"
import { redirect, useNavigate } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { likertScaleCache } from "~/business/cms/likert-scale-cache.server"
import { likertSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { canSeeLikert } from "~/business/profile/likert-answers.server"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { commitJson } from "~/components/forms/runtime/commit-json"
import type { Answers } from "~/components/forms/runtime/question.types"
import { LikertAnswer } from "~/components/pages/likert/likert-answer"
import { metaCopy } from "~/copy/meta"
import { logger } from "~/lib/logger/logger.server"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { CommitResult } from "~types/forms/commit.types"
import type { Route } from "./+types/likert-answer-page"

const {
  dash: {
    account: { ACCOUNT, LIKERT_COMMIT },
    events: { EVENT_RULES },
    participant: { MY_PARTIES },
  },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.likert.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile || !(await canSeeLikert(currentProfile))) {
    return redirect(ACCOUNT)
  }

  const eventId = new URL(request.url).searchParams.get("evento")
  assertUuidParams(eventId ?? undefined)

  // Sanity down on a cold start: the page says the scale is unavailable
  // instead of failing.
  const [scale, systemCopy] = await Promise.all([
    likertScaleCache.get().catch((error: unknown) => {
      logger.error("Could not load the Likert scale", {
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }),
    loadSystemCopy(likertSystemCopyPage, request),
  ])

  return {
    statements: scale?.statements ?? null,
    profileId: currentProfile.id,
    eventId,
    systemCopy,
  }
}

const LikertAnswerPage = ({ loaderData }: Route.ComponentProps) => {
  const { statements, profileId, eventId } = loaderData
  const navigate = useNavigate()
  const { copy: text, live } = useSystemCopy(
    likertSystemCopyPage,
    loaderData.systemCopy,
  )

  const commit = useCallback(
    async (answers: Answers): Promise<CommitResult> =>
      commitJson(LIKERT_COMMIT, answers, (pathname) => void navigate(pathname)),
    [navigate],
  )

  return (
    <>
      {live}
      <LikertAnswer
        statements={statements}
        profileId={profileId}
        eventId={eventId}
        text={text}
        commit={commit}
        onSent={() => {
          if (eventId) {
            void navigate(EVENT_RULES(eventId))
          } else {
            void navigate(MY_PARTIES, { state: { likertSent: true } })
          }
        }}
      />
    </>
  )
}

export default LikertAnswerPage
