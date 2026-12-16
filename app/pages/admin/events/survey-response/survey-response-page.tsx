import { redirectWithError } from "remix-toast"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { getAdminEventById } from "~/business/event/event.server"
import {
  getSurveyResponse,
  setSurveyAnswerDiscuss,
} from "~/business/survey/survey-results.server"
import { SurveyResponse } from "~/components/pages/admin/events/survey-response"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { zod } from "~/lib/helpers/zod"
import paths from "~/lib/paths"
import { readFormData } from "~/lib/request/read-form-data.server"
import type { Route } from "./+types/survey-response-page"

const {
  admin: {
    events: { ADMIN_EVENT_SURVEY },
  },
} = paths

export const handle: AdminHandle<Route.ComponentProps["loaderData"]> = {
  trail: (data) =>
    data
      ? adminTrail.eventSurveyResponse({
          eventId: data.eventId,
          eventTitle: data.eventTitle,
          name: data.response.name,
        })
      : adminTrail.section("events"),
}

export function meta({ loaderData }: Route.MetaArgs) {
  return adminMeta(handle.trail(loaderData))
}

export async function loader({ request, params }: Route.LoaderArgs) {
  assertUuidParams(params.eventId, params.profileId)

  const { eventId, profileId } = params
  const { currentProfile } = await getAdminContext(request, params)

  const [event, response] = await Promise.all([
    getAdminEventById({ eventId }),
    getSurveyResponse(eventId, profileId, currentProfile),
  ])

  if (!response) {
    throw await redirectWithError(
      ADMIN_EVENT_SURVEY(eventId),
      adminSurveyCopy.response.notFound,
    )
  }

  return {
    eventId,
    eventTitle: event.success ? event.data.title : null,
    response,
  }
}

const discussSchema = zod.object({
  intent: zod.literal("discuss"),
  answerId: zod.string().uuid(),
  discuss: zod.enum(["true", "false"]),
})

export async function action({ request, params }: Route.ActionArgs) {
  assertUuidParams(params.eventId, params.profileId)

  const { currentProfile } = await getAdminContext(request, params)

  const parsed = discussSchema.safeParse(
    Object.fromEntries(await readFormData(request)),
  )
  if (!parsed.success) return { ok: false }

  const ok = await setSurveyAnswerDiscuss(
    {
      eventId: params.eventId,
      profileId: params.profileId,
      answerId: parsed.data.answerId,
      discuss: parsed.data.discuss === "true",
    },
    currentProfile,
  )

  return { ok }
}

const SurveyResponsePage = ({ loaderData }: Route.ComponentProps) => (
  <SurveyResponse
    eventId={loaderData.eventId}
    response={loaderData.response}
  />
)

export default SurveyResponsePage
