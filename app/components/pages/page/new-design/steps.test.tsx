import type {
  ContentSourceMap,
  InitializedStegaConfig,
} from "@sanity/client/stega"
import { stegaClean, stegaEncodeSourceMap } from "@sanity/client/stega"
import { describe, expect, it } from "vitest"
import {
  type PageSection,
  pageSectionDocumentSchema,
} from "~/business/cms/page.schema"
import { paragraph, sections } from "~/test/page-documents"
import { renderWithRouter, screen, within } from "~/test/test-utils"
import { Steps } from "./steps"

type Content = Extract<PageSection, { _type: "sideBySide" }>

const step = (key: string, title: string) => ({
  ...sections.callout,
  _key: key,
  emoji: undefined,
  title,
  body: paragraph(`Corpo de ${title}`),
})

const sideBySide = (fields: Record<string, unknown> = {}) => {
  const parsed = pageSectionDocumentSchema.parse({
    ...sections.sideBySide,
    ...fields,
  })
  if (parsed._type !== "sideBySide") throw new Error("Not a sideBySide")
  return parsed satisfies Content
}

// A title as the Presentation preview delivers it, with stega's invisible
// characters appended.
const asInPreview = (value: string) => {
  const sourceMap: ContentSourceMap = {
    documents: [{ _id: "page-home", _type: "page" }],
    paths: ["$['sections'][0]['items'][0]['title']"],
    mappings: {
      "$['v']": {
        type: "value",
        source: { type: "documentValue", document: 0, path: 0 },
      },
    },
  }
  const config = {
    enabled: true,
    studioUrl: "https://positiv.sanity.studio",
    filter: () => true,
  } as unknown as InitializedStegaConfig
  return (stegaEncodeSourceMap({ v: value }, sourceMap, config) as { v: string })
    .v
}

describe("Steps", () => {
  it("renders the Editor's title over an ordered list of steps", () => {
    renderWithRouter(
      <Steps
        content={sideBySide({
          title: "Como faço para ir?",
          items: [step("a", "1. Cadastre-se"), step("b", "2. Inscreva-se")],
        })}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "Como faço para ir?" }),
    ).toBeInTheDocument()
    const steps = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(steps).toHaveLength(2)
    expect(within(steps[0]).getByText("Corpo de 1. Cadastre-se")).toBeInTheDocument()
  })

  it("moves a title's leading number onto the texture square", () => {
    renderWithRouter(
      <Steps content={sideBySide({ items: [step("a", "4. Aprovação"), step("b", "5. Grupo")] })} />,
    )

    const heading = screen.getByRole("heading", { name: "4 Aprovação" })
    expect(within(heading).getByTestId("step-number")).toHaveTextContent("4")
  })

  it("draws the number's square on the texture as the Malha mock does, with no dark shade", () => {
    renderWithRouter(
      <Steps content={sideBySide({ items: [step("a", "4. Aprovação"), step("b", "5. Grupo")] })} />,
    )

    const [square] = screen.getAllByTestId("step-number")
    const texture = square.querySelector(".bg-malha")
    expect(texture).toHaveClass("saturate-130", "brightness-104")
    expect(texture).toHaveAttribute("aria-hidden")
    expect(square).not.toHaveClass("bg-malha-dim")
  })

  it("leaves a title without a number whole, with no square", () => {
    renderWithRouter(
      <Steps content={sideBySide({ items: [step("a", "Ingresso"), step("b", "Bebidas")] })} />,
    )

    expect(screen.getByRole("heading", { name: "Ingresso" })).toBeInTheDocument()
    expect(screen.queryByTestId("step-number")).not.toBeInTheDocument()
  })

  it("finds the number in the Presentation preview too", () => {
    const title = asInPreview("3. Bate-papo")
    expect(title).not.toBe(stegaClean(title))

    renderWithRouter(
      <Steps content={sideBySide({ items: [step("a", title), step("b", "Bebidas")] })} />,
    )

    expect(screen.getByTestId("step-number")).toHaveTextContent("3")
    const [heading] = screen.getAllByRole("heading", { level: 3 })
    expect(stegaClean(heading.textContent)).toBe("3 Bate-papo")
  })

  it("titles each step as a Section of its own when the list has no title", () => {
    renderWithRouter(
      <Steps
        content={sideBySide({ title: undefined, items: [step("a", "5. Grupo"), step("b", "6. Aproveite!")] })}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "5 Grupo" }),
    ).toBeInTheDocument()
  })
})
