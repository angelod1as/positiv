import { logger } from "~/lib/logger/logger.server"
import { zod } from "~/lib/helpers/zod"
import { postEventSurveyQuery } from "./post-event-survey-query"
import {
  type PostEventSurvey,
  postEventSurveySchema,
} from "./post-event-survey.schema"
import { createSanityClient } from "./sanity-client.server"

type PostEventSurveyClient = { fetch(query: string): Promise<unknown> }

// There is no copy of the survey in code: without a valid published survey
// there is nothing to ask, so the caller decides what to show instead.
export async function getPostEventSurvey(
  client: PostEventSurveyClient = createSanityClient(),
): Promise<PostEventSurvey | null> {
  const document = await client.fetch(postEventSurveyQuery)
  if (document === null || document === undefined) {
    logger.error("The post-event survey is not published")
    return null
  }

  const result = postEventSurveySchema.safeParse(document)
  if (result.success) return result.data
  logger.error("The post-event survey failed validation", {
    error: zod.prettifyError(result.error),
  })
  return null
}
