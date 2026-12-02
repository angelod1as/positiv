import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

const navigate = vi.fn()

vi.mock("~/business/cms/draft-mode.server", () => ({
  isDraftModeEnabled: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

vi.mock("~/business/cms/likert-scale-cache.server", () => ({
  likertScaleCache: { get: vi.fn() },
}))

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>()
  return { ...actual, useNavigate: () => navigate }
})

import { isDraftModeEnabled } from "~/business/cms/draft-mode.server"
import { likertScaleCache } from "~/business/cms/likert-scale-cache.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { likertAnswerSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import LikertAnswerPreviewPage, { loader } from "./likert-answer-preview-page"

type PageProps = Parameters<typeof LikertAnswerPreviewPage>[0]
type LoaderArgs = Parameters<typeof loader>[0]

const statements = [{ key: "ciume", text: "Sinto ciúme e tudo bem." }]

const systemCopy = {
  copy: {
    ...fallbackSystemCopy(likertAnswerSystemCopyPage),
    answerIntro: {
      format: "plain" as const,
      text: "As perguntas estão em ordem aleatória.",
    },
  },
  live: null,
}

const runLoader = () =>
  loader({
    request: new Request("http://localhost/previa/textos/likert-responder/tela"),
    params: {},
  } as unknown as LoaderArgs)

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.mocked(isDraftModeEnabled).mockResolvedValue(true)
  vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
  vi.mocked(likertScaleCache.get).mockResolvedValue({ statements })
})

describe("LikertAnswerPreviewPage loader", () => {
  it("hands the published statements and the draft texts, with no one signed in", async () => {
    expect(await runLoader()).toEqual({ statements, systemCopy })
  })

  it("does not exist outside the Studio's draft mode", async () => {
    vi.mocked(isDraftModeEnabled).mockResolvedValue(false)

    await expect(runLoader()).rejects.toMatchObject({ status: 404 })
  })
})

describe("LikertAnswerPreviewPage", () => {
  it("shows the real answer screen with the draft texts and saves nothing", async () => {
    const user = userEvent.setup()
    const fetch = vi.spyOn(globalThis, "fetch")

    render(
      <MemoryRouter>
        <LikertAnswerPreviewPage
          {...({ loaderData: { statements, systemCopy } } as PageProps)}
        />
      </MemoryRouter>,
    )

    expect(
      screen.getByText(
        "Prévia com uma participante de exemplo: nada do que você responder aqui é salvo.",
      ),
    ).toBeVisible()
    expect(
      await screen.findByText("As perguntas estão em ordem aleatória."),
    ).toBeVisible()

    await user.click(await screen.findByRole("radio", { name: "Concordo" }))
    await user.click(screen.getByRole("button", { name: "Continuar" }))
    await screen.findByRole("heading", { name: "Revise suas respostas" })
    await user.click(
      screen.getAllByRole("button", { name: "Confirmar e enviar" })[0],
    )

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/previa/textos/likert-historico"),
    )
    expect(fetch).not.toHaveBeenCalled()
  })
})
