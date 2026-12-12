import { beforeEach, describe, expect, it, vi } from "vitest"
import { formatSurveyInviteMail } from "./format-survey-invite-mail.server"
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
vi.mock("./survey-invite-mail-copy.server", () => ({
  loadSurveyInviteCopy: vi.fn(),
}))

const input = {
  displayName: "Ana",
  eventTitle: "Jazz & Blues",
  eventEmoji: "🎷",
  surveyUrl: "https://www.positivparty.com/pesquisa/abc",
  expiresAt: "2026-12-17T14:00:00.000Z",
}

beforeEach(() => {
  vi.mocked(loadSurveyInviteCopy).mockResolvedValue({
    ...surveyInviteCopyFallback,
    subject: "Como foi a {{evento}}?",
    bodyParagraphs: ["Oi {{nome}}!"],
  })
})

describe("formatSurveyInviteMail", () => {
  it("builds a plain subject from the copy, with the event in it", async () => {
    const { subject } = await formatSurveyInviteMail(input)

    expect(subject).toBe("Como foi a 🎷 Jazz & Blues?")
  })

  it("leaves the emoji out of the subject when the event has none", async () => {
    const { subject } = await formatSurveyInviteMail({ ...input, eventEmoji: null })

    expect(subject).toBe("Como foi a Jazz & Blues?")
  })

  it("renders the html body from the copy and a plain-text part", async () => {
    const { html, text } = await formatSurveyInviteMail(input)

    expect(html).toContain("Oi Ana!")
    expect(text).toContain("Oi Ana!")
  })

  it("falls back to the code copy when the CMS copy fails to render", async () => {
    vi.mocked(loadSurveyInviteCopy).mockResolvedValueOnce({
      ...surveyInviteCopyFallback,
      bodyParagraphs: ["Oi {{boleto}}!"],
    })

    const { html } = await formatSurveyInviteMail(input)

    expect(html).not.toContain("boleto")
    expect(html).toContain("17/12/2026")
  })
})
