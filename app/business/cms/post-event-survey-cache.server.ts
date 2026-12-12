import { createContentCache } from "./content-cache.server"
import { getPostEventSurvey } from "./post-event-survey-source.server"

export const postEventSurveyCache = createContentCache({
  name: "Post-event survey",
  load: () => getPostEventSurvey(),
})
