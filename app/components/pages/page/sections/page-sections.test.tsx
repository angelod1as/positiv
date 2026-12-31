import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { portableTextSchema } from "~/business/cms/content.schema"
import {
  type PageSection,
  pageSectionDocumentSchema,
} from "~/business/cms/page.schema"
import { homepageCopy } from "~/copy/homepage"
import { analyticsOptOutCopy } from "~/copy/privacy"
import { paragraph, sections } from "~/test/page-documents"
import { pageFixture } from "~/test/pages-snapshot-fixture"
import { rulesFixture } from "~/test/rules-documents"
import { renderWithRouter, screen, waitFor } from "~/test/test-utils"
import type { Event } from "~types/database/entities.types"
import { PageSections } from "./page-sections"

const { mockTrack, mockNewDesign } = vi.hoisted(() => ({
  mockTrack: vi.fn(),
  mockNewDesign: vi.fn(() => false),
}))

vi.mock("~/lib/hooks/use-analytics", () => ({
  useAnalytics: () => ({ track: mockTrack }),
}))

vi.mock("~/lib/hooks/use-new-design", () => ({
  useNewDesign: mockNewDesign,
}))

const event = {
  id: "event-1",
  title: "Encontro de primavera",
  emoji: "🌸",
  time_event_start: "2026-12-25T20:00:00-03:00",
  time_event_end: "2026-12-26T04:00:00-03:00",
  time_application_start: "2026-12-01T10:00:00-03:00",
  time_group_start: null,
  time_group_end: null,
  time_payment_start: null,
  time_payment_end: null,
  location: "São Paulo",
  ticket_price: null,
  event_status: "Registration Open",
  event_type: "regular",
  auto_publish: false,
  created_at: "2026-01-01T00:00:00Z",
  total_spots: null,
  listmonk_list_id: null,
  listmonk_list_synced_at: null,
} satisfies Event

type Page = Awaited<ReturnType<typeof pageFixture>>

const sectionTitles = (page: Page) =>
  page.sections.flatMap((section) =>
    "title" in section && section.title && section._type !== "nextEvents"
      ? [section.title]
      : [],
  )

const renderedSectionTitles = (page: Page) => {
  const titles = sectionTitles(page)
  return screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent ?? "")
    .filter((text) => titles.includes(text))
}

describe("PageSections", () => {
  it("renders the Sections in the order the Editor placed them", async () => {
    const page = await pageFixture("/")

    renderWithRouter(
      <PageSections
        page={page.address}
        sections={page.sections}
        events={Promise.resolve([])}
        isLoggedIn={false}
      />,
    )

    await waitFor(() => {
      expect(screen.queryByTestId("homepage-next-events-skeleton")).toBeNull()
    })
    expect(renderedSectionTitles(page)).toEqual(sectionTitles(page))
    expect(
      screen.getByRole("img", {
        name: "Imagem de exemplo do ambiente de desenvolvimento",
      }),
    ).toBeInTheDocument()
  })

  it("renders a Regras Privadas Section from the rules the loader read", () => {
    const rulesSection = pageSectionDocumentSchema.parse({
      ...sections.rulesSection,
      part: "privateRules",
      rules: null,
    })
    if (rulesSection._type !== "rulesSection") throw new Error("Not rules")

    renderWithRouter(
      <PageSections
        page="/regras-e-acordos"
        sections={[rulesSection]}
        events={undefined}
        isLoggedIn
        privateRules={rulesFixture.privateRules}
      />,
    )

    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "🥡 A Positiv não é marmitaria 🥡",
      }),
    ).toBeInTheDocument()
  })

  it("renders a Stats Section", () => {
    const statsSection = pageSectionDocumentSchema.parse(sections.statsSection)
    if (statsSection._type !== "statsSection") throw new Error("Not stats")

    renderWithRouter(
      <PageSections
        page="/relatorio/2026"
        sections={[statsSection]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "O ano em números" }),
    ).toBeInTheDocument()
  })

  it.each([
    ["a Callout", sections.callout, "Inscrições abertas"],
    ["a Lado-a-lado", sections.sideBySide, "Antes de ir"],
  ])("renders %s", (_, section, heading) => {
    const parsed = pageSectionDocumentSchema.parse(section)
    if (parsed._type !== "callout" && parsed._type !== "sideBySide") {
      throw new Error("Not a callout")
    }

    renderWithRouter(
      <PageSections
        page="/exemplo"
        sections={[parsed]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: heading }),
    ).toBeInTheDocument()
  })

  it("tightens the gap only between Callouts that follow each other", () => {
    const parse = (key: string) => {
      const parsed = pageSectionDocumentSchema.parse({
        ...sections.callout,
        _key: key,
      })
      if (parsed._type !== "callout") throw new Error("Not a callout")
      return parsed
    }
    const stats = pageSectionDocumentSchema.parse(sections.statsSection)
    if (stats._type !== "statsSection") throw new Error("Not stats")
    const sideBySide = pageSectionDocumentSchema.parse(sections.sideBySide)
    if (sideBySide._type !== "sideBySide") throw new Error("Not sideBySide")

    renderWithRouter(
      <PageSections
        page="/exemplo"
        sections={[
          parse("a"),
          parse("b"),
          stats,
          parse("c"),
          sideBySide,
          parse("d"),
        ]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      screen
        .getAllByRole("note")
        .map((note) => note.closest("section")?.classList.contains("pt-0")),
    ).toEqual([false, true, false, false, false, false])
  })

  it("pulls a Lado-a-lado up to the one before it", () => {
    const parse = (key: string, title: string | null) => {
      const parsed = pageSectionDocumentSchema.parse({
        ...sections.sideBySide,
        _key: key,
        title,
      })
      if (parsed._type !== "sideBySide") throw new Error("Not sideBySide")
      return parsed
    }
    const stats = pageSectionDocumentSchema.parse(sections.statsSection)
    if (stats._type !== "statsSection") throw new Error("Not stats")

    const { container } = renderWithRouter(
      <PageSections
        page="/exemplo"
        sections={[
          parse("a", "Antes de ir"),
          parse("b", null),
          parse("c", "Depois"),
          stats,
          parse("d", null),
        ]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    const sideBySides = [...container.querySelectorAll("section")].filter(
      (section) => section.querySelector("ul [role=note]"),
    )
    expect(
      sideBySides.map((section) => [
        section.classList.contains("pt-0"),
        section.classList.contains("-mt-4"),
      ]),
    ).toEqual([
      [false, false],
      [true, true],
      [true, false],
      [false, false],
    ])
  })

  it("sits Numbers and Charts right under the text that opens them", () => {
    const parse = (section: Record<string, unknown>, key: string) => {
      const parsed = pageSectionDocumentSchema.parse({ ...section, _key: key })
      if (
        parsed._type !== "richTextSection" &&
        parsed._type !== "statsSection" &&
        parsed._type !== "chartSection"
      ) {
        throw new Error("Not text, numbers or a chart")
      }
      return parsed
    }

    const { container } = renderWithRouter(
      <PageSections
        page="/relatorio/2026"
        sections={[
          parse(sections.richTextSection, "a"),
          parse(sections.statsSection, "b"),
          parse(sections.chartSection, "c"),
          parse(sections.richTextSection, "d"),
          parse(sections.chartSection, "e"),
          parse(sections.statsSection, "f"),
        ]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      [...container.querySelectorAll("section")].map((section) =>
        section.classList.contains("pt-0"),
      ),
    ).toEqual([false, true, false, false, true, false])
  })

  it("renders a Chart Section", () => {
    const chartSection = pageSectionDocumentSchema.parse(sections.chartSection)
    if (chartSection._type !== "chartSection") throw new Error("Not a chart")

    renderWithRouter(
      <PageSections
        page="/relatorio/2026"
        sections={[chartSection]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "Festas por ano" }),
    ).toBeInTheDocument()
  })

  it("renders a Vídeo Section", () => {
    const videoSection = pageSectionDocumentSchema.parse(sections.videoSection)
    if (videoSection._type !== "videoSection") throw new Error("Not a video")

    renderWithRouter(
      <PageSections
        page="/"
        sections={[videoSection]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(screen.getByTitle("Vídeo de apresentação")).toHaveAttribute(
      "src",
      "https://www.youtube.com/embed/WIveBynr7Yc",
    )
  })

  it("renders the System Component an Editor picked", () => {
    const systemComponent = pageSectionDocumentSchema.parse(
      sections.systemComponent,
    )
    if (systemComponent._type !== "systemComponent") {
      throw new Error("Not a System Component")
    }

    renderWithRouter(
      <PageSections
        page="/privacidade"
        sections={[systemComponent]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      screen.getByRole("button", { name: analyticsOptOutCopy.optOut }),
    ).toBeInTheDocument()
  })

  it("shows the coming-soon notice when no events are open", async () => {
    const page = await pageFixture("/")

    renderWithRouter(
      <PageSections
        page={page.address}
        sections={page.sections}
        events={Promise.resolve([])}
        isLoggedIn={false}
      />,
    )

    expect(
      await screen.findByText(homepageCopy.nextEvents.empty),
    ).toBeInTheDocument()
  })

  it("hides the Next Events Section when the events fail to load", async () => {
    const page = await pageFixture("/")

    renderWithRouter(
      <PageSections
        page={page.address}
        sections={page.sections}
        events={Promise.resolve(undefined)}
        isLoggedIn={false}
      />,
    )

    await waitFor(() => {
      expect(screen.queryByTestId("homepage-next-events-skeleton")).toBeNull()
    })
    expect(screen.queryByText(homepageCopy.nextEvents.empty)).toBeNull()
    expect(
      screen.queryByRole("heading", { level: 2, name: "Próximos eventos" }),
    ).toBeNull()
  })

  it("streams the Next Events into their Section", async () => {
    const page = await pageFixture("/")

    renderWithRouter(
      <PageSections
        page={page.address}
        sections={page.sections}
        events={Promise.resolve([event])}
        isLoggedIn={false}
      />,
    )

    expect(await screen.findByText(event.title)).toBeInTheDocument()
  })

  it("renders a Page without Next Events and without events to stream", async () => {
    const page = await pageFixture("/sobre/equipe")

    renderWithRouter(
      <PageSections
        page={page.address}
        sections={page.sections}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(renderedSectionTitles(page)).toEqual(sectionTitles(page))
  })

  it("renders a placeholder in place of an incomplete Section, keeping the valid ones", async () => {
    const page = await pageFixture("/sobre/equipe")

    renderWithRouter(
      <PageSections
        page={page.address}
        sections={[
          { _type: "placeholder", _key: "broken", missing: ["title"] },
          ...page.sections,
        ]}
        events={undefined}
        isLoggedIn={false}
      />,
    )

    expect(
      screen.getByText("Seção incompleta: falta o título"),
    ).toBeInTheDocument()
    expect(renderedSectionTitles(page)).toEqual(sectionTitles(page))
  })

  describe("under the new design", () => {
    beforeEach(() => {
      mockNewDesign.mockReturnValue(true)
    })

    afterEach(() => {
      mockNewDesign.mockReturnValue(false)
    })

    it("draws the homepage's Sections in the new design, in the Editor's order", async () => {
      const page = await pageFixture("/")

      renderWithRouter(
        <PageSections
          page={page.address}
          sections={page.sections}
          events={Promise.resolve([event])}
          isLoggedIn={false}
        />,
      )

      expect(await screen.findByTestId("event-date")).toBeInTheDocument()
      expect(renderedSectionTitles(page)).toEqual(sectionTitles(page))
      expect(screen.getAllByRole("figure").length).toBeGreaterThan(0)
    })

    it("draws every kind of Section in the new design, none in today's look", async () => {
      const page = await pageFixture("/pagina-de-teste")

      const { container } = renderWithRouter(
        <PageSections
          page={page.address}
          sections={page.sections}
          events={Promise.resolve([event])}
          isLoggedIn={false}
          privateRules={rulesFixture.privateRules}
        />,
      )

      expect(await screen.findByTestId("event-date")).toBeInTheDocument()
      expect(renderedSectionTitles(page)).toEqual(sectionTitles(page))
      const drawn = [...container.querySelectorAll("section")]
      expect(drawn.length).toBeGreaterThan(0)
      for (const section of drawn) {
        expect(section).toHaveClass("bg-bg", "py-section")
      }
    })

    it("draws a Lado-a-lado as steps", () => {
      const parsed = pageSectionDocumentSchema.parse(sections.sideBySide)
      if (parsed._type !== "sideBySide") throw new Error("Not a sideBySide")

      renderWithRouter(
        <PageSections
          page="/"
          sections={[parsed]}
          events={undefined}
          isLoggedIn={false}
        />,
      )

      expect(screen.queryByRole("note")).not.toBeInTheDocument()
      expect(screen.getAllByRole("list")[0].tagName).toBe("OL")
    })
  })

  describe("click tracking", () => {
    beforeEach(() => {
      mockTrack.mockClear()
    })

    const ctaBanner: PageSection = {
      _type: "ctaBanner",
      _key: "cta-banner",
      title: "Não perca nossos próximos eventos",
      body: portableTextSchema.parse(
        paragraph("Faça login para se inscrever."),
      ),
    }

    const richTextWithLink: PageSection = {
      _type: "richTextSection",
      _key: "rich-text",
      title: "Código de conduta",
      body: [
        {
          _type: "block",
          _key: "b1",
          style: "normal",
          markDefs: [{ _type: "link", _key: "m1", href: "/eventos" }],
          children: [
            { _type: "span", _key: "s1", text: "Veja ", marks: [] },
            { _type: "span", _key: "s2", text: "os eventos", marks: ["m1"] },
          ],
        },
      ],
    }

    const renderSections = (sections: PageSection[]) =>
      renderWithRouter(
        <PageSections
          page="/sobre"
          sections={sections}
          events={undefined}
          isLoggedIn={false}
        />,
      )

    it("records a click on a Section's CTA with the Page and its label", async () => {
      const user = userEvent.setup()
      renderSections([ctaBanner])

      await user.click(
        screen.getByRole("link", { name: homepageCopy.ctaBanner.loggedOutCta }),
      )

      expect(mockTrack).toHaveBeenCalledWith("page_cta_clicked", {
        page: "/sobre",
        section: "ctaBanner",
        label: homepageCopy.ctaBanner.loggedOutCta,
      })
    })

    it("records a link an Editor adds to a Section with no code change", async () => {
      const user = userEvent.setup()
      renderSections([richTextWithLink])

      await user.click(screen.getByRole("link", { name: "os eventos" }))

      expect(mockTrack).toHaveBeenCalledWith("page_cta_clicked", {
        page: "/sobre",
        section: "richTextSection",
        label: "os eventos",
      })
    })

    it("records nothing for a click outside a link", async () => {
      const user = userEvent.setup()
      renderSections([richTextWithLink])

      await user.click(screen.getByText("Código de conduta"))

      expect(mockTrack).not.toHaveBeenCalled()
    })
  })
})
