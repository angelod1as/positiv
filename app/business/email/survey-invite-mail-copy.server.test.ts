import { describe, expect, it, vi } from "vitest"
import { baselineEmailTemplates } from "~/business/cms/email-templates.fixture"
import { emailTemplatesSchema } from "~/business/cms/email-templates.schema"
import { surveyInviteCopyFallback } from "./survey-invite-mail-copy"
import { loadSurveyInviteCopy } from "./survey-invite-mail-copy.server"

vi.mock("~/lib/logger/logger.server", () => ({
  logger: {
    error: vi.fn(),
    child() {
      return this
    },
  },
}))

const templates = emailTemplatesSchema.parse({
  ...baselineEmailTemplates,
  surveyInvite: {
    subject: "Assunto {{evento}}",
    heading: "Título",
    body: [
      {
        _type: "block",
        _key: "p0",
        style: "normal",
        markDefs: [],
        children: [
          { _type: "span", _key: "s0", text: "{{prazo}}", marks: ["strong"] },
        ],
      },
    ],
    cta: "Botão",
  },
})

describe("loadSurveyInviteCopy", () => {
  it("returns the copy the Editor set, serialised to inline HTML", async () => {
    const copy = await loadSurveyInviteCopy({ get: vi.fn(async () => templates) })

    expect(copy).toEqual({
      subject: "Assunto {{evento}}",
      heading: "Título",
      bodyParagraphs: ["<strong>{{prazo}}</strong>"],
      cta: "Botão",
    })
  })

  it("falls back to the code copy when the singleton does not have it", async () => {
    const { surveyInvite: _, ...withoutSurvey } = templates

    expect(
      await loadSurveyInviteCopy({ get: vi.fn(async () => withoutSurvey) }),
    ).toEqual(surveyInviteCopyFallback)
  })

  it("falls back to the code copy when the singleton is missing", async () => {
    expect(await loadSurveyInviteCopy({ get: vi.fn(async () => null) })).toEqual(
      surveyInviteCopyFallback,
    )
  })
})
