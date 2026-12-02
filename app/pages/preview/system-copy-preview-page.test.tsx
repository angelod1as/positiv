import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/cms/draft-mode.server", () => ({
  isDraftModeEnabled: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

import { isDraftModeEnabled } from "~/business/cms/draft-mode.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { likertAnswerSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import SystemCopyPreviewPage, { loader } from "./system-copy-preview-page"

type PageProps = Parameters<typeof SystemCopyPreviewPage>[0]
type LoaderArgs = Parameters<typeof loader>[0]

const systemCopy = {
  copy: {
    ...fallbackSystemCopy(likertAnswerSystemCopyPage),
    answerIntro: { format: "plain" as const, text: "Rascunho da introdução." },
  },
  live: null,
}

const runLoader = (slug: string) =>
  loader({
    request: new Request(`http://localhost/previa/textos/${slug}`),
    params: { slug },
  } as unknown as LoaderArgs)

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(isDraftModeEnabled).mockResolvedValue(true)
  vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
})

describe("SystemCopyPreviewPage loader", () => {
  it("hands the page's texts in draft mode", async () => {
    expect(await runLoader("likert-responder")).toEqual({
      slug: "likert-responder",
      systemCopy,
    })
    expect(loadSystemCopy).toHaveBeenCalledWith(
      likertAnswerSystemCopyPage,
      expect.any(Request),
    )
  })

  it("does not exist outside the Studio's draft mode", async () => {
    vi.mocked(isDraftModeEnabled).mockResolvedValue(false)

    await expect(runLoader("likert-responder")).rejects.toMatchObject({ status: 404 })
    expect(loadSystemCopy).not.toHaveBeenCalled()
  })

  it("does not exist for a page with no system copy", async () => {
    await expect(runLoader("nada")).rejects.toMatchObject({ status: 404 })
  })
})

describe("SystemCopyPreviewPage", () => {
  it("shows every text under its Studio title", () => {
    render(
      <MemoryRouter>
        <SystemCopyPreviewPage
          {...({ loaderData: { slug: "likert-responder", systemCopy } } as unknown as PageProps)}
        />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole("heading", { name: "Prévia de textos: Responder" }),
    ).toBeVisible()
    for (const field of Object.values(likertAnswerSystemCopyPage.fields)) {
      expect(screen.getByRole("heading", { name: field.title })).toBeVisible()
    }
    expect(screen.getByText("Rascunho da introdução.")).toBeVisible()
    expect(
      screen.getByText(likertAnswerSystemCopyPage.fallback.scaleChanged),
    ).toBeVisible()
    expect(
      screen.getByRole("link", { name: "Ver: Tela de responder" }),
    ).toHaveAttribute("href", "/previa/textos/likert-responder/tela")
  })
})
