import { SanityClient } from "@sanity/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CODE_OF_CONDUCT_PAGE_ID } from "./code-of-conduct-page"
import { HOMEPAGE_PAGE_ID } from "../schemas/documents/page"
import {
  LIKERT_SCALE_ID,
  POST_EVENT_SURVEY_ID,
  RULES_ID,
  PAYMENT_MESSAGES_ID,
  SITE_SETTINGS_ID,
} from "../singletons"
import { validateDocumentOf } from "../test/validate"
import {
  CALLOUTS_PAGE_ADDRESS,
  CALLOUTS_PAGE_ID,
  E2E_TEST_PAGE_ADDRESS,
  E2E_TEST_PAGE_ID,
  E2E_TEST_SENTINEL,
  seed,
  seedDocuments,
} from "./seed"

function fakeStore() {
  return {
    uploadPhoto: vi.fn(async () => "image-seed-400x400-png"),
    replace: vi.fn(async () => undefined),
  }
}

describe("seed", () => {
  it.each([
    ["production", "production"],
    ["no dataset", undefined],
    ["a dataset that only looks like development", "Development"],
    ["a dataset that only contains development", "development-old"],
  ])(
    "refuses to run against %s, before writing anything",
    async (_, dataset) => {
      const store = fakeStore()

      await expect(seed(dataset, store)).rejects.toThrow(/development/)
      expect(store.uploadPhoto).not.toHaveBeenCalled()
      expect(store.replace).not.toHaveBeenCalled()
    },
  )

  it("replaces the seed documents in development", async () => {
    const store = fakeStore()

    await seed("development", store)

    expect(store.replace).toHaveBeenCalledWith(
      seedDocuments("image-seed-400x400-png"),
    )
  })
})

describe("seedDocuments", () => {
  const documents = seedDocuments("image-seed-400x400-png")
  const pages = documents.filter((document) => document._type === "page")

  beforeEach(() => {
    vi.spyOn(
      SanityClient.prototype as unknown as {
        fetch(query: string, params: object): Promise<number>
      },
      "fetch",
    ).mockResolvedValue(0)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(documents.map((document) => [document._id, document]))(
    "writes a valid %s",
    async (_, { _type, ...fields }) => {
      expect(await validateDocumentOf(_type, fields)).toEqual([])
    },
  )

  it("uses fixed ids, so running it twice changes nothing", () => {
    expect(seedDocuments("image-seed-400x400-png")).toEqual(documents)
    expect(new Set(documents.map((document) => document._id)).size).toBe(
      documents.length,
    )
  })

  it("seeds the Homepage with every Section type", () => {
    const homepage = pages.find((page) => page._id === HOMEPAGE_PAGE_ID)

    expect(homepage?.address).toBe("/")
    expect(homepage?.header?.[0]._type).toBe("homepageHero")
    expect(homepage?.sections?.map((section) => section._type)).toEqual([
      "nextEvents",
      "about",
      "testimonials",
      "ctaBanner",
      "founders",
      "videoSection",
      "feedback",
      "richTextSection",
      "imageSection",
      "statsSection",
      "chartSection",
      "chartSection",
      "chartSection",
      "chartSection",
      "callout",
      "sideBySide",
      "systemComponent",
      "rulesSection",
    ])
  })

  it("seeds a dedicated e2e test page: noIndex, every Section type, the sentinel", () => {
    const testPage = pages.find((page) => page._id === E2E_TEST_PAGE_ID)

    expect(testPage?.address).toBe(E2E_TEST_PAGE_ADDRESS)
    expect(testPage?.header?.[0]._type).toBe("pageTitle")
    expect((testPage?.seo as { noIndex?: boolean })?.noIndex).toBe(true)
    expect(testPage?.sections?.map((section) => section._type)).toEqual([
      "nextEvents",
      "about",
      "testimonials",
      "ctaBanner",
      "founders",
      "videoSection",
      "feedback",
      "richTextSection",
      "imageSection",
      "statsSection",
      "chartSection",
      "chartSection",
      "chartSection",
      "chartSection",
      "callout",
      "sideBySide",
      "systemComponent",
      "rulesSection",
      "rulesSection",
    ])
    expect(JSON.stringify(testPage)).toContain(E2E_TEST_SENTINEL)
  })

  it("titles the test page's Regras Sections on the block", () => {
    const testPage = pages.find((page) => page._id === E2E_TEST_PAGE_ID)
    const rulesSections = testPage?.sections?.filter(
      (section) => section._type === "rulesSection",
    ) as { title?: string; subtitle?: string }[]

    expect(rulesSections.map(({ title, subtitle }) => ({ title, subtitle })))
      .toEqual([
        { title: "Regras Gerais", subtitle: "[Exemplo] Para todo mundo" },
        { title: "Regras Privadas", subtitle: undefined },
      ])
  })

  it("seeds a Callout showcase: every colour, with and without title or emoji, and Lado-a-lado of 2, 3, 4 and 7", () => {
    const showcase = pages.find((page) => page._id === CALLOUTS_PAGE_ID)
    type Callout = { title?: string; emoji?: string; color: string }
    const sections = (showcase?.sections ?? []) as (Callout & {
      _type: string
      items?: Callout[]
    })[]
    const callouts = sections.flatMap<Callout>((section) =>
      section._type === "sideBySide"
        ? (section.items ?? [])
        : section._type === "callout"
          ? [section]
          : [],
    )

    expect(showcase?.address).toBe(CALLOUTS_PAGE_ADDRESS)
    expect(new Set(callouts.map((callout) => callout.color))).toEqual(
      new Set([
        "purple",
        "blue",
        "green",
        "lightgreen",
        "yellow",
        "red",
        "neutral",
      ]),
    )
    expect(callouts.some((callout) => !callout.title)).toBe(true)
    expect(callouts.some((callout) => !callout.emoji)).toBe(true)
    expect(
      sections
        .filter((section) => section._type === "sideBySide")
        .map((section) => section.items?.length),
    ).toEqual([2, 3, 4, 3, 7])
  })

  it("seeds Botões on the Callout showcase: both styles, side by side, closing Callouts of different lengths and inside a Texto Section", () => {
    const showcase = pages.find((page) => page._id === CALLOUTS_PAGE_ID)
    type Item = { _type: string; style?: string }
    type Section = { _type: string; body?: Item[]; items?: Section[] }
    const texts = ((showcase?.sections ?? []) as Section[]).flatMap(
      (section) => [section, ...(section.items ?? [])],
    )
    const buttons = texts.flatMap((text) =>
      (text.body ?? []).filter((item) => item._type === "textButton"),
    )
    const closesWithTwo = (text: Section) =>
      text.body?.slice(-2).every((item) => item._type === "textButton")

    expect(new Set(buttons.map((button) => button.style))).toEqual(
      new Set(["primary", "secondary"]),
    )
    expect(
      texts.some((text) => text._type === "richTextSection" && text.body?.some((item) => item._type === "textButton")),
    ).toBe(true)
    expect(texts.some(closesWithTwo)).toBe(true)
    expect(
      (showcase?.sections as Section[]).some(
        (section) =>
          section._type === "sideBySide" &&
          section.items?.every((item) => item.body?.at(-1)?._type === "textButton"),
      ),
    ).toBe(true)
  })

  it("seeds one Chart Section of each chart type on the e2e test page", () => {
    const testPage = pages.find((page) => page._id === E2E_TEST_PAGE_ID)

    expect(
      testPage?.sections
        ?.filter((section) => section._type === "chartSection")
        .map((section) => (section as { chartType?: string }).chartType),
    ).toEqual(["bar", "horizontalBar", "line", "proportion"])
  })

  it("seeds a nested Page with a Hero and a Page with a Title", () => {
    expect(pages.map((page) => [page.address, page.header?.[0]._type])).toEqual(
      expect.arrayContaining([
        ["/sobre/equipe", "pageHero"],
        ["/sobre", "pageTitle"],
      ]),
    )
  })

  it("seeds the code of conduct as a Page with a Title and a Rich Text Section", () => {
    const codeOfConduct = pages.find(
      (page) => page.address === "/codigo-de-conduta",
    )

    expect(codeOfConduct?._id).toBe(CODE_OF_CONDUCT_PAGE_ID)
    expect(codeOfConduct?.header?.[0]._type).toBe("pageTitle")
    expect(codeOfConduct?.sections?.map((section) => section._type)).toEqual([
      "richTextSection",
    ])
  })

  describe("Site Settings", () => {
    type Link = { page?: { _ref: string }; url?: string }

    const siteSettings = documents.find(
      (document) => document._id === SITE_SETTINGS_ID,
    ) as
      | {
          _type: string
          mainNavigation?: Link[]
          navigation?: Link[]
          footer?: {
            columns?: { links?: Link[] }[]
            social?: { network?: string }[]
            text?: unknown[]
            development?: Record<string, unknown>
          }
          notice?: unknown[]
        }
      | undefined

    it("seeds the singleton", () => {
      expect(siteSettings?._type).toBe("siteSettings")
    })

    it("links the Navigation to seeded Pages and to one external URL", () => {
      const pageIds = pages.map((page) => page._id)
      const navigation = siteSettings?.navigation ?? []
      const toPages = navigation.filter((link) => link.page)

      expect(toPages.length).toBeGreaterThan(0)
      expect(pageIds).toEqual(
        expect.arrayContaining(toPages.map((link) => link.page?._ref)),
      )
      expect(
        navigation.filter((link) => link.url?.startsWith("https://")),
      ).toHaveLength(1)
    })

    it("seeds main links to seeded Pages, within the bar's four", () => {
      const pageIds = pages.map((page) => page._id)
      const mainNavigation = siteSettings?.mainNavigation ?? []
      const toPages = mainNavigation.filter((link) => link.page)

      expect(toPages.length).toBeGreaterThan(0)
      expect(mainNavigation.length).toBeLessThanOrEqual(4)
      expect(pageIds).toEqual(
        expect.arrayContaining(toPages.map((link) => link.page?._ref)),
      )
    })

    it("seeds a full footer", () => {
      const footer = siteSettings?.footer

      expect(footer?.columns?.length).toBeGreaterThan(0)
      expect(footer?.social?.map((social) => social.network)).toEqual([
        "instagram",
      ])
      expect(footer?.text?.length).toBeGreaterThan(1)
      expect(footer?.development).toBeUndefined()
    })

    it("seeds a Notice", () => {
      expect(siteSettings?.notice?.length).toBeGreaterThan(0)
    })
  })

  describe("Payment Messages", () => {
    const paymentMessages = documents.find(
      (document) => document._id === PAYMENT_MESSAGES_ID,
    ) as { _type: string; whatsappMessage?: string } | undefined

    it("seeds the singleton", () => {
      expect(paymentMessages?._type).toBe("paymentMessages")
    })

    it("seeds a message using the link and the due date", () => {
      expect(paymentMessages?.whatsappMessage).toContain("{{link}}")
      expect(paymentMessages?.whatsappMessage).toContain("{{data}}")
    })
  })

  describe("Rules", () => {
    const rules = documents.find((document) => document._id === RULES_ID) as
      | (Record<string, { title: string; _type: string; color: string }[]> & {
          _type: string
        })
      | undefined

    it("seeds the singleton with every part", () => {
      expect(rules?._type).toBe("rules")
      for (const part of ["generalRules", "agreements", "privateRules"]) {
        expect(rules?.[part]?.length).toBeGreaterThan(0)
      }
    })

    // Development content never passes for the rules people read.
    it("marks every rule as a placeholder", () => {
      for (const part of ["generalRules", "agreements", "privateRules"]) {
        for (const rule of rules?.[part] ?? []) {
          expect(rule.title).toMatch(/^\[Exemplo\]/)
        }
      }
    })

    it("seeds every rule as a Callout, in more than one colour", () => {
      const items = ["generalRules", "agreements", "privateRules"].flatMap(
        (part) => rules?.[part] ?? [],
      )

      expect(new Set(items.map(({ _type }) => _type))).toEqual(
        new Set(["callout"]),
      )
      expect(new Set(items.map(({ color }) => color)).size).toBeGreaterThan(1)
    })
  })

  describe("Likert scale", () => {
    const likertScale = documents.find(
      (document) => document._id === LIKERT_SCALE_ID,
    ) as
      | { _type: string; statements?: { key: string; text: string }[] }
      | undefined

    const statements = likertScale?.statements ?? []

    it("seeds the singleton with a list of statements", () => {
      expect(likertScale?._type).toBe("likertScale")
      expect(statements.length).toBeGreaterThan(1)
    })

    // The real text is still being written: the seed holds placeholders, so
    // nobody mistakes development content for the scale people will answer.
    it("marks every statement as a placeholder", () => {
      for (const statement of statements) {
        expect(statement.text).toMatch(/^\[Exemplo\]/)
      }
    })

    it("gives every statement a fixed key, so a rerun keeps answers attached", () => {
      expect(statements.map((statement) => statement.key)).toEqual(
        statements.map(
          (_, index) => `exemplo-${String(index + 1).padStart(2, "0")}`,
        ),
      )
    })
  })

  describe("Feedback pós-festa", () => {
    type SeededEntry = {
      _type: string
      key?: string
      text?: string
      title?: string
      description?: unknown[]
      options?: { key: string; label: string }[]
    }

    const survey = documents.find(
      (document) => document._id === POST_EVENT_SURVEY_ID,
    ) as
      | {
          _type: string
          opening?: { title?: string; body?: unknown[] }
          questions?: SeededEntry[]
          groupNotice?: string
        }
      | undefined

    const entries = survey?.questions ?? []
    const questions = entries.filter(({ _type }) => _type === "surveyQuestion")
    const textBlocks = entries.filter(({ _type }) => _type === "surveyTextBlock")

    // The survey production was testing on 2026-12-22, word for word.
    it("seeds the singleton with the questions production had", () => {
      expect(survey?._type).toBe("postEventSurvey")
      expect(questions).toHaveLength(29)
      expect(questions[0].text).toBe(
        "Dê uma nota para o processo de seleção (questionário no site e entrevista). Escreva a respeito.",
      )
    })

    it("seeds an opening, text blocks among the questions and a question's supporting text", () => {
      expect(survey?.opening?.title).toBe("Feedback da festa")
      expect(survey?.opening?.body?.length).toBeGreaterThan(0)
      expect(textBlocks.map(({ title }) => title)).toEqual([
        "ATENÇÃO, LEIA ISSO",
        "Sobre a infraestrutura do local",
      ])
      expect(entries[0]._type).toBe("surveyTextBlock")
      expect(questions.filter(({ description }) => description)).toHaveLength(1)
    })

    it("seeds the survey screen's texts in the survey itself", () => {
      expect(survey?.groupNotice).toContain("30 dias")
    })

    it("gives every question a key of its own", () => {
      const keys = questions.map(({ key }) => key)

      expect(new Set(keys).size).toBe(keys.length)
      for (const key of keys) expect(key).toMatch(/^[a-z0-9][a-z0-9-]*$/)
    })
  })
})
