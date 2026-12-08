import { describe, expect, it } from "vitest"
import {
  headers,
  image,
  page,
  paragraph,
  sections,
  seo,
} from "~/test/page-documents"
import { isReservedAddress, pageDocumentSchema } from "./page.schema"

const imageSectionSized = (dimensions: { width: number; height: number }) => ({
  ...sections.imageSection,
  image: { ...sections.imageSection.image, dimensions },
})

const accepts = (value: unknown) =>
  expect(pageDocumentSchema.safeParse(value).success).toBe(true)

const rejects = (value: unknown) =>
  expect(pageDocumentSchema.safeParse(value).success).toBe(false)

describe("pageDocumentSchema", () => {
  describe("Page Header", () => {
    it.each(Object.entries(headers))("accepts the %s form", (_, header) => {
      accepts(page({ header: [header] }))
    })

    it("accepts a Title without an introduction", () => {
      accepts(page({ header: [{ ...headers.pageTitle, intro: null }] }))
    })

    it.each([
      ["no header", []],
      ["two headers", [headers.pageTitle, headers.pageHero]],
      ["an unknown form", [{ ...headers.pageTitle, _type: "hero" }]],
      [
        "a Hero with list text in its subtitle",
        [
          {
            ...headers.pageHero,
            subtitle: [{ ...paragraph("item")[0], listItem: "bullet" }],
          },
        ],
      ],
      ["a Hero without a subtitle", [{ ...headers.pageHero, subtitle: null }]],
      ["a Title without a title", [{ ...headers.pageTitle, title: null }]],
    ])("rejects %s", (_, header) => {
      rejects(page({ header }))
    })
  })

  describe("Sections", () => {
    it.each(Object.entries(sections))(
      "accepts the %s Section",
      (_, section) => {
        accepts(page({ sections: [section] }))
      },
    )

    it("accepts a Regras Privadas Section, whose rules the snapshot leaves out", () => {
      accepts(
        page({
          sections: [
            { ...sections.rulesSection, part: "privateRules", rules: null },
          ],
        }),
      )
    })

    it("accepts a Regras Section whose part has no rules", () => {
      accepts(page({ sections: [{ ...sections.rulesSection, rules: [] }] }))
    })

    it("keeps the title and subtitle the Editor wrote on a Regras Section", () => {
      const parsed = pageDocumentSchema.parse(
        page({
          sections: [
            { ...sections.rulesSection, title: "Regras", subtitle: "Leia" },
          ],
        }),
      )

      expect(parsed.sections[0]).toMatchObject({
        title: "Regras",
        subtitle: "Leia",
      })
    })

    it("accepts a Regras Section without a title or subtitle", () => {
      accepts(
        page({
          sections: [
            { ...sections.rulesSection, title: null, subtitle: null },
          ],
        }),
      )
    })

    it("accepts a Regras Section before the Rules are first published", () => {
      accepts(page({ sections: [{ ...sections.rulesSection, rules: null }] }))
    })

    it("accepts every Section type on one Page, in any order", () => {
      accepts(page({ sections: Object.values(sections).reverse() }))
    })

    it("accepts a Vídeo without a title", () => {
      accepts(page({ sections: [{ ...sections.videoSection, title: null }] }))
    })

    it("accepts a Vídeo holding a YouTube Short", () => {
      accepts(
        page({
          sections: [
            {
              ...sections.videoSection,
              videoUrl: "https://www.youtube.com/shorts/WIveBynr7Yc",
            },
          ],
        }),
      )
    })

    it("accepts a Rich Text Section without a title", () => {
      accepts(
        page({ sections: [{ ...sections.richTextSection, title: null }] }),
      )
    })

    it("accepts a cropped Image Section", () => {
      accepts(
        page({
          sections: [
            {
              ...sections.imageSection,
              image: {
                ...sections.imageSection.image,
                crop: { top: 0.1, bottom: 0.1, left: 0.25, right: 0.25 },
              },
            },
          ],
        }),
      )
    })

    it("accepts an Image Section without a caption", () => {
      accepts(page({ sections: [{ ...sections.imageSection, caption: null }] }))
    })

    it.each(["bar", "horizontalBar", "line", "proportion"])(
      "accepts a %s Chart Section",
      (chartType) => {
        accepts(page({ sections: [{ ...sections.chartSection, chartType }] }))
      },
    )

    it("accepts a Callout with only its text", () => {
      accepts(
        page({
          sections: [{ ...sections.callout, emoji: null, title: null }],
        }),
      )
    })

    describe("a Botão in a text", () => {
      const toPage = {
        _type: "textButton",
        _key: "b1",
        label: "Quero participar",
        page: { address: "/eventos" },
        url: null,
        style: "primary",
      }
      const toUrl = {
        _type: "textButton",
        _key: "b2",
        label: "Instagram",
        page: null,
        url: "https://instagram.com/positivparty",
        style: "secondary",
      }
      const withButtons = (buttons: object[]) => [
        { ...sections.callout, body: [...sections.callout.body, ...buttons] },
        {
          ...sections.richTextSection,
          body: [...sections.richTextSection.body, ...buttons],
        },
        {
          ...sections.sideBySide,
          items: sections.sideBySide.items.map((item) => ({
            ...item,
            body: [...item.body, ...buttons],
          })),
        },
      ]

      it("leads to a Page's address or to the URL, in the style chosen", () => {
        const parsed = pageDocumentSchema.parse(
          page({ sections: withButtons([toPage, toUrl]) }),
        )
        const [callout] = parsed.sections

        expect(callout._type === "callout" && callout.body.slice(-2)).toEqual([
          {
            _type: "textButton",
            _key: "b1",
            label: "Quero participar",
            href: "/eventos",
            style: "primary",
          },
          {
            _type: "textButton",
            _key: "b2",
            label: "Instagram",
            href: "https://instagram.com/positivparty",
            style: "secondary",
          },
        ])
      })

      it.each([
        ["without a label", { ...toPage, label: "" }],
        ["with neither a Page nor a URL", { ...toPage, page: null }],
        ["with both a Page and a URL", { ...toPage, url: "/sobre" }],
        ["with a protocol-relative URL", { ...toUrl, url: "//evil.com" }],
        ["in a style of its own", { ...toPage, style: "ghost" }],
      ])("rejects one %s", (_, button) => {
        for (const section of withButtons([button])) {
          rejects(page({ sections: [section] }))
        }
      })
    })

    it("accepts a Lado-a-lado without a title", () => {
      accepts(page({ sections: [{ ...sections.sideBySide, title: null }] }))
    })

    it("accepts a Lado-a-lado with more than four items", () => {
      accepts(
        page({
          sections: [
            {
              ...sections.sideBySide,
              items: Array.from({ length: 12 }, (_, index) => ({
                ...sections.callout,
                _key: `item-${index}`,
              })),
            },
          ],
        }),
      )
    })

    it("accepts a Stats Section without a title", () => {
      accepts(page({ sections: [{ ...sections.statsSection, title: null }] }))
    })

    it.each(["none", "percent", "brl"])(
      "accepts a stat card in the %s unit",
      (unit) => {
        accepts(
          page({
            sections: [
              {
                ...sections.statsSection,
                cards: sections.statsSection.cards.map((card) => ({
                  ...card,
                  unit,
                })),
              },
            ],
          }),
        )
      },
    )

    it.each([
      ["no Sections", []],
      ["an unknown Section type", [{ ...sections.feedback, _type: "video" }]],
      ["two Next Events", [sections.nextEvents, sections.nextEvents]],
      [
        "Next Events counting a fraction",
        [{ ...sections.nextEvents, count: 2.5 }],
      ],
      [
        "an About with two cards",
        [{ ...sections.about, cards: sections.about.cards.slice(1) }],
      ],
      [
        "Testimonials without quotes",
        [{ ...sections.testimonials, quotes: [] }],
      ],
      [
        "Founders whose Person lacks a photo",
        [
          {
            ...sections.founders,
            people: [{ ...sections.founders.people[0], photo: null }],
          },
        ],
      ],
      [
        "a Rich Text Section with an h1",
        [
          {
            ...sections.richTextSection,
            body: [{ ...paragraph("Título")[0], style: "h1" }],
          },
        ],
      ],
      [
        "a Rich Text Section without a body",
        [{ ...sections.richTextSection, body: null }],
      ],
      [
        "an Image Section whose image has no alt",
        [
          {
            ...sections.imageSection,
            image: { ...sections.imageSection.image, alt: null },
          },
        ],
      ],
      [
        "an Image Section whose crop leaves no width",
        [
          {
            ...sections.imageSection,
            image: {
              ...sections.imageSection.image,
              crop: { top: 0, bottom: 0, left: 0.5, right: 0.5 },
            },
          },
        ],
      ],
      [
        "an Image Section whose crop leaves no height",
        [
          {
            ...sections.imageSection,
            image: {
              ...sections.imageSection.image,
              crop: { top: 0.6, bottom: 0.4, left: 0, right: 0 },
            },
          },
        ],
      ],
      [
        "an Image Section whose image has no width",
        [imageSectionSized({ width: 0, height: 600 })],
      ],
      [
        "an Image Section whose image has no height",
        [imageSectionSized({ width: 800, height: 0 })],
      ],
      [
        "an Image Section without an image",
        [{ ...sections.imageSection, image: null }],
      ],
      [
        "a Chart Section without a summary",
        [{ ...sections.chartSection, summary: null }],
      ],
      [
        "a Chart Section of an unknown type",
        [{ ...sections.chartSection, chartType: "pie" }],
      ],
      [
        "a Chart Section in an unknown unit",
        [{ ...sections.chartSection, unit: "usd" }],
      ],
      [
        "a Chart Section without series",
        [{ ...sections.chartSection, series: [] }],
      ],
      [
        "a Chart Section without rows",
        [{ ...sections.chartSection, rows: [] }],
      ],
      [
        "a chart row with a value that is not a number",
        [
          {
            ...sections.chartSection,
            rows: [{ ...sections.chartSection.rows[0], values: ["6"] }],
          },
        ],
      ],
      [
        "a Regras Section with a part the Rules do not have",
        [{ ...sections.rulesSection, part: "somethingElse" }],
      ],
      [
        "a Regras Section with a rule without a title",
        [
          {
            ...sections.rulesSection,
            rules: [{ ...sections.rulesSection.rules[0], title: null }],
          },
        ],
      ],
      [
        "a System Component the Platform does not have",
        [{ ...sections.systemComponent, component: "somethingElse" }],
      ],
      [
        "a Stats Section without cards",
        [{ ...sections.statsSection, cards: [] }],
      ],
      [
        "a stat card of an unknown type",
        [
          {
            ...sections.statsSection,
            cards: [{ ...sections.statsSection.cards[0], _type: "statPie" }],
          },
        ],
      ],
      [
        "a stat card in an unknown unit",
        [
          {
            ...sections.statsSection,
            cards: [{ ...sections.statsSection.cards[0], unit: "usd" }],
          },
        ],
      ],
      [
        "a big number without a value",
        [
          {
            ...sections.statsSection,
            cards: [{ ...sections.statsSection.cards[0], value: null }],
          },
        ],
      ],
      [
        "a range without an average",
        [
          {
            ...sections.statsSection,
            cards: [{ ...sections.statsSection.cards[1], average: null }],
          },
        ],
      ],
      [
        "a comparison without the label of its earlier period",
        [
          {
            ...sections.statsSection,
            cards: [{ ...sections.statsSection.cards[2], beforeLabel: null }],
          },
        ],
      ],
      [
        "a Callout without text",
        [{ ...sections.callout, body: null }],
      ],
      [
        "a Callout in a colour outside the brand colours",
        [{ ...sections.callout, color: "orange" }],
      ],
      [
        "a Callout with a heading in its text",
        [
          {
            ...sections.callout,
            body: [{ ...sections.callout.body[0], style: "h2" }],
          },
        ],
      ],
      [
        "a Vídeo without a link",
        [{ ...sections.videoSection, videoUrl: null }],
      ],
      [
        "a Vídeo whose link is not a YouTube video",
        [{ ...sections.videoSection, videoUrl: "https://vimeo.com/123456" }],
      ],
      [
        "a Vídeo without its description",
        [{ ...sections.videoSection, videoTitle: null }],
      ],
      [
        "a Lado-a-lado with one item",
        [{ ...sections.sideBySide, items: sections.sideBySide.items.slice(0, 1) }],
      ],
      [
        "a Lado-a-lado holding something other than a Callout",
        [
          {
            ...sections.sideBySide,
            items: [sections.callout, sections.statsSection],
          },
        ],
      ],
    ])("rejects %s", (_, pageSections) => {
      rejects(page({ sections: pageSections }))
    })
  })

  describe("address", () => {
    it.each([
      "/",
      "/sobre",
      "/sobre/equipe",
      "/codigo-de-conduta",
      "/codigo-de-conduta-2",
    ])(
      "accepts %s",
      (address) => {
        accepts(page({ address }))
      },
    )

    it.each([
      "",
      "sobre",
      "/Sobre",
      "/sobre/",
      "//sobre",
      "/sobre equipe",
      "/a&b",
      "/admin",
      "/assets/app.js",
      "/feedback",
    ])("rejects %j", (address) => {
      rejects(page({ address }))
    })
  })

  describe("SEO", () => {
    it("accepts a full SEO object", () => {
      accepts(
        page({
          seo: { ...seo, title: "Sobre nós", image, noIndex: true },
        }),
      )
    })

    it("rejects a Page without an SEO description", () => {
      rejects(page({ seo: { ...seo, description: null } }))
    })

    it("rejects a sharing image without alt", () => {
      rejects(page({ seo: { ...seo, image: { ...image, alt: null } } }))
    })
  })
})

describe("isReservedAddress", () => {
  it.each(["/admin", "/admin/eventos", "/assets/entry.client-abc.js", "/api"])(
    "reserves %s for the Platform",
    (address) => {
      expect(isReservedAddress(address)).toBe(true)
    },
  )

  it.each(["/", "/sobre", "/sobre/admin", "/administrar", "/assetsx"])(
    "leaves %s to Pages",
    (address) => {
      expect(isReservedAddress(address)).toBe(false)
    },
  )
})
