import type { ActionFunctionArgs } from "react-router"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { setSurveyAnswerDiscuss } from "~/business/survey/survey-results.server"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { zod } from "~/lib/helpers/zod"
import { readFormData } from "~/lib/request/read-form-data.server"

const discussSchema = zod.object({
  profileId: zod.string().uuid(),
  answerId: zod.string().uuid(),
  discuss: zod.enum(["true", "false"]),
})

/**
 * Marks or unmarks one survey answer to discuss. A route of its own, so the
 * same button works wherever the event's results show the answer.
 */
export async function action({ request, params }: ActionFunctionArgs) {
  assertUuidParams(params.id)

  const { currentProfile } = await getAdminContext(request, params)

  const parsed = discussSchema.safeParse(
    Object.fromEntries(await readFormData(request)),
  )
  if (!parsed.success || !params.id) return { ok: false }

  const ok = await setSurveyAnswerDiscuss(
    {
      eventId: params.id,
      profileId: parsed.data.profileId,
      answerId: parsed.data.answerId,
      discuss: parsed.data.discuss === "true",
    },
    currentProfile,
  )

  return { ok }
}
