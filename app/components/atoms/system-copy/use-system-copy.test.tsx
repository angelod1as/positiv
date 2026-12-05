import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { fallbackSystemCopy, systemCopyQuery } from "~/business/cms/system-copy"
import { likertSystemCopyPage } from "~/business/cms/system-copy-pages"
import type { LoadedSystemCopy } from "~/business/cms/system-copy.server"
import { useSystemCopy } from "./use-system-copy"

const liveData = vi.hoisted(() => ({ current: {} as unknown }))

vi.mock("~/business/cms/live-loader", () => ({
  useQuery: () => ({ data: liveData.current }),
}))

const page = likertSystemCopyPage
type Loaded = LoadedSystemCopy<keyof typeof page.fallback>

const Probe = ({ loaded }: { loaded: Loaded }) => {
  const { copy, live } = useSystemCopy(page, loaded)
  return (
    <>
      {live}
      <p>{copy.historyIntro.format === "plain" ? copy.historyIntro.text : ""}</p>
    </>
  )
}

describe("useSystemCopy", () => {
  it("uses the loaded copy and renders nothing live outside draft mode", () => {
    render(<Probe loaded={{ copy: fallbackSystemCopy(page), live: null }} />)

    expect(screen.getByText(page.fallback.historyIntro)).toBeInTheDocument()
  })

  it("follows the live draft as the Editor types", async () => {
    liveData.current = { ...page.fallback, historyIntro: "Editado agora." }

    render(
      <Probe
        loaded={{
          copy: fallbackSystemCopy(page),
          live: {
            initial: { data: page.fallback, sourceMap: undefined },
            query: systemCopyQuery(page),
            params: {},
            clientConfig: { apiVersion: "x", studioUrl: "https://studio.test" },
          },
        }}
      />,
    )

    expect(await screen.findByText("Editado agora.")).toBeInTheDocument()
  })

  it("shows the code text for a draft field left blank", async () => {
    liveData.current = { ...page.fallback, historyIntro: "" }

    render(
      <Probe
        loaded={{
          copy: {
            ...fallbackSystemCopy(page),
            historyIntro: { format: "plain", text: "Último bom." },
          },
          live: {
            initial: { data: page.fallback, sourceMap: undefined },
            query: systemCopyQuery(page),
            params: {},
            clientConfig: { apiVersion: "x", studioUrl: "https://studio.test" },
          },
        }}
      />,
    )

    expect(await screen.findByText(page.fallback.historyIntro)).toBeInTheDocument()
  })
})
