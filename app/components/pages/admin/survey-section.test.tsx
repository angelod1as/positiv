import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SurveySection } from "./survey-section"

const submit = vi.hoisted(() => vi.fn())

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useFetcher: () => ({ submit, state: "idle" }),
}))

const surveySwitch = () =>
  screen.getByRole("switch", { name: "Aberta para quem compareceu" })

describe("SurveySection", () => {
  beforeEach(() => {
    submit.mockClear()
  })

  it("is titled after the survey", () => {
    render(<SurveySection enabled={false} />)

    expect(
      screen.getByRole("heading", { name: "Pesquisa pós-festa" }),
    ).toBeInTheDocument()
  })

  it.each([true, false])("shows the switch as it is (%s)", (enabled) => {
    render(<SurveySection enabled={enabled} />)

    expect(surveySwitch().getAttribute("aria-checked")).toBe(String(enabled))
  })

  it.each([
    [false, "true"],
    [true, "false"],
  ])("when the switch is %s, flips it to %s", async (enabled, next) => {
    render(<SurveySection enabled={enabled} />)

    await userEvent.click(surveySwitch())

    expect(submit).toHaveBeenCalledWith(
      { intent: "set-survey", enabled: next },
      { method: "POST" },
    )
  })
})
