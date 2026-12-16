import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderWithRouter as render, screen, within } from "~/test/test-utils"
import { SurveyResultsSection } from "./survey-results-section"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"

const overview = {
  attended: 12,
  respondents: [
    {
      profileId: "11111111-1111-4111-8111-111111111111",
      name: "Ana",
      submittedAt: new Date("2026-12-11T13:00:00.000Z"),
      discussCount: 2,
    },
    {
      profileId: "22222222-2222-4222-8222-222222222222",
      name: "Beatriz Lima",
      submittedAt: new Date("2026-12-12T13:00:00.000Z"),
      discussCount: 0,
    },
  ],
}

const renderSection = (
  props: Partial<Parameters<typeof SurveyResultsSection>[0]> = {},
) =>
  render(
    <SurveyResultsSection
      eventId={eventId}
      surveyUrl={`https://positiv.test/pesquisa/${eventId}`}
      surveyEnabled
      overview={overview}
      {...props}
    />,
  )

describe("SurveyResultsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("copies the survey link for the event's group", async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined)
    renderSection()

    await user.click(
      screen.getByRole("button", { name: "Copiar link da pesquisa" }),
    )

    expect(writeText).toHaveBeenCalledWith(
      `https://positiv.test/pesquisa/${eventId}`,
    )
    expect(toast.success).toHaveBeenCalledWith("Link da pesquisa copiado")
  })

  it("has no link to copy with the survey switched off, and says why", () => {
    renderSection({ surveyEnabled: false })

    expect(
      screen.queryByRole("button", { name: "Copiar link da pesquisa" }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(/A pesquisa está desligada nas configurações/),
    ).toBeInTheDocument()
  })

  it("says how many attended and how many answered", () => {
    renderSection()

    expect(screen.getByText("12 compareceram")).toBeInTheDocument()
    expect(screen.getByText("2 responderam")).toBeInTheDocument()
  })

  it("lists who answered, each opening their answers, and who has some to discuss", () => {
    renderSection()

    const items = within(
      screen.getByRole("list", { name: "Quem respondeu" }),
    ).getAllByRole("listitem")

    expect(items).toHaveLength(2)
    const [first, second] = items as [HTMLElement, HTMLElement]
    expect(within(first).getByRole("link", { name: "Ana" })).toHaveAttribute(
      "href",
      `/admin/eventos/${eventId}/pesquisa/11111111-1111-4111-8111-111111111111`,
    )
    expect(first).toHaveTextContent("2 para discutir")
    expect(second).not.toHaveTextContent("para discutir")
  })

  it("says nobody answered yet", () => {
    renderSection({ overview: { attended: 1, respondents: [] } })

    expect(screen.getByText("1 compareceu")).toBeInTheDocument()
    expect(screen.getByText("0 responderam")).toBeInTheDocument()
    expect(screen.getByText("Ninguém respondeu ainda.")).toBeInTheDocument()
  })
})
