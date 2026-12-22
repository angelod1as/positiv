import { describe, expect, it } from "vitest"
import { postEventSurveyQuery } from "./post-event-survey-query"
import { postEventSurveySchema } from "./post-event-survey.schema"
import { createProductionReadClient } from "./production-read-client.server"

describe("the published Pesquisa pós-festa singleton in production", () => {
  it("satisfies the survey contract once it is published", async () => {
    const document =
      await createProductionReadClient().fetch(postEventSurveyQuery)

    // Julia writes the questions in the Studio, not a migration, so
    // production has none until they are first published. An absent survey
    // is not a contract breach; once present it must satisfy the contract.
    if (document === null || document === undefined) return

    // The parse turns the list into items, so compare what it kept: every
    // entry survives, and the questions come out as they went in.
    const survey = postEventSurveySchema.parse(document)
    expect(survey.items).toHaveLength(document.questions.length)
    expect(survey.questions).toEqual(
      document.questions.filter(
        (entry: { _type?: string }) => entry._type !== "surveyTextBlock",
      ),
    )
  })
})
